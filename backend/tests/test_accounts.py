from tests.helpers import create_account


def test_requires_authentication(client):
    response = client.get("/api/v1/accounts")
    assert response.status_code == 401


def test_create_and_list_account(client, auth):
    account = create_account(client, auth, "Conta Corrente", initial="150.50", institution="Banco X")

    assert account["initial_balance"] == "150.50"
    assert account["currency"] == "BRL"
    assert account["institution"] == "Banco X"

    listing = client.get("/api/v1/accounts", headers=auth).json()
    assert [a["id"] for a in listing] == [account["id"]]


def test_duplicate_name_returns_409_not_500(client, auth):
    # Regressão: o flush antigo fazia o INSERT fora do tratamento de conflito.
    create_account(client, auth, "Carteira")

    response = client.post(
        "/api/v1/accounts",
        json={"name": "Carteira", "account_type": "cash"},
        headers=auth,
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "You already have an account with this name"


def test_same_name_allowed_for_different_users(client, auth, other_auth):
    create_account(client, auth, "Poupança", account_type="savings")
    response = client.post(
        "/api/v1/accounts",
        json={"name": "Poupança", "account_type": "savings"},
        headers=other_auth,
    )
    assert response.status_code == 201


def test_rejects_unknown_account_type_and_currency(client, auth):
    bad_type = client.post("/api/v1/accounts", json={"name": "X", "account_type": "bitcoin"}, headers=auth)
    bad_currency = client.post("/api/v1/accounts", json={"name": "Y", "account_type": "cash", "currency": "USD"}, headers=auth)

    assert bad_type.status_code == 422
    assert bad_currency.status_code == 422


def test_update_name_and_type(client, auth):
    account = create_account(client, auth, "Antiga")

    response = client.patch(
        f"/api/v1/accounts/{account['id']}",
        json={"name": "Nova", "account_type": "savings"},
        headers=auth,
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Nova"
    assert response.json()["account_type"] == "savings"


def test_update_rejects_null_required_fields(client, auth):
    account = create_account(client, auth, "Conta")

    response = client.patch(f"/api/v1/accounts/{account['id']}", json={"name": None}, headers=auth)

    assert response.status_code == 422


def test_initial_balance_is_not_editable(client, auth):
    account = create_account(client, auth, "Conta", initial="10.00")

    response = client.patch(
        f"/api/v1/accounts/{account['id']}",
        json={"initial_balance": "999.00"},
        headers=auth,
    )

    assert response.status_code == 422


def test_deactivate_hides_account_by_default(client, auth):
    account = create_account(client, auth, "Antiga")

    delete = client.delete(f"/api/v1/accounts/{account['id']}", headers=auth)
    assert delete.status_code == 204

    assert client.get("/api/v1/accounts", headers=auth).json() == []
    with_inactive = client.get("/api/v1/accounts?include_inactive=true", headers=auth).json()
    assert with_inactive[0]["is_active"] is False


def test_other_users_accounts_are_not_visible(client, auth, other_auth):
    account = create_account(client, auth, "Privada")

    assert client.get(f"/api/v1/accounts/{account['id']}", headers=other_auth).status_code == 404
    assert client.patch(f"/api/v1/accounts/{account['id']}", json={"name": "Roubada"}, headers=other_auth).status_code == 404
    assert client.delete(f"/api/v1/accounts/{account['id']}", headers=other_auth).status_code == 404
