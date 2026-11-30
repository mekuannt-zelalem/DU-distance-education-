"""Shared security helpers for the DU-DEMS backend.

This module centralises defence-in-depth controls referenced by the OWASP
Top 10:

* :class:`SecurityHeadersMiddleware` attaches hardened response headers
  (A05 Security Misconfiguration, A03 Injection, A08 Data Integrity).
* :func:`assert_safe_outbound_url` and :func:`sanitize_hostname` guard
  server-side / stored URLs against SSRF and header/URL injection
  (A10 SSRF, A03 Injection).
"""

from __future__ import annotations

import ipaddress
import logging
import re
from urllib.parse import urlsplit

logger = logging.getLogger("dudem.security")

# Headers appended to every Django response. ``setdefault`` is used so we never
# clobber a more specific value set elsewhere (e.g. Django's X-Frame-Options).
_BASELINE_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "geolocation=(), payment=(), usb=(), camera=(), microphone=()",
}

# A restrictive CSP for JSON/API responses. The single-page frontend is served
# with its own, asset-aware CSP by the nginx reverse proxy (see nginx.conf).
_API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

_TRUSTED_PROXY_HEADER = "HTTP_X_FORWARDED_FOR"
_MAX_URL_LENGTH = 2048

_HOSTNAME_RE = re.compile(
    r"^(?=.{1,253}$)([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$"
)
_PRIVATE_HOSTNAMES = {
    "localhost",
    "ip6-localhost",
    "metadata.google.internal",
    "metadata",
}


class SecurityHeadersMiddleware:
    """Attach hardened security headers to every outgoing response."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        for header, value in _BASELINE_HEADERS.items():
            response.setdefault(header, value)
        content_type = response.get("Content-Type", "")
        if content_type.startswith("application/json"):
            response.setdefault("Content-Security-Policy", _API_CSP)
        return response


def client_ip(request) -> str | None:
    """Best-effort client IP, honouring a single trusted proxy hop."""
    if request is None:
        return None
    forwarded = request.META.get(_TRUSTED_PROXY_HEADER)
    if forwarded:
        return forwarded.split(",")[0].strip() or None
    return request.META.get("REMOTE_ADDR")


def _is_disallowed_ip(host: str) -> bool:
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    )


def sanitize_hostname(value: str) -> str:
    """Return a bare, lower-cased hostname instead of a full URL / host:port.

    Strips scheme, credentials, path, query and port so a user-supplied domain
    (e.g. a Jitsi server) cannot smuggle a redirect or inject into a stored URL.
    """
    raw = (value or "").strip()
    if "://" in raw:
        raw = urlsplit(raw).hostname or ""
    raw = re.split(r"[/?#]", raw, maxsplit=1)[0]  # drop path/query/fragment
    raw = raw.rsplit("@", 1)[-1]  # drop any userinfo
    raw = raw.split(":", 1)[0]  # drop the port
    return raw.strip().lower()


def is_valid_hostname(value: str) -> bool:
    host = sanitize_hostname(value)
    if not host or len(host) > 253:
        return False
    if host in _PRIVATE_HOSTNAMES:
        return False
    return bool(_HOSTNAME_RE.match(host))


def assert_safe_outbound_url(
    url: str,
    *,
    allow_local: bool = False,
    allowlisted_hosts: set[str] | None = None,
) -> str:
    """Validate a server-side outbound URL to mitigate SSRF (OWASP A10).

    Rejects non-HTTP(S) schemes, embedded credentials, over-long URLs, and
    (unless ``allow_local``) hosts resolving to private / loopback / link-local
    addresses. Returns the original URL on success; raises ``ValueError``
    otherwise.
    """
    if not url or len(url) > _MAX_URL_LENGTH:
        raise ValueError("Outbound URL is missing or too long.")

    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"}:
        raise ValueError("Outbound URL must use the http or https scheme.")
    if parts.username or parts.password:
        raise ValueError("Outbound URL must not contain embedded credentials.")

    host = (parts.hostname or "").strip().lower()
    if not host:
        raise ValueError("Outbound URL must include a host.")

    if allowlisted_hosts and host in allowlisted_hosts:
        return url
    if not allow_local and (host in _PRIVATE_HOSTNAMES or _is_disallowed_ip(host)):
        logger.warning("Blocked SSRF attempt to outbound host=%s", host)
        raise ValueError("Outbound URL targets a private or reserved address.")
    return url
