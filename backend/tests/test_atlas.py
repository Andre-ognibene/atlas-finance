from tests.helpers import create_account, create_transaction, create_category

URL = "/api/v1/atlas/messages"


def ask(client, auth, message):
    res = client.post(URL, headers=auth, json={"message":message})
    assert res.status_code == 201, res.text
    return res.json()


def test_private_history(client, auth, other_auth):
    assert client.get(URL).status_code == 401
    assert client.delete(URL).status_code == 401
    assert client.post(URL, headers=auth, json={"message":"  "}).status_code == 422
    assert client.post(URL, headers=auth, json={"message":"oi","user_id": "outro"}).status_code == 422
    own = ask(client,auth,"Qual é meu saldo?")
    assert client.get(URL,headers=other_auth).json()["turns"] == []
    foreign = ask(client,other_auth,"Meu resumo")
    assert client.delete(URL,headers=other_auth).status_code == 204
    assert client.get(URL,headers=auth).json()["turns"] == [own]
    assert client.get(URL,headers=other_auth).json()["turns"] == []
    assert foreign["id"] != own["id"]
    assert client.get(URL, headers=auth).headers["cache-control"] == "private, no-store"


def test_context_and_math(client,auth,other_auth):
    account = create_account(client,auth,"Principal","500")["id"]
    cat = create_category(client,auth,"Alimentação","expense")["id"]
    for month,amount in [(5,"100.00"),(6,"200.50")]:
        create_transaction(client,auth,account_id=account,type="expense",category_id=cat,amount=amount,occurred_on=f"2025-0{month}-08")
    create_transaction(client,auth,account_id=account,type="expense",amount="50.00",occurred_on="2025-06-09")
    assert "250,50" in ask(client,auth,"Quanto gastei em junho de 2025?")["answer"]
    response=ask(client,auth,"E com alimentação?")
    assert cat in response["href"] and "200,50" in response["answer"]
    may = ask(client,auth,"E em maio?")
    assert may["month"] == "2025-05-01" and "100,00" in may["answer"]
    assert cat in may["href"]
    assert "200,50" in ask(client,auth,"E em junho?")["answer"]
    assert "20,05" in ask(client,auth,"E se eu reduzir 10%?")["answer"]
    assert "100,00" in ask(client,auth,"Quanto gastei em maio de 2025?")["answer"]
    assert "100,50 a mais" in ask(client,auth,"Compare alimentação em junho de 2025")["answer"]
    assert "149,50" in ask(client,auth,"Meu saldo")["answer"]
    assert "Não reconheci" in ask(client,auth,"Quanto gastei com livros?")["answer"]
    assert "Não encontrei" in ask(client,other_auth,"Quanto gastei em junho de 2025?")["answer"]


def test_older_turns(client,auth):
    for _ in range(26):
        ask(client,auth,"Olá")
    recent=client.get(URL,headers=auth).json()
    assert recent["more"] and len(recent["turns"])==25
    older=client.get(URL,headers=auth,params={"before":recent["turns"][0]["id"]}).json()
    assert not older["more"] and len(older["turns"])==1
