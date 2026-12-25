from sqlalchemy import text
from app.database.session import engine

BASE = "/api/v1/auth/"
USER = dict(full_name="Ana Silva", email="ana@example.com", password="senha-de-teste-123")


def test_registration(client):
    assert client.post(BASE+"register", json={**USER, "full_name":"  "}).status_code == 422
    assert client.post(BASE+"register", json=USER).status_code == 201
    assert client.post(BASE+"register", json=USER).status_code == 409
    token = client.post(BASE+"login", json=USER).json()["access_token"]
    me = client.get(BASE+"me", headers={"Authorization":f"Bearer {token}"})
    assert me.json()["full_name"] == USER["full_name"]
    assert "password_hash" not in me.json()


def test_login_limit(client):
    for _ in range(5):
        assert client.post(BASE+"login", json=USER).status_code == 401
    blocked = client.post(BASE+"login", json={**USER,"email":"ANA@example.com"})
    assert blocked.status_code == 429
    assert blocked.headers["retry-after"] == "60"
    with engine.begin() as db:
        db.execute(text("UPDATE login_attempts SET expires = now()"))
    assert client.post(BASE+"login", json=USER).status_code == 401
