import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import storage  # noqa: E402


@pytest.fixture(autouse=True)
def temporary_database(tmp_path, monkeypatch):
    """Give every test its own empty database."""
    monkeypatch.setattr(storage, "DATABASE_PATH", str(tmp_path / "test.db"))
