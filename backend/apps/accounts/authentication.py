from django.utils import timezone
from rest_framework import authentication, exceptions

from .models import AuthToken


class BearerTokenAuthentication(authentication.BaseAuthentication):
    """Authenticates requests carrying `Authorization: Bearer <token>`."""

    keyword = "Bearer"

    def authenticate(self, request):
        header = authentication.get_authorization_header(request).decode("utf-8")
        if not header:
            return None
        parts = header.split()
        if len(parts) != 2 or parts[0].lower() != self.keyword.lower():
            return None

        raw_token = parts[1].strip()
        if not raw_token:
            return None

        token_hash = AuthToken.hash_token(raw_token)
        token_obj = (
            AuthToken.objects.select_related("user")
            .filter(token_hash=token_hash)
            .first()
        )
        if not token_obj or not token_obj.is_valid():
            raise exceptions.AuthenticationFailed("Invalid or expired authentication token.")

        token_obj.last_used_at = timezone.now()
        token_obj.save(update_fields=["last_used_at"])
        return (token_obj.user, token_obj)

    def authenticate_header(self, request):
        return self.keyword
