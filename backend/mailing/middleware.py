from django.conf import settings
from django.http import JsonResponse, HttpResponse
from django.utils.cache import patch_vary_headers


class PublicApiMiddleware:
    """Public JSON forms, restricted to configured browser origins; no auth cookies."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.path.startswith("/api/"):
            return self.get_response(request)
        origin = request.headers.get("Origin", "")
        if (origin and origin not in settings.API_ALLOWED_ORIGINS) or (request.method not in {"GET", "HEAD"} and not origin):
            return JsonResponse({"error": "This website is not allowed to submit this form."}, status=403)
        if request.method == "OPTIONS":
            response = HttpResponse(status=204)
            response["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
            response["Access-Control-Allow-Headers"] = "Content-Type, Idempotency-Key"
            response["Access-Control-Max-Age"] = "600"
        else:
            response = self.get_response(request)
        if origin:
            response["Access-Control-Allow-Origin"] = origin
            patch_vary_headers(response, ["Origin"])
        response["Cache-Control"] = "no-store"
        return response
