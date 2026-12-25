from decimal import Decimal

from tests.helpers import balances_by_name, create_account, create_category, create_transaction


def _setup(client, auth):
    checking = create_account(client, auth, "Corrente", initial="1000.00")
    savings = create_account(client, auth, "Poupança", initial="500.00", account_type="savings")
    salary = create_category(client, auth, "Salário", "income")
    food = create_category(client, auth, "Mercado", "expense")
    return checking, savings, salary, food


def test_income_and_expense_update_balance(client, auth):
    checking, _, salary, food = _setup(client, auth)

    create_transaction(client, auth, type="income", amount="200.00", occurred_on="2026-12-01",
                       account_id=checking["id"], category_id=salary["id"])
    create_transaction(client, auth, type="expense", amount="75.25", occurred_on="2026-12-02",
                       account_id=checking["id"], category_id=food["id"])

    balances, total = balances_by_name(client, auth)

    assert balances["Corrente"] == Decimal("1124.75")
    assert balances["Poupança"] == Decimal("500.00")
    assert total == Decimal("1624.75")


def test_transfer_is_single_row_and_keeps_total(client, auth):
    checking, savings, _, _ = _setup(client, auth)

    transfer = create_transaction(
        client, auth, type="transfer", amount="300.00", occurred_on="2026-12-03",
        account_id=checking["id"], destination_account_id=savings["id"],
    )

    assert transfer["account_name"] == "Corrente"
    assert transfer["destination_account_name"] == "Poupança"

    balances, total = balances_by_name(client, auth)
    assert balances["Corrente"] == Decimal("700.00")
    assert balances["Poupança"] == Decimal("800.00")
    assert total == Decimal("1500.00")


def test_transfer_appears_once_in_listing_for_each_account(client, auth):
    checking, savings, _, _ = _setup(client, auth)
    create_transaction(client, auth, type="transfer", amount="10.00", occurred_on="2026-12-03",
                       account_id=checking["id"], destination_account_id=savings["id"])

    for account in (checking, savings):
        listing = client.get(f"/api/v1/transactions?account_id={account['id']}", headers=auth).json()
        assert len(listing) == 1


def test_transfer_rules(client, auth):
    checking, savings, _, food = _setup(client, auth)

    same_account = client.post("/api/v1/transactions", headers=auth, json={
        "type": "transfer", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "destination_account_id": checking["id"],
    })
    with_category = client.post("/api/v1/transactions", headers=auth, json={
        "type": "transfer", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "destination_account_id": savings["id"],
        "category_id": food["id"],
    })
    without_destination = client.post("/api/v1/transactions", headers=auth, json={
        "type": "transfer", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"],
    })

    assert same_account.status_code == 422
    assert with_category.status_code == 422
    assert without_destination.status_code == 422


def test_destination_only_allowed_for_transfers(client, auth):
    checking, savings, _, _ = _setup(client, auth)

    response = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "destination_account_id": savings["id"],
    })

    assert response.status_code == 422


def test_category_must_match_transaction_type(client, auth):
    checking, _, salary, food = _setup(client, auth)

    income_with_expense_category = client.post("/api/v1/transactions", headers=auth, json={
        "type": "income", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "category_id": food["id"],
    })
    expense_with_income_category = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "category_id": salary["id"],
    })

    assert income_with_expense_category.status_code == 422
    assert expense_with_income_category.status_code == 422


def test_inactive_account_cannot_receive_new_transactions(client, auth):
    checking, savings, _, _ = _setup(client, auth)
    client.delete(f"/api/v1/accounts/{savings['id']}", headers=auth)

    response = client.post("/api/v1/transactions", headers=auth, json={
        "type": "transfer", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "destination_account_id": savings["id"],
    })

    assert response.status_code == 422


def test_cannot_use_other_users_account_or_category(client, auth, other_auth):
    checking, _, _, _ = _setup(client, auth)
    their_account = create_account(client, other_auth, "Alheia")
    their_category = create_category(client, other_auth, "Alheia", "expense")

    foreign_account = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": their_account["id"],
    })
    foreign_category = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "10.00", "occurred_on": "2026-12-03",
        "account_id": checking["id"], "category_id": their_category["id"],
    })

    assert foreign_account.status_code == 404
    assert foreign_category.status_code == 404


