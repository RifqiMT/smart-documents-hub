"""Seed the local demo operator when DEMO_SEED is true. Do not enable on public hosts."""

from __future__ import annotations

from sqlalchemy.orm import Session

from .models import User
from .security import hash_password


DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "demo1234"


def seed_demo_user(db: Session) -> None:
    existing = db.query(User).filter(User.email == DEMO_EMAIL).one_or_none()
    if existing:
        return
    db.add(
        User(
            email=DEMO_EMAIL,
            name="Demo Operator",
            hashed_password=hash_password(DEMO_PASSWORD),
        )
    )
    db.commit()
