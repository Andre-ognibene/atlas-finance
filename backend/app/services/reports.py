from calendar import monthrange
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID
from sqlalchemy.orm import Session

from app.repositories.dashboard_repository import report_rows

ZERO = Decimal("0.00")


def shift(month: date, offset: int) -> date:
    year, index = divmod(month.year * 12 + month.month - 1 + offset, 12)
    return date(year, index + 1, 1)


def brl(value):
    amount = value.quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
    return "R$ " + f"{amount:,.2f}".translate(str.maketrans(",.", ".,"))


def insights(rows, start, end, history_start):
    """Only compare completed calendar months with recorded expenses."""
    selected = [r for r in rows if r.day >= start]
    expenses = defaultdict(lambda: ZERO)
    names = {r.category_id: r.name or "Sem categoria" for r in rows}
    for row in selected:
        if row.kind == "expense":
            expenses[row.category_id] += row.total
    total = sum(expenses.values(), ZERO)
    income = sum((r.total for r in selected if r.kind == "income"), ZERO)
    tips = []

    def add(title, text, first=start, last=end, category="all"):
        tips.append(dict(title=title, text=text, date_from=first, date_to=last,
                         category=str(category) if category else "none"))

    if total:
        if not income:
            add("Receitas ausentes", f"Você registrou {brl(total)} em despesas e nenhuma receita. Confira as entradas antes de definir uma meta de economia.")
        elif total > income:
            add("Gastos acima das entradas", f"As despesas superaram as receitas em {brl(total-income)}. Confira cobranças duplicadas e despesas adiáveis para cobrir essa diferença.")
        else:
            add("Margem do período", f"Após as despesas, restaram {brl(income-total)} das receitas registradas. Confira as contas em aberto antes de reservar parte desse valor.")
        if expenses.get(None):
            add("Gastos sem categoria", f"Classifique {brl(expenses[None])} em lançamentos para entender melhor a distribuição dos gastos.", category=None)
        ranked = [key for key in expenses if key]
        if ranked:
            key = max(ranked, key=expenses.get)
            amount = expenses[key]
            share = f"{amount*100/total:.1f}".replace(".", ",")
            add(f"Maior categoria · {names[key]}", f"{brl(amount)} representam {share}% das despesas."
                + f" Se houver margem para reduzir 5% nessa categoria, a economia seria de {brl(amount/20)} no período.", category=key)

    # The last closed month versus the three preceding calendar months.
    last = shift(history_start, 3)
    cutoff = shift(last, 1) - timedelta(days=1)
    history = [r for r in rows if history_start <= r.day <= cutoff and r.kind == "expense"]
    if len({r.day.replace(day=1) for r in history}) == 4:
        past = defaultdict(lambda: ZERO)
        latest = defaultdict(lambda: ZERO)
        for r in history:
            (past if r.day < last else latest)[r.category_id] += r.total
        delta = sum(latest.values()) - sum(past.values())/3
        changes = {k: v - past[k]/3 for k,v in latest.items() if k and past[k] and v > past[k]/3}
        if changes:
            key = max(changes, key=changes.get)
            add(f"Aumento em {names[key]}", f"Em {last:%m/%Y}, foram {brl(latest[key])} contra {brl(past[key]/3)} de média nos três meses anteriores. Revise o acréscimo de {brl(changes[key])} antes de repetir esse gasto.", last, cutoff, key)
        elif abs(delta) >= Decimal(".005"):
            trend = "acima" if delta > 0 else "abaixo"
            add("Tendência entre contas", f"Em {last:%m/%Y}, o gasto ficou {brl(abs(delta))} {trend} da média dos três meses anteriores. Confira quais despesas foram pontuais antes de planejar o próximo mês.", last, cutoff)
    return tips


def build_report(db: Session, user_id: UUID, month: date, months: int, today: date):
    start = shift(month, 1-months)
    end = min(today, shift(month, 1) - timedelta(days=1))
    closed = shift(month, -1) if end.day < monthrange(end.year, end.month)[1] else month
    history_start = shift(closed, -3)
    rows = list(report_rows(db, user_id, min(start, history_start), end))
    selected = [r for r in rows if r.day >= start]
    categories = {}
    buckets = {}
    cursor = start
    while cursor <= end:
        following = shift(cursor, 1) if months > 1 else cursor + timedelta(days=7)
        buckets[cursor] = dict(date_from=cursor, date_to=min(end, following-timedelta(days=1)),
                               expense=ZERO, income=ZERO)
        cursor = following

    count = 0
    for r in selected:
        key = r.day.replace(day=1) if months > 1 else start + timedelta(days=7*((r.day-start).days//7))
        buckets[key][r.kind] += r.total
        if r.kind == "expense":
            count += r.entries
            item = categories.setdefault(r.category_id, dict(category_id=r.category_id,
                category_name=r.name or "Sem categoria", total=ZERO))
            item["total"] += r.total

    income = sum((b["income"] for b in buckets.values()), ZERO)
    expense = sum((b["expense"] for b in buckets.values()), ZERO)
    return dict(period=dict(date_from=start, date_to=end), income_total=income,
                expense_total=expense, net_total=income-expense, count=count,
                series=list(buckets.values()),
                expenses_by_category=sorted(categories.values(), key=lambda c:c["total"], reverse=True),
                insights=insights(rows, start, end, history_start))
