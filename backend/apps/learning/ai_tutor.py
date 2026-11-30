"""AI study assistant for the learning center.

Provider-agnostic: talks to any OpenAI-compatible ``/chat/completions``
endpoint (OpenAI, Azure OpenAI via AI_BASE_URL, Groq, Together, ...) or a
local Ollama server. Configure via environment variables:

    AI_PROVIDER=openai|ollama|openai_compatible
    AI_API_KEY=...
    AI_MODEL=gpt-4o-mini
    AI_BASE_URL=            # optional override, e.g. https://api.groq.com/openai/v1
    OLLAMA_URL=http://localhost:11434
    OLLAMA_MODEL=llama3.1
"""

import json
import urllib.error
import urllib.request
from pathlib import Path

from decouple import config
from django.conf import settings
from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from rest_framework.permissions import IsAuthenticated

from apps.core.security import assert_safe_outbound_url

from .models import CourseUnit

PROVIDER = config("AI_PROVIDER", default="openai").strip().lower()
API_KEY = config("AI_API_KEY", default="").strip()
MODEL = config("AI_MODEL", default="gpt-4o-mini").strip()
BASE_URL = config("AI_BASE_URL", default="").strip().rstrip("/")
OLLAMA_URL = config("OLLAMA_URL", default="http://localhost:11434").strip().rstrip("/")
OLLAMA_MODEL = config("OLLAMA_MODEL", default="llama3.1").strip()
REQUEST_TIMEOUT = config("AI_TIMEOUT_SECONDS", default=90, cast=int)

MAX_CONTEXT_CHARS = 14000
TEXT_EXTENSIONS = {".txt", ".md", ".csv", ".json"}


class AIUnavailable(Exception):
    pass


def _endpoint() -> tuple[str, dict]:
    """Return (url, extra_headers) for the configured provider."""
    if PROVIDER == "ollama":
        return f"{OLLAMA_URL}/api/chat", {}
    if PROVIDER in {"openai", "openai_compatible", "azure"}:
        if not API_KEY:
            raise AIUnavailable("AI_API_KEY is not configured on the server.")
        base = BASE_URL or "https://api.openai.com/v1"
        return f"{base}/chat/completions", {"Authorization": f"Bearer {API_KEY}"}
    raise AIUnavailable(f"Unknown AI_PROVIDER '{PROVIDER}'.")


def _payload(messages: list[dict]) -> dict:
    if PROVIDER == "ollama":
        return {"model": OLLAMA_MODEL or MODEL, "messages": messages, "stream": False}
    return {"model": MODEL, "messages": messages, "temperature": 0.4}


def _extract_content(data: dict) -> str:
    if PROVIDER == "ollama":
        return (data.get("message") or {}).get("content", "")
    choices = data.get("choices") or []
    if not choices:
        return ""
    return (choices[0].get("message") or {}).get("content", "")


