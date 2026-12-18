// Small fetch wrapper: adds the login token, refreshes it when it expires, and turns errors into messages.
const BASE = import.meta.env.VITE_API_URL || "";
const ACCESS = "bt_access";
const REFRESH = "bt_refresh";

export function getTokens() {
  try {
    return { access: localStorage.getItem(ACCESS), refresh: localStorage.getItem(REFRESH) };
  } catch {
    return {};
  }
}

export function setTokens(access, refresh) {
  try {
    if (access) localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  } catch {
    /* storage unavailable: the user will simply have to log in again next time */
  }
}

export function clearTokens() {
  try {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  constructor(status, data) {
    super(errorMessage(data, status));
    this.status = status;
    this.data = data;
    this.code = data && data.code;
  }
}

function errorMessage(data, status) {
  if (!data) return `Something went wrong (${status}).`;
  if (typeof data === "string") return data;
  if (data.detail) return String(data.detail);
  const first = Object.entries(data)[0];
  if (first) {
    const [field, value] = first;
    const text = Array.isArray(value) ? value[0] : String(value);
    return field === "non_field_errors" ? text : `${field}: ${text}`;
  }
  return `Something went wrong (${status}).`;
}

async function refreshAccess() {
  const { refresh } = getTokens();
  if (!refresh) return false;
  try {
    const res = await fetch(`${BASE}/api/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    setTokens(data.access, data.refresh);
    return true;
  } catch {
    return false;
  }
}

export async function api(path, { method = "GET", json, form, params, retry = true, blob = false } = {}) {
  const url = new URL(`${BASE}/api${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    });
  }
  const headers = {};
  const { access } = getTokens();
  if (access) headers.Authorization = `Bearer ${access}`;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form; // the browser sets the multipart boundary itself
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the backend running?");
  }

  if (res.status === 401 && retry && access && (await refreshAccess())) {
    return api(path, { method, json, form, params, retry: false, blob });
  }
  if (res.status === 401 && access) {
    clearTokens();
    window.dispatchEvent(new Event("bt-logout"));
  }
  if (res.status === 204) return null;
  if (blob && res.ok) return res.blob();
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

/** Downloads a file from the API (the login token has to travel in a header, so a plain link would not work). */
export async function download(path, params, filename) {
  const file = await api(path, { params, blob: true });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
