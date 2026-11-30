import os
import re
import uuid
from dataclasses import dataclass

from django.conf import settings
from django.core.exceptions import ValidationError


@dataclass(frozen=True)
class FileRule:
    category: str
    mimes: frozenset[str]
    max_mb_setting: str
    default_max_mb: int


FILE_RULES: dict[str, FileRule] = {
    ".pdf": FileRule("DOCUMENT", frozenset({"application/pdf"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".doc": FileRule("DOCUMENT", frozenset({"application/msword", "application/octet-stream"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".docx": FileRule("DOCUMENT", frozenset({"application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".txt": FileRule("DOCUMENT", frozenset({"text/plain"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".md": FileRule("DOCUMENT", frozenset({"text/markdown", "text/plain"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".zip": FileRule("DOCUMENT", frozenset({"application/zip", "application/x-zip-compressed"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".ppt": FileRule("SLIDES", frozenset({"application/vnd.ms-powerpoint", "application/octet-stream"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".pptx": FileRule("SLIDES", frozenset({"application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip"}), "LEARNING_MAX_DOCUMENT_MB", 25),
    ".mp4": FileRule("VIDEO", frozenset({"video/mp4"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".m4v": FileRule("VIDEO", frozenset({"video/x-m4v", "video/mp4"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".webm": FileRule("VIDEO", frozenset({"video/webm"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".mov": FileRule("VIDEO", frozenset({"video/quicktime"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".mp3": FileRule("AUDIO", frozenset({"audio/mpeg", "audio/mp3"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".wav": FileRule("AUDIO", frozenset({"audio/wav", "audio/x-wav", "audio/wave"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".m4a": FileRule("AUDIO", frozenset({"audio/mp4", "audio/x-m4a"}), "LEARNING_MAX_VIDEO_MB", 250),
    ".png": FileRule("IMAGE", frozenset({"image/png"}), "LEARNING_MAX_IMAGE_MB", 10),
    ".jpg": FileRule("IMAGE", frozenset({"image/jpeg"}), "LEARNING_MAX_IMAGE_MB", 10),
    ".jpeg": FileRule("IMAGE", frozenset({"image/jpeg"}), "LEARNING_MAX_IMAGE_MB", 10),
    ".webp": FileRule("IMAGE", frozenset({"image/webp"}), "LEARNING_MAX_IMAGE_MB", 10),
}

ALLOWED_EXTENSIONS_LABEL = ", ".join(sorted(FILE_RULES.keys()))

CATEGORY_COMPATIBILITY: dict[str, set[str]] = {
    "VIDEO": {"VIDEO"},
    "AUDIO": {"AUDIO"},
    "DOCUMENT": {"DOCUMENT", "IMAGE"},
    "SLIDES": {"SLIDES", "DOCUMENT"},
}


def _read_header(uploaded_file, size: int = 32) -> bytes:
    """Read the leading bytes of an uploaded file without losing the stream position."""
    pos = uploaded_file.tell() if hasattr(uploaded_file, "tell") else 0
    try:
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
        chunk = uploaded_file.read(size)
        return chunk if isinstance(chunk, (bytes, bytearray)) else b""
    finally:
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(pos)


def _validate_magic_bytes(ext: str, header: bytes) -> None:
    if not header:
        raise ValidationError("Uploaded file is empty.")
    checks = {
        ".pdf": header.startswith(b"%PDF-"),
        ".png": header.startswith(b"\x89PNG\r\n\x1a\n"),
        ".jpg": header.startswith(b"\xff\xd8\xff"),
        ".jpeg": header.startswith(b"\xff\xd8\xff"),
        ".webp": header.startswith(b"RIFF") and header[8:12] == b"WEBP",
        ".zip": header.startswith((b"PK\x03\x04", b"PK\x05\x06")),
        ".docx": header.startswith((b"PK\x03\x04", b"PK\x05\x06")),
        ".pptx": header.startswith((b"PK\x03\x04", b"PK\x05\x06")),
        ".webm": header.startswith(b"\x1a\x45\xdf\xa3"),
        ".mp4": b"ftyp" in header[:16],
        ".m4v": b"ftyp" in header[:16],
        ".m4a": b"ftyp" in header[:16],
        ".mov": b"ftyp" in header[:16] or b"moov" in header[:16] or b"wide" in header[:16],
        ".wav": header.startswith(b"RIFF") and header[8:12] == b"WAVE",
        ".mp3": header.startswith(b"ID3") or header[:2] in {b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"},
    }
    if ext in checks and not checks[ext]:
        raise ValidationError(f"File contents do not match the {ext} format.")


def validate_learning_material_file(uploaded_file, expected_material_type: str | None = None) -> None:
    """Validate uploaded learning file extension, MIME type, magic bytes, and size."""
    name = getattr(uploaded_file, "name", "") or ""
    ext = os.path.splitext(name)[1].lower()
    rule = FILE_RULES.get(ext)
    if not rule:
        raise ValidationError(
            f"Unsupported file type '{ext or 'unknown'}'. Allowed extensions: {ALLOWED_EXTENSIONS_LABEL}."
        )

    max_mb = getattr(settings, rule.max_mb_setting, rule.default_max_mb)
    max_bytes = max_mb * 1024 * 1024
    file_size = getattr(uploaded_file, "size", None)
    if file_size is None or file_size <= 0:
        raise ValidationError("Uploaded file is empty.")
    if file_size > max_bytes:
        raise ValidationError(
            f"File size ({file_size / (1024 * 1024):.1f} MB) exceeds the {max_mb} MB limit for {rule.category.lower()} uploads."
        )

    content_type = (getattr(uploaded_file, "content_type", "") or "").split(";")[0].strip().lower()
    if content_type and content_type not in rule.mimes and content_type != "application/octet-stream":
        raise ValidationError(f"MIME type '{content_type}' is not allowed for {ext} files.")

    if expected_material_type and expected_material_type in CATEGORY_COMPATIBILITY:
        if rule.category not in CATEGORY_COMPATIBILITY[expected_material_type]:
            raise ValidationError(
                f"Uploaded file category ({rule.category.lower()}) does not match material type '{expected_material_type}'."
            )

    _validate_magic_bytes(ext, _read_header(uploaded_file))


def sanitize_filename(filename: str) -> str:
    base = os.path.basename(filename or "material")
    stem, ext = os.path.splitext(base)
    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "-", stem).strip("-") or "file"
    safe_ext = re.sub(r"[^A-Za-z0-9.]+", "", ext).lower()
    return f"{safe_stem[:80]}{safe_ext[:12]}"


def material_upload_path(instance, filename: str) -> str:
    course_code = "general"
    if getattr(instance, "unit_id", None) and getattr(instance.unit, "course_id", None):
        course_code = re.sub(r"[^A-Za-z0-9_-]+", "-", instance.unit.course.code).lower() or "general"
    unit_ref = f"unit-{instance.unit_id or 'new'}"
    return f"learning/materials/{course_code}/{unit_ref}/{uuid.uuid4().hex[:12]}_{sanitize_filename(filename)}"