def chat_completion(messages: list[dict], system: str) -> str:
    """Send a chat request and return the assistant's text reply."""
    url, headers = _endpoint()
    # SSRF guard: Ollama is intentionally local; other providers must be public.
    try:
        assert_safe_outbound_url(url, allow_local=(PROVIDER == "ollama" or settings.DEBUG))
    except ValueError as exc:
        raise AIUnavailable(f"AI provider URL is not allowed: {exc}") from exc
    body = _payload([{"role": "system", "content": system}, *messages])
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:300]
        raise AIUnavailable(f"AI provider returned HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:
        raise AIUnavailable(f"Could not reach the AI provider: {exc.reason}") from exc
    content = _extract_content(data).strip()
    if not content:
        raise AIUnavailable("The AI provider returned an empty response.")
    return content


def _material_text(material) -> str:
    """Best-effort text extraction for downloadable materials."""
    if not material.file:
        return ""
    name = material.file.name or ""
    if Path(name).suffix.lower() not in TEXT_EXTENSIONS:
        return ""
    try:
        with material.file.open("rb") as handle:
            return handle.read(6000).decode("utf-8", "replace")
    except (OSError, ValueError):
        return ""


def unit_context(unit: CourseUnit) -> str:
    """Build a compact study context from a unit and its materials."""
    parts = [f"Course unit: {unit.title}"]
    if unit.description:
        parts.append(unit.description)
    for material in unit.materials.all():
        label = f"Material: {material.title} ({material.get_material_type_display()})"
        if material.external_url:
            label += f" — {material.external_url}"
        parts.append(label)
        text = _material_text(material)
        if text:
            parts.append(f"--- {material.title} content ---\n{text}")
    context = "\n".join(parts)
    return context[:MAX_CONTEXT_CHARS]


TUTOR_SYSTEM = (
    "You are DU-DEMS AI Tutor, a helpful study assistant for Dilla University "
    "distance education students. Answer clearly and concisely for a student "
    "audience. When course material is provided, ground your answer in it and "
    "say when something is not covered by the material."
)


class _UnitScopedView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_unit(self, request) -> CourseUnit:
        unit_id = request.data.get("unit") or request.query_params.get("unit")
        if not unit_id:
            raise ValidationError({"unit": "A course unit id is required."})
        unit = (
            CourseUnit.objects.filter(pk=unit_id)
            .select_related("course")
            .prefetch_related("materials")
            .first()
        )
        if not unit:
            raise ValidationError({"unit": "Course unit not found."})
        return unit

    def _ai_error(self, exc: Exception) -> Response:
        if isinstance(exc, AIUnavailable):
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({"detail": "AI request failed."}, status=status.HTTP_502_BAD_GATEWAY)


class SummarizeUnitView(_UnitScopedView):
    def post(self, request):
        unit = self._get_unit(request)
        context = unit_context(unit)
        try:
            reply = chat_completion(
                [{"role": "user", "content": f"Summarize this course unit for a student. Include key concepts and what to focus on.\n\n{context}"}],
                TUTOR_SYSTEM,
            )
        except Exception as exc:  # noqa: BLE001 - surfaced to the client as a clean error
            return self._ai_error(exc)
        return Response({"unit": unit.id, "summary": reply})


class AskTutorView(_UnitScopedView):
    def post(self, request):
        unit = self._get_unit(request)
        question = (request.data.get("question") or "").strip()
        if not question:
            return Response({"question": "Please type a question."}, status=status.HTTP_400_BAD_REQUEST)
        context = unit_context(unit)
        try:
            reply = chat_completion(
                [{"role": "user", "content": f"Course material:\n\n{context}\n\nStudent question: {question}"}],
                TUTOR_SYSTEM,
            )
        except Exception as exc:  # noqa: BLE001
            return self._ai_error(exc)
        return Response({"unit": unit.id, "question": question, "answer": reply})


class GenerateQuizView(_UnitScopedView):
    def post(self, request):
        unit = self._get_unit(request)
        try:
            count = max(3, min(10, int(request.data.get("count") or 5)))
        except (TypeError, ValueError):
            count = 5
        context = unit_context(unit)
        try:
            reply = chat_completion(
                [
                    {
                        "role": "user",
                        "content": (
                            f"Create {count} short self-test questions for this course unit. "
                            "Return ONLY a JSON array of objects with keys "
                            '"question" and "answer". No markdown, no commentary.\n\n'
                            f"{context}"
                        ),
                    }
                ],
                TUTOR_SYSTEM,
            )
        except Exception as exc:  # noqa: BLE001
            return self._ai_error(exc)

        questions = self._parse_quiz(reply)
        return Response({"unit": unit.id, "questions": questions})

    @staticmethod
    def _parse_quiz(raw: str) -> list[dict]:
        text = raw.strip()
        if text.startswith("```"):
            text = text.strip("`")
            if text.lower().startswith("json"):
                text = text[4:]
        start, end = text.find("["), text.rfind("]")
        if start != -1 and end > start:
            text = text[start : end + 1]
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            return []
        questions = []
        for item in data if isinstance(data, list) else []:
            if isinstance(item, dict) and item.get("question"):
                questions.append({"question": str(item["question"]), "answer": str(item.get("answer", ""))})
        return questions
