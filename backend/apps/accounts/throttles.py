from rest_framework.throttling import SimpleRateThrottle


class AuthRateThrottle(SimpleRateThrottle):
    """Per-IP throttle for authentication endpoints (login/register/reset)."""

    scope = "auth"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class LoginAccountThrottle(SimpleRateThrottle):
    """Per-account throttle for the credential login endpoint (OWASP A07).

    Keyed on the submitted email/username so brute force and credential
    stuffing against a single account are slowed even when the attacker
    rotates source IPs to evade the per-IP ``AuthRateThrottle``.
    """

    scope = "login"

    def get_cache_key(self, request, view):
        data = getattr(request, "data", None) or {}
        identifier = (data.get("email") or data.get("username") or "")
        identifier = str(identifier).strip().lower()
        if not identifier:
            identifier = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": identifier}
