"use client";

import {
  memo,
  useSyncExternalStore,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChartNoAxesCombined,
  CalendarDays,
  Coins,
  ReceiptText,
  Wallet,
  Trash2,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/client-api";

type Exchange = {
  id: number;
  question: string;
  answer: string;
  month: string;
  href: string | null;
  created_at: string;
};
export type History = {
  user_id: string;
  first_name: string;
  turns: Exchange[];
  more: boolean;
};
const api = "/atlas/messages";
const prompts = [
  {
    icon: ReceiptText,
    color: "#60e6bc",
    question: "Quanto eu gastei?",
    label: "Ver minhas despesas",
  },
  {
    icon: ChartNoAxesCombined,
    color: "#99b9ff",
    question: "Compare com o mês anterior",
    label: "Comparar gastos",
  },
  {
    icon: Coins,
    color: "#ffc88a",
    question: "Onde posso economizar?",
    label: "Encontrar oportunidades",
  },
  {
    icon: Wallet,
    color: "#c6a1fc",
    question: "Qual é meu saldo atual?",
    label: "Consultar contas ativas",
  },
];

function Orb() {
  return (
    <svg viewBox="-64 -64 128 128" className="atlas-orb" aria-hidden>
      <defs>
        <linearGradient id="wave" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#98ffe1" />
          <stop offset=".48" stopColor="#24e8b1" />
          <stop offset="1" stopColor="#56a4ff" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#wave)" strokeWidth="1.15">
        {Array.from({ length: 40 }, (_, i) => (
          <ellipse
            key={i}
            rx={55 - i * 0.28}
            ry={27 + i * 0.4}
            transform={"rotate(" + i * 4.5 + ")"}
            opacity={0.45 + i * 0.011}
          />
        ))}
      </g>
      <path d="M0-18Q2-2 17 0Q2 2 0 18Q-2 2-17 0Q-2-2 0-18" fill="#c8fff1" />
    </svg>
  );
}

const clock = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const Message = memo(function Message({
  t,
  local,
}: {
  t: Exchange;
  local: boolean;
}) {
  return (
    <article>
      <p className="atlas-user">{t.question}</p>
      <div className="atlas-response">
        <Sparkles size={19} />
        <div>
          <b>Atlas</b>
          <time dateTime={t.created_at}>
            {local ? clock.format(new Date(t.created_at)) : null}
          </time>
          <p>{t.answer}</p>
          {t.href && (
            <a href={t.href}>
              {linkName(t.href)}
              <ArrowUpRight size={15} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
});

function linkName(href: string) {
  if (href.startsWith("/reports")) return "Abrir relatório";
  if (href === "/accounts") return "Ver contas";
  if (href === "/categories") return "Ver categorias";
  if (href === "/dashboard") return "Abrir painel";
  return "Ver lançamentos";
}

export default function Chat({
  history,
  initial,
  current,
  pinned,
}: {
  history: History;
  initial: string;
  current: string;
  pinned: boolean;
}) {
  // A conversa vem do servidor, mas o horário depende do fuso do navegador.
  const local = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const name = history.first_name;
  const latest = history.turns.at(-1);
  const [month, setMonth] = useState(
    !pinned && latest ? latest.month.slice(0, 7) : initial,
  );
  const [turns, setTurns] = useState<Exchange[]>(history.turns);
  const [more, setMore] = useState(history.more);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const last = turns.at(-1);
  useEffect(() => {
    const area = log.current;
    if (!area) return;
    area.scrollTop = area.scrollHeight;
    let atBottom = true;
    function onScroll() {
      if (area)
        atBottom = area.scrollHeight - area.scrollTop - area.clientHeight < 24;
    }
    const observer = new ResizeObserver(() => {
      if (atBottom) area.scrollTop = area.scrollHeight;
    });
    observer.observe(area);
    area.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      area.removeEventListener("scroll", onScroll);
    };
  }, [last?.id, pending]);

  async function older() {
    setBusy("older");
    setError("");
    const area = log.current;
    const height = area?.scrollHeight || 0;
    try {
      const data = await apiRequest<History>(
        "GET",
        api + "?before=" + turns[0].id,
      );
      setMore(data.more);
      setTurns((old) => [...data.turns, ...old]);
      requestAnimationFrame(() => {
        if (area) area.scrollTop += area.scrollHeight - height;
      });
    } catch {
      setError(
        "Não consegui carregar as mensagens anteriores. Tente novamente.",
      );
    } finally {
      setBusy("");
    }
  }
  async function send(question: string) {
    if (busy || !question.trim()) return;
    setBusy("sending");
    setPending(question.trim());
    setInput("");
    setError("");
    try {
      const result = await apiRequest<Exchange>("POST", api, {
        message: question.trim(),
        month: month + "-01",
      });
      setMonth(result.month.slice(0, 7));
      setTurns((prev) => [...prev, result]);
    } catch {
      setInput(question);
      setError(
        "Não consegui confirmar o envio. Confira sua conexão e recarregue o histórico antes de tentar novamente.",
      );
    } finally {
      setBusy("");
      setPending("");
      if (window.innerWidth > 768)
        requestAnimationFrame(() => field.current?.focus());
    }
  }
  async function clear() {
    confirm.current?.close();
    setBusy("clearing");
    setError("");
    try {
      await apiRequest("DELETE", api);
      setTurns([]);
      setMore(false);
      setInput("");
      setMonth(current);
    } catch {
      setError("Não foi possível apagar o histórico. Tente novamente.");
    } finally {
      setBusy("");
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }
  const empty = !turns.length && !pending;
  return (
    <div className="atlas-room">
      <header className="atlas-top">
        <h1>
          <Sparkles size={22} />
          Atlas
        </h1>
        <div>
          <label>
            <CalendarDays size={17} />
            <input
              type="month"
              aria-label="Mês da conversa"
              min="1900-01"
              max={current}
              value={month}
              disabled={!!busy}
              onChange={(e) => {
                const m = e.target.value;
                if (m >= "1900-01" && m <= current) setMonth(m);
              }}
            />
          </label>
          {!!turns.length && (
            <button
              aria-label="Apagar histórico"
              title="Apagar histórico"
              disabled={!!busy}
              onClick={() => confirm.current?.showModal()}
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </header>
      {empty ? (
        <div className="atlas-welcome">
          <Orb />
          <h2>
            Olá, <span>{name}.</span>
          </h2>
          <p>O que você quer saber sobre seu dinheiro?</p>
          <div className="atlas-prompts">
            {prompts.map(({ question, label, icon: Icon, color }) => (
              <button
                key={question}
                onClick={() => send(question)}
                disabled={!!busy}
              >
                <Icon size={22} color={color} />
                <strong>{question}</strong>
                <small>{label}</small>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={log}
          className="atlas-log"
          role="log"
          aria-label="Conversa com o Atlas"
        >
          {more && (
            <button className="atlas-earlier" disabled={!!busy} onClick={older}>
              {busy === "older" ? "Carregando…" : "Ver mensagens anteriores"}
            </button>
          )}
          {turns.map((t) => (
            <Message key={t.id} t={t} local={local} />
          ))}
          {pending && (
            <>
              <p className="atlas-user">{pending}</p>
              <div role="status" className="atlas-response">
                <Sparkles size={19} />
                Consultando seus dados…
              </div>
            </>
          )}
        </div>
      )}
      <footer>
        {error && <p role="alert">{error}</p>}
        {!empty && (
          <div className="atlas-follow">
            {[
              "Resumo do mês",
              "Quanto eu gastei?",
              "Onde posso economizar?",
              "E no mês anterior?",
            ].map((q) => (
              <button disabled={!!busy} key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={submit}>
          <input
            ref={field}
            aria-label="Mensagem para Atlas"
            placeholder="Pergunte ao Atlas…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            autoComplete="off"
            disabled={!!busy}
          />
          <button aria-label="Enviar" disabled={!!busy || !input.trim()}>
            <ArrowUp size={23} />
          </button>
        </form>
        <p>
          <LockKeyhole size={13} />
          Conversa salva na sua conta. Análise por regras, sem IA externa.
        </p>
      </footer>
      <dialog ref={confirm} aria-label="Apagar histórico">
        <h2>Apagar histórico?</h2>
        <p>
          Isso exclui a conversa da sua conta em todos os dispositivos. Seus
          lançamentos serão mantidos.
        </p>
        <div>
          <button onClick={() => confirm.current?.close()}>Cancelar</button>
          <button onClick={clear}>Apagar conversa</button>
        </div>
      </dialog>
    </div>
  );
}
