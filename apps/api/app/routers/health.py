"""Liveness probe. Public. Does not check Redis, storage, or Groq."""

from __future__ import annotations

from fastapi import APIRouter

from ..config import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    """Return status ok and the configured application name."""
    settings = get_settings()
    return {"status": "ok", "app": settings.app_name}
