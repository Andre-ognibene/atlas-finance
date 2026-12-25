from datetime import date
from decimal import Decimal
from tests.helpers import create_account, create_transaction, create_category

URL = "/api/v1/dashboard/report"


def test_filtered_report(client, auth, other_auth):
    a, b = [create_account(client, auth, name)["id"] for name in ("A","B")]
    category = create_category(client, auth, "Lazer", "expense")["id"]
    for month in range(1,5):
        create_transaction(client, auth, account_id=a, type="expense", amount="50.05" if month < 4 else "100.10",
                           occurred_on=f"2024-0{month}-01", category_id=category)
    for kind, value, dest in [("expense","0.15",None),("income","30",None),("transfer","1000",a)]:
        create_transaction(client, auth, account_id=b, type=kind, amount=value,
                           destination_account_id=dest, occurred_on="2024-04-30")
    report = client.get(URL+"?month=2024-04", headers=auth).json()
    assert report["count"] == 2 and Decimal(report["expense_total"]) == Decimal("100.25")
    assert Decimal(report["net_total"]) == Decimal("-70.25")
    assert report["series"][-1]["date_to"] == "2024-04-30"
    assert report["insights"][-1]["title"] == "Aumento em Lazer"
    assert "50,05" in report["insights"][-1]["text"]
    assert len(client.get("/api/v1/transactions?uncategorized=true&type=expense",headers=auth).json()) == 1
    empty = client.get(URL+"?month=2024-04", headers=other_auth).json()
    assert empty["count"] == 0 and empty["insights"] == [] and empty["expenses_by_category"] == []


def test_date_boundaries(client, auth):
    assert client.get(URL).status_code == 401
    for query in ["?month=2024-13","?months=7","?month=9999-01"]:
        assert client.get(URL+query, headers=auth).status_code == 422
    result = client.get(URL+"?month=2024-02&months=3", headers=auth).json()
    assert result["period"] == {"date_from":"2023-12-01","date_to":"2024-02-29"}
    assert len(result["series"]) == 3
    assert client.get(URL, headers=auth).json()["period"]["date_to"] == date.today().isoformat()
