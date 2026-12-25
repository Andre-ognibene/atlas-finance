"""Read-only financial answers. Only the conversation itself is persisted."""
import re
import unicodedata
from datetime import date, timedelta
from decimal import Decimal
from urllib.parse import urlencode
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.atlas import Turn
from app.repositories.category_repository import list_categories_for_user
from app.repositories.dashboard_repository import get_expenses_by_category
from app.services.account_service import get_user_account_balances
from app.services.reports import ZERO, brl, build_report, shift

MONTHS = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split()
HELP = (
    "Consigo consultar seu saldo, receitas e gastos mensais, comparar despesas e simular economia. "
    "Experimente “Quanto gastei em maio?” ou “Onde posso economizar?”. "
    "Não altero lançamentos pelo chat."
)


def clean(text):
    normalized = unicodedata.normalize("NFKD", text.casefold())
    return " ".join(re.sub(r"[^a-z0-9%/.,-]", " ", normalized.encode("ascii", "ignore").decode()).strip("., ").split())


def resolve_month(text, current, default):
    numeric = re.search(r"\b(19\d\d|20\d\d)-(0[1-9]|1[0-2])\b", text)
    if numeric:
        return date(int(numeric[1]), int(numeric[2]), 1)
    numeric = re.search(r"\b(0?[1-9]|1[0-2])/(19\d\d|20\d\d)\b", text)
    if numeric:
        return date(int(numeric[2]), int(numeric[1]), 1)
    named = re.search(r"\b(" + "|".join(MONTHS) + r")\b(?: (?:de )?((?:19|20)\d\d))?", text)
    if named:
        number = MONTHS.index(named[1])+1
        year = default.year if text.startswith("e ") else current.year
        if not named[2] and year == current.year and number > current.month:
            year -= 1
        return date(int(named[2]) if named[2] else year, number, 1)
    if re.search(r"\b(mes passado|ultimo mes)\b", text):
        return shift(current, -1)
    if "mes anterior" in text:
        return shift(default, -1)
    if re.search(r"\b(mes atual|este mes|nesse mes|neste mes|esse mes)\b", text):
        return current
    return default


