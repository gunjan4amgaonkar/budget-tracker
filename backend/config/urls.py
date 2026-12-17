from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, HttpResponse
from django.urls import include, path, re_path


def frontend(request, path=""):
    """Serve the React app for every page that is not /api, /admin or a static file (so /transactions works on refresh)."""
    index = settings.FRONTEND_DIST / "index.html"
    if not index.exists():
        return HttpResponse(
            "The frontend is not built yet. Run run.ps1 (or `npm run build` inside the frontend folder), then refresh.",
            status=503,
            content_type="text/plain",
        )
    return FileResponse(open(index, "rb"), content_type="text/html")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("tracker.urls")),
    re_path(r"^(?!api/|admin/|static/).*$", frontend),
]
