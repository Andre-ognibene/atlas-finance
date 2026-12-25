import os
import subprocess
import uuid
from pathlib import Path

# Banco de testes separado. Precisa ser definido antes de importar o app.
os.environ["POSTGRES_DB"] = os.environ.get("TEST_POSTGRES_DB", "atlas_test")
if not os.environ["POSTGRES_DB"].endswith("_test"):
    raise RuntimeError("Use um banco exclusivo com sufixo _test")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-with-more-than-32-characters")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.database.session import engine  # noqa: E402
from app.main import app  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session", autouse=True)
def migrated_database():
    subprocess.run(
        ["alembic", "upgrade", "head"],
        cwd=BACKEND_DIR,
        check=True,
        capture_output=True,
    )
    yield


@pytest.fixture(autouse=True)
def clean_tables(migrated_database):
    with engine.begin() as conn:
        conn.execute(text(
            "TRUNCATE login_attempts, transactions, categories, accounts, users CASCADE"
        ))
    yield


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def _register_and_login(client: TestClient, email: str) -> dict:
    password = "senha-de-teste-123"

    response = client.post("/api/v1/auth/register", json={
        "full_name": "Usuario Teste",
        "email": email,
        "password": password,
    })
    assert response.status_code == 201, response.text

    login = client.post("/api/v1/auth/login", json={
        "email": email,
        "password": password,
    })
    assert login.status_code == 200, login.text

    return {"Authorization": f"Bearer {login.json()['access_token']}"}


@pytest.fixture
def auth(client):
    return _register_and_login(client, f"user-{uuid.uuid4().hex[:8]}@teste.com")


@pytest.fixture
def other_auth(client):
    return _register_and_login(client, f"outro-{uuid.uuid4().hex[:8]}@teste.com")