def respond(db: Session, user_id: UUID, question: str, today: date,
            selected: date | None, previous: Turn | None) -> Turn:
    text = clean(question)
    current = today.replace(day=1)
    default = selected or (previous.month if previous else current)
    turn = Turn(user_id=user_id, question=question, month=default, intent="help")

    def reply(answer, href=None):
        turn.answer = answer
        turn.href = href
        return turn

    if text in ("oi", "ola", "bom dia", "boa tarde", "boa noite", "oi atlas", "ajuda"):
        return reply("Olá! " + HELP)
    if text in ("obrigado", "obrigada", "valeu"):
        return reply("Por nada! Se quiser, podemos revisar os gastos de outro mês.")
    if re.search(r"\b(hoje|ontem|semana|ano|dias|meses|amanha|proximo|futuro)\b|\d+/\d+/\d+", text):
        return reply("Analiso um mês por vez. Diga o mês e o ano ou escolha um intervalo no painel.", "/dashboard")
    month = resolve_month(text, current, default)
    if month > current or month.year < 1900:
        return reply("Escolha um mês até o atual. Não faço previsões de lançamentos futuros.")
    turn.month = month
    if re.search(r"\b(apague|exclua|transfira|pague|cadastre|registre|adicione)\b", text):
        return reply("Só consulto seus dados. Para alterar um lançamento, use a página de transações.", "/transactions")

    categories = list_categories_for_user(db, user_id, kind="expense", include_inactive=True)
    names = {str(c.id): c.name for c in categories}
    names["none"] = "Sem categoria"
    matches = [k for k, v in names.items() if clean(v) and f" {clean(v)} " in f" {text} "]
    category = max(matches, key=lambda k: len(names[k]), default=None)
    if re.search(r"\bsaldo\b", text):
        turn.intent = "balance"
        accounts = get_user_account_balances(db, user_id)
        if not accounts:
            return reply("Cadastre uma conta para eu calcular seu saldo.", "/accounts")
        total = sum((a["current_balance"] for a in accounts), ZERO)
        lines = [f"{a['name']} · {brl(a['current_balance'])}" for a in accounts[:6]]
        return reply(f"Saldo atual de todas as contas ativas: {brl(total)}.\n" + "\n".join(lines), "/accounts")

    pct = re.search(r"(?<![\d.,-])(\d{1,3}(?:[.,]\d{1,2})?)\s*%", text)
    follow = text.startswith("e ") or "nessa categoria" in text or "nisso" in text
    if re.search(r"compar|aument|diminui|gast(ei|o) (mais|menos) que", text):
        intent = "compare"
    elif pct or re.search(r"economiz|reduz|cort(ar|e)|poupar|dica|sugest", text):
        intent = "save"
    elif re.search(r"resumo|balanco|sobrou|resultado|situacao|relatorio", text):
        intent = "summary"
    elif re.search(r"receb|receita|ganhei|entr(ou|ada)|renda", text):
        intent = "income"
    elif re.search(r"gast|despes|categorias|saiu", text) or category:
        intent = "expenses"
    elif previous and (follow or month != default) and previous.intent not in ("balance", "help"):
        intent = previous.intent
    else:
        return reply(HELP)

    if not category and re.search(r"\b(?:gast\w*|despesas?) (?:com|em|na|no) ", text):
        target = re.split(r"\b(?:gast\w*|despesas?) (?:com|em|na|no) ", text)[-1]
        if not re.match(r"(?:mes\b|categorias?\b|cada categoria|todas as contas|\d{1,2}/\d{4}|\d{4}-\d{2}|"+"|".join(MONTHS)+r")",target):
            return reply("Não reconheci essa categoria. Use o nome cadastrado na lista de categorias.", "/categories")
    if category is None and follow and previous and previous.category in names and "total" not in text:
        category = previous.category
    if intent in ("summary", "income"):
        category = None
    turn.intent = intent
    turn.category = category
    report = build_report(db, user_id, month, 1, today)
    end = report["period"]["date_to"]
    period = f"{month:%d/%m/%Y} a {end:%d/%m/%Y}"
    report_url = f"/reports?month={month:%Y-%m}"
    params = dict(date_from=month, date_to=end, type="income" if intent=="income" else "expense")
    if category:
        params["category_id"] = category
    details = "/transactions?" + urlencode(params) + "#historico"
    entries = report["expenses_by_category"]
    total = report["expense_total"]
    scope = "todas as categorias" if not category else names[category]
    amount = total if not category else next(
        (item["total"] for item in entries if str(item["category_id"] or "none") == category), ZERO
    )
    if intent == "income":
        return reply(f"Receitas de {period}: {brl(report['income_total'])}. Transferências entre contas ficam de fora.", details)
    if intent == "summary":
        return reply(f"Resumo de {period}\nReceitas · {brl(report['income_total'])}\nDespesas · {brl(total)}\nResultado · {brl(report['net_total'])}", report_url)
    if intent == "compare":
        prior = shift(month, -1)
        last = month - timedelta(days=1)
        if end < shift(month, 1)-timedelta(days=1):
            last = last.replace(day=min(last.day, end.day))
        old = sum((v for k, _, v in get_expenses_by_category(db,user_id,prior,last)
                   if not category or str(k or "none")==category), ZERO)
        delta = amount-old
        change = ("Sem variação." if not delta else
                  f"Você gastou {brl(abs(delta))} a {'mais' if delta>0 else 'menos'}.")
        return reply(f"Despesas · {scope}\n{period} · {brl(amount)}\n{prior:%d/%m/%Y} a {last:%d/%m/%Y} · {brl(old)}\n{change} Considerei apenas os lançamentos registrados.", details)
    if amount == 0:
        return reply(f"Não encontrei despesas de {period} em {scope}. Você pode consultar outro mês.", details)
    if intent == "save":
        if "%" in text and (not pct or Decimal(pct[1].replace(",", ".")) > 100):
            return reply("Escolha uma redução entre 0% e 100%.")
        if pct or category:
            rate = Decimal(pct[1].replace(",", ".")) if pct else Decimal(5)
            saving = amount*rate/100
            return reply(f"De {period}, os gastos em {scope} somaram {brl(amount)}. Reduzir {str(rate).replace('.', ',')}% pouparia {brl(saving)}. O resultado simulado do período seria {brl(report['net_total']+saving)}. Nenhum lançamento foi alterado.", details)
        return reply(f"De {period}\n" + "\n\n".join(i["text"] for i in report["insights"]), report_url)
    if category:
        share = f"{amount*100/total:.1f}".replace(".", ",")
        return reply(f"De {period}, você gastou {brl(amount)} em {scope}, o equivalente a {share}% das despesas do período.", details)
    top = "\n".join(f"{item['category_name']} · {brl(item['total'])}" for item in entries[:3])
    count = report["count"]
    label = "lançamento" if count == 1 else "lançamentos"
    return reply(f"De {period}, você gastou {brl(total)} em {count} {label}.\n\nMaiores categorias\n{top}", details)
