from decimal import Decimal


def create_account(client, headers, name, initial="0.00", account_type="checking", **extra):
    payload = {
        "name": name,
        "account_type": account_type,
        "initial_balance": initial,
    }
    payload.update(extra)
    response = client.post("/api/v1/accounts", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def create_category(client, headers, name, kind):
    response = client.post(
        "/api/v1/categories",
        json={"name": name, "kind": kind},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_transaction(client, headers, **payload):
    response = client.post("/api/v1/transactions", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def balances_by_name(client, headers):
    response = client.get("/api/v1/accounts/balances", headers=headers)
    assert response.status_code == 200, response.text
    return {a["name"]: Decimal(a["current_balance"]) for a in response.json()["accounts"]}, Decimal(response.json()["total_balance"])
