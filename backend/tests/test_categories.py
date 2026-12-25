from tests.helpers import create_category


def test_create_and_filter_by_kind(client, auth):
    create_category(client, auth, "Salário", "income")
    create_category(client, auth, "Mercado", "expense")

    incomes = client.get("/api/v1/categories?kind=income", headers=auth).json()
    expenses = client.get("/api/v1/categories?kind=expense", headers=auth).json()

    assert [c["name"] for c in incomes] == ["Salário"]
    assert [c["name"] for c in expenses] == ["Mercado"]


def test_same_name_allowed_across_kinds_but_not_within(client, auth):
    create_category(client, auth, "Outros", "income")
    create_category(client, auth, "Outros", "expense")

    duplicate = client.post("/api/v1/categories", json={"name": "Outros", "kind": "expense"}, headers=auth)
    assert duplicate.status_code == 409


def test_rename_conflict_returns_409(client, auth):
    create_category(client, auth, "Lazer", "expense")
    transport = create_category(client, auth, "Transporte", "expense")

    response = client.patch(f"/api/v1/categories/{transport['id']}", json={"name": "Lazer"}, headers=auth)

    assert response.status_code == 409


def test_kind_is_not_editable(client, auth):
    category = create_category(client, auth, "Lazer", "expense")

    response = client.patch(f"/api/v1/categories/{category['id']}", json={"kind": "income"}, headers=auth)

    assert response.status_code == 422


def test_deactivate_hides_category(client, auth):
    category = create_category(client, auth, "Antiga", "expense")

    assert client.delete(f"/api/v1/categories/{category['id']}", headers=auth).status_code == 204
    assert client.get("/api/v1/categories", headers=auth).json() == []


def test_other_users_categories_are_not_visible(client, auth, other_auth):
    category = create_category(client, auth, "Privada", "expense")

    assert client.get(f"/api/v1/categories/{category['id']}", headers=other_auth).status_code == 404
