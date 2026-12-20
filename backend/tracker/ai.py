"""Talking to Gemini over plain HTTPS (no extra package). The model may call a few read-only tools; everything
else it says comes from the facts we hand it. `transport` can be swapped in tests, so no network is needed there."""
import json
import urllib.error
import urllib.request

API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
MAX_STEPS = 3
TIMEOUT_SECONDS = 25


class AssistantError(Exception):
    """Something went wrong that the user can be told about in one friendly sentence."""

    def __init__(self, message, status=502):
        super().__init__(message)
        self.message = message
        self.status = status


def _http_transport(url, headers, body):
    request = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code == 429:
            raise AssistantError("The assistant is busy right now. Please try again in a minute.", 429)
        if e.code in (400, 401, 403):
            raise AssistantError("The assistant is not set up correctly yet. Please tell the site owner to check the Gemini key.", 503)
        raise AssistantError("The assistant could not answer just now. Please try again.")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise AssistantError("The assistant could not be reached. Please try again in a moment.")
    except ValueError:
        raise AssistantError("The assistant sent something unreadable. Please try again.")


def _text_of(parts):
    return "".join(p.get("text", "") for p in parts if p.get("text") and not p.get("thought")).strip()


def ask(api_key, model, system, history, message, tool_declarations, tool_impls, transport=None):
    """history: [{'role': 'user' | 'assistant', 'text': str}]. Returns the assistant's reply text."""
    transport = transport or _http_transport
    contents = [{"role": "user" if h["role"] == "user" else "model", "parts": [{"text": h["text"]}]} for h in history]
    contents.append({"role": "user", "parts": [{"text": message}]})
    headers = {"Content-Type": "application/json", "x-goog-api-key": api_key}
    url = API_URL.format(model=model)

    for _ in range(MAX_STEPS + 1):
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": contents,
            "tools": [{"functionDeclarations": tool_declarations}],
            "generationConfig": {"temperature": 0.3, "maxOutputTokens": 700},
        }
        data = transport(url, headers, body)
        candidates = data.get("candidates") or []
        if not candidates:
            raise AssistantError("The assistant had no answer for that. Try asking in a different way.")
        content = candidates[0].get("content") or {}
        parts = content.get("parts") or []
        calls = [p["functionCall"] for p in parts if p.get("functionCall")]
        if not calls:
            text = _text_of(parts)
            if not text:
                raise AssistantError("The assistant had no answer for that. Try asking in a different way.")
            return text

        contents.append({"role": "model", "parts": parts})
        responses = []
        for call in calls:
            impl = tool_impls.get(call.get("name"))
            try:
                result = impl(**(call.get("args") or {})) if impl else {"error": "unknown tool"}
            except (TypeError, ValueError):
                result = {"error": "bad arguments"}
            responses.append({"functionResponse": {"name": call.get("name"), "response": {"result": result}}})
        contents.append({"role": "user", "parts": responses})

    raise AssistantError("That question needed too many steps. Please ask something simpler.")
