from decimal import Decimal

from tests.helpers import create_account, create_category, create_transaction


def test_balances_endpoint_total_ignores_inactive_accounts(client, auth):
    create_account(client, auth, "Ativa", initial="100.00")
    inactive = create_account(client, auth, "Inativa", initial="900.00")
    client.delete(f"/api/v1/accounts/{inactive['id']}", headers=auth)

    body = client.get("/api/v1/accounts/balances", headers=auth).json()
    assert Decimal(body["total_balance"]) == Decimal("100.00")
    assert [a["name"] for a in body["accounts"]] == ["Ativa"]

    with_inactive = client.get("/api/v1/accounts/balances?include_inactive=true", headers=auth).json()
    assert Decimal(with_inactive["total_balance"]) == Decimal("100.00")
    assert len(with_inactive["accounts"]) == 2


def test_dashboard_summary_for_period(client, auth):
    checking = create_account(client, auth, "Corrente", initial="1000.00")
    savings = create_account(client, auth, "Poupança", initial="0.00", account_type="savings")
    salary = create_category(client, auth, "Salário", "income")
    food = create_category(client, auth, "Mercado", "expense")
    fun = create_category(client, auth, "Lazer", "expense")

    create_transaction(client, auth, type="income", amount="3000.00", occurred_on="2026-11-05",
                       account_id=checking["id"], category_id=salary["id"])
    create_transaction(client, auth, type="expense", amount="400.00", occurred_on="2026-11-10",
                       account_id=checking["id"], category_id=food["id"])
    create_transaction(client, auth, type="expense", amount="150.00", occurred_on="2026-11-20",
                       account_id=checking["id"], category_id=fun["id"])
    create_transaction(client, auth, type="expense", amount="30.00", occurred_on="2026-11-21",
                       account_id=checking["id"])
    create_transaction(client, auth, type="transfer", amount="500.00", occurred_on="2026-11-22",
                       account_id=checking["id"], destination_account_id=savings["id"])
    create_transaction(client, auth, type="income", amount="999.00", occurred_on="2026-12-01",
                       account_id=checking["id"], category_id=salary["id"])

    body = client.get("/api/v1/dashboard/summary?date_from=2026-11-01&date_to=2026-11-30", headers=auth).json()

    assert Decimal(body["income_total"]) == Decimal("3000.00")
    assert Decimal(body["expense_total"]) == Decimal("580.00")
    assert Decimal(body["net_total"]) == Decimal("2420.00")
    # Saldo total considera todas as datas (inclusive dezembro) e a
    # transferência se anula: 1000 + 3000 - 580 + 999 = 4419.
    assert Decimal(body["total_balance"]) == Decimal("4419.00")

    by_category = {c["category_name"]: Decimal(c["total"]) for c in body["expenses_by_category"]}
    assert by_category == {"Mercado": Decimal("400.00"), "Lazer": Decimal("150.00"), "Sem categoria": Decimal("30.00")}

    assert body["monthly"] == [{"month": "2026-11", "income": "3000.00", "expense": "580.00"}]
    assert body["period"] == {"date_from": "2026-11-01", "date_to": "2026-11-30"}


def test_dashboard_recent_transactions_are_most_recent_first(client, auth):
    account = create_account(client, auth, "Carteira", account_type="cash", initial="100.00")
    for day in range(1, 13):
        create_transaction(client, auth, type="expense", amount="1.00",
                           occurred_on=f"2026-10-{day:02d}", account_id=account["id"])

    body = client.get("/api/v1/dashboard/summary?date_from=2026-10-01&date_to=2026-10-31", headers=auth).json()

    dates = [t["occurred_on"] for t in body["recent_transactions"]]
    assert len(dates) == 10
    assert dates == sorted(dates, reverse=True)


def test_dashboard_defaults_to_current_month_and_handles_empty_data(client, auth):
    body = client.get("/api/v1/dashboard/summary", headers=auth).json()

    assert body["income_total"] == "0"
    assert body["expense_total"] == "0"
    assert body["expenses_by_category"] == []
    assert body["monthly"] == []
    assert body["recent_transactions"] == []
    assert body["period"]["date_from"].endswith("-01")


def test_dashboard_isolated_per_user(client, auth, other_auth):
    account = create_account(client, auth, "Minha", initial="50.00")
    create_transaction(client, auth, type="income", amount="10.00", occurred_on="2026-11-02",
                       account_id=account["id"])

    body = client.get("/api/v1/dashboard/summary?date_from=2026-11-01&date_to=2026-11-30", headers=other_auth).json()

    assert Decimal(body["total_balance"]) == Decimal("0")
    assert Decimal(body["income_total"]) == Decimal("0")
    assert body["recent_transactions"] == []


def test_dashboard_rejects_inverted_period(client, auth):
    response = client.get("/api/v1/dashboard/summary?date_from=2026-12-02&date_to=2026-12-01", headers=auth)
    assert response.status_code == 422


def test_dashboard_active_flags_and_monthly_totals(client, auth, other_auth):
    acc = create_account(client, auth, "Conta")
    food = create_category(client, auth, "Alimentos", "expense")
    for day in ("2025-12-30", "2026-01-01"):
        create_transaction(client, auth, type="expense", amount="0.15", occurred_on=day,
                           account_id=acc["id"], category_id=food["id"])
    url = "/api/v1/dashboard/summary?date_from=2025-12-01&date_to=2026-01-31"
    body = client.get(url, headers=auth).json()
    assert body["has_accounts"] and body["has_categories"]
    assert [row["month"] for row in body["monthly"]] == ["2025-12", "2026-01"]
    assert body["expenses_by_category"][0]["total"] == body["expense_total"] == "0.30"
    other = client.get(url, headers=other_auth).json()
    assert not other["has_accounts"] and not other["has_categories"]
    client.delete("/api/v1/accounts/" + acc["id"], headers=auth)
    client.delete("/api/v1/categories/" + food["id"], headers=auth)
    body = client.get(url, headers=auth).json()
    assert not body["has_accounts"] and not body["has_categories"]
    assert body["expense_total"] == "0.30"
