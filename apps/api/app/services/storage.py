"""Filesystem object store. Swap for S3/MinIO by implementing the same methods. Keys are prefixed with user_id."""

from __future__ import annotations

from pathlib import Path

from ..config import get_settings


class LocalStorage:
    """Filesystem object store. Swap for S3/MinIO by implementing the same methods."""

    def __init__(self) -> None:
        self.root = get_settings().storage_path

    def save_bytes(self, key: str, data: bytes) -> str:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def save_file(self, key: str, source: Path) -> str:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(source.read_bytes())
        return key

    def read_bytes(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def path_for(self, key: str) -> Path:
        return self._path(key)

    def delete(self, key: str) -> None:
        path = self._path(key)
        if path.exists():
            path.unlink()

    def exists(self, key: str) -> bool:
        return self._path(key).exists()

    def _path(self, key: str) -> Path:
        clean = key.lstrip("/").replace("..", "")
        return self.root / clean


storage = LocalStorage()
