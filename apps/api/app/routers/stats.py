"""Workspace statistics for the authenticated operator. Formulas: docs/VARIABLES.md and docs/METRICS.md."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..schemas import StatsOverview
from ..security import get_current_user
from ..services.stats import build_overview

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/overview", response_model=StatsOverview)
def overview(
    scope: Literal["existing", "deleted", "all"] = Query(
        default="existing",
        description="Limit metrics to active documents, soft-deleted documents, or both.",
    ),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Volume, quality, mix, top fields, confidence buckets, and a fourteen-day timeline."""
    return build_overview(db, user.id, scope=scope)