def test_amount_must_be_positive_with_two_decimals(client, auth):
    checking, _, _, _ = _setup(client, auth)

    zero = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "0", "occurred_on": "2026-12-03", "account_id": checking["id"],
    })
    too_precise = client.post("/api/v1/transactions", headers=auth, json={
        "type": "expense", "amount": "1.001", "occurred_on": "2026-12-03", "account_id": checking["id"],
    })

    assert zero.status_code == 422
    assert too_precise.status_code == 422


def test_decimal_arithmetic_is_exact(client, auth):
    account = create_account(client, auth, "Carteira", initial="0.00", account_type="cash")

    for _ in range(3):
        create_transaction(client, auth, type="income", amount="0.10", occurred_on="2026-12-01",
                           account_id=account["id"])

    balances, _ = balances_by_name(client, auth)
    assert balances["Carteira"] == Decimal("0.30")


def test_update_amount_changes_balance(client, auth):
    checking, _, _, food = _setup(client, auth)
    tx = create_transaction(client, auth, type="expense", amount="100.00", occurred_on="2026-12-02",
                            account_id=checking["id"], category_id=food["id"])

    response = client.patch(f"/api/v1/transactions/{tx['id']}", headers=auth, json={"amount": "40.00"})

    assert response.status_code == 200
    balances, _ = balances_by_name(client, auth)
    assert balances["Corrente"] == Decimal("960.00")


def test_changing_type_to_transfer_clears_category_and_requires_destination(client, auth):
    checking, savings, _, food = _setup(client, auth)
    tx = create_transaction(client, auth, type="expense", amount="50.00", occurred_on="2026-12-02",
                            account_id=checking["id"], category_id=food["id"])

    without_destination = client.patch(f"/api/v1/transactions/{tx['id']}", headers=auth, json={"type": "transfer"})
    assert without_destination.status_code == 422

    ok = client.patch(f"/api/v1/transactions/{tx['id']}", headers=auth, json={
        "type": "transfer", "destination_account_id": savings["id"],
    })
    assert ok.status_code == 200
    assert ok.json()["category_id"] is None

    balances, total = balances_by_name(client, auth)
    assert balances["Corrente"] == Decimal("950.00")
    assert balances["Poupança"] == Decimal("550.00")
    assert total == Decimal("1500.00")


def test_delete_reverts_balance(client, auth):
    checking, _, salary, _ = _setup(client, auth)
    tx = create_transaction(client, auth, type="income", amount="200.00", occurred_on="2026-12-01",
                            account_id=checking["id"], category_id=salary["id"])

    assert client.delete(f"/api/v1/transactions/{tx['id']}", headers=auth).status_code == 204

    balances, _ = balances_by_name(client, auth)
    assert balances["Corrente"] == Decimal("1000.00")


def test_listing_filters_and_order(client, auth):
    checking, savings, salary, food = _setup(client, auth)
    create_transaction(client, auth, type="income", amount="1.00", occurred_on="2026-11-10",
                       account_id=checking["id"], category_id=salary["id"])
    create_transaction(client, auth, type="expense", amount="2.00", occurred_on="2026-12-05",
                       account_id=checking["id"], category_id=food["id"])
    create_transaction(client, auth, type="transfer", amount="3.00", occurred_on="2026-12-01",
                       account_id=checking["id"], destination_account_id=savings["id"])

    december = client.get("/api/v1/transactions?date_from=2026-12-01&date_to=2026-12-31", headers=auth).json()
    assert [t["amount"] for t in december] == ["2.00", "3.00"]

    expenses = client.get("/api/v1/transactions?type=expense", headers=auth).json()
    assert len(expenses) == 1

    by_category = client.get(f"/api/v1/transactions?category_id={salary['id']}", headers=auth).json()
    assert len(by_category) == 1


def test_listing_rejects_inverted_period(client, auth):
    response = client.get("/api/v1/transactions?date_from=2026-12-31&date_to=2026-12-01", headers=auth)
    assert response.status_code == 422


def test_other_users_transactions_are_not_visible(client, auth, other_auth):
    checking, _, _, _ = _setup(client, auth)
    tx = create_transaction(client, auth, type="expense", amount="5.00", occurred_on="2026-12-02",
                            account_id=checking["id"])

    assert client.get(f"/api/v1/transactions/{tx['id']}", headers=other_auth).status_code == 404
    assert client.patch(f"/api/v1/transactions/{tx['id']}", headers=other_auth, json={"amount": "1.00"}).status_code == 404
    assert client.delete(f"/api/v1/transactions/{tx['id']}", headers=other_auth).status_code == 404
    assert client.get("/api/v1/transactions", headers=other_auth).json() == []
