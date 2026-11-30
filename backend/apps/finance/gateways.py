"""Payment gateway adapters for invoice checkout.

Provider-agnostic and environment-gated. When a gateway is configured the
student is redirected to a hosted checkout page; otherwise the finance module
falls back to manual (bank / mobile-money) reference capture that staff verify
from the finance dashboard.

Environment variables::

    PAYMENT_GATEWAY=chapa           # blank disables online checkout
    PAYMENT_CURRENCY=ETB
    CHAPA_SECRET_KEY=...
    CHAPA_BASE_URL=https://api.chapa.co/v1
    CHAPA_CALLBACK_URL=https://api.example.edu/api/v1/payments/callback/
    CHAPA_RETURN_URL=https://app.example.edu/app/finance
"""

import json
import urllib.error
import urllib.request
import uuid

from decouple import config
from django.conf import settings

from apps.core.security import assert_safe_outbound_url

GATEWAY = config("PAYMENT_GATEWAY", default="").strip().lower()
CURRENCY = config("PAYMENT_CURRENCY", default="ETB").strip()

CHAPA_SECRET_KEY = config("CHAPA_SECRET_KEY", default="").strip()
CHAPA_BASE_URL = config("CHAPA_BASE_URL", default="https://api.chapa.co/v1").strip().rstrip("/")
CHAPA_CALLBACK_URL = config("CHAPA_CALLBACK_URL", default="").strip()
CHAPA_RETURN_URL = config("CHAPA_RETURN_URL", default="").strip()

REQUEST_TIMEOUT = config("PAYMENT_TIMEOUT_SECONDS", default=30, cast=int)


class GatewayUnavailable(Exception):
    """Raised when online checkout cannot be started (unconfigured or provider error)."""


def gateway_name() -> str:
    return GATEWAY or "manual"


def is_configured() -> bool:
    if GATEWAY == "chapa":
        return bool(CHAPA_SECRET_KEY)
    return False


def new_reference() -> str:
    return f"DU-PAY-{uuid.uuid4().hex[:10].upper()}"


def initialize(*, amount, email: str, reference: str, description: str = "", first_name: str = "", last_name: str = "") -> str:
    """Start a checkout and return the hosted payment URL.

    Raises :class:`GatewayUnavailable` when no gateway is configured or the
    provider rejects the request.
    """
    if GATEWAY != "chapa":
        raise GatewayUnavailable("No online payment gateway is configured.")
    if not CHAPA_SECRET_KEY:
        raise GatewayUnavailable("CHAPA_SECRET_KEY is not configured on the server.")

    payload = {
        "amount": str(amount),
        "currency": CURRENCY,
        "email": email,
        "tx_ref": reference,
        "customization[title]": "DU-DEMS Tuition Payment",
        "customization[description]": description or "Invoice payment",
    }
    if first_name:
        payload["first_name"] = first_name
    if last_name:
        payload["last_name"] = last_name
    if CHAPA_CALLBACK_URL:
        payload["callback_url"] = CHAPA_CALLBACK_URL
    if CHAPA_RETURN_URL:
        payload["return_url"] = CHAPA_RETURN_URL

    endpoint = f"{CHAPA_BASE_URL}/transaction/initialize"
    # SSRF guard: only http(s) and (outside DEBUG) public hosts are allowed.
    try:
        assert_safe_outbound_url(endpoint, allow_local=settings.DEBUG)
    except ValueError as exc:
        raise GatewayUnavailable(f"Payment gateway URL is not allowed: {exc}") from exc

    request = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": f"Bearer {CHAPA_SECRET_KEY}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:300]
        raise GatewayUnavailable(f"Payment gateway returned HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:
        raise GatewayUnavailable(f"Could not reach the payment gateway: {exc.reason}") from exc

    checkout_url = (data.get("data") or {}).get("checkout_url")
    if not checkout_url:
        raise GatewayUnavailable("The payment gateway did not return a checkout URL.")
    return checkout_url
