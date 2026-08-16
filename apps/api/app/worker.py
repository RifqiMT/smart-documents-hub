from __future__ import annotations

"""Redis-backed worker process for horizontal scale.

Local development processes jobs in-request via FastAPI. This worker is used
when REDIS_URL is reachable so convert/OCR can run on dedicated replicas.
"""

import json
import logging
import time

from .config import get_settings
from .db import SessionLocal
from .services.jobs import process_job

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("smartdocs.worker")
QUEUE_KEY = "smartdocs:jobs"


def main() -> None:
    settings = get_settings()
    try:
        import redis
    except ImportError as exc:
        raise SystemExit("redis package is required for the worker") from exc

    client = redis.Redis.from_url(settings.redis_url, decode_responses=True)
    logger.info("Worker listening on %s", QUEUE_KEY)
    while True:
        item = client.blpop(QUEUE_KEY, timeout=5)
        if not item:
            continue
        _, raw = item
        try:
            payload = json.loads(raw)
            job_id = payload["job_id"]
        except Exception:
            logger.exception("Invalid queue payload: %s", raw)
            continue
        db = SessionLocal()
        try:
            process_job(db, job_id)
        except Exception:
            logger.exception("Failed processing %s", job_id)
        finally:
            db.close()


if __name__ == "__main__":
    # Keep the process alive even if Redis is briefly unavailable.
    while True:
        try:
            main()
        except Exception:
            logger.exception("Worker crashed, retrying in 3s")
            time.sleep(3)
