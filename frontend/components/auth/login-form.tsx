"use client";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const [register, mode] = useState(false),
    [sending, wait] = useState(false),
    [visible, reveal] = useState(false),
    [error, message] = useState("");
  const router = useRouter();
  const [navigating, navigate] = useTransition();
  const busy = sending || navigating;
  const [slow, setSlow] = useState(false);
  const prepared = useRef(false);
  function prepare() {
    if (prepared.current || busy) return;
    prepared.current = true;
    // Não aguarde a preparação nem envie os campos do formulário.
    void fetch("/api/auth/prepare", {
      method: "POST",
      credentials: "omit",
      cache: "no-store",
    }).catch(() => undefined);
  }
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [sending]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSlow(false);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (register && String(data.full_name).trim().length < 2)
      return message("Informe seu nome completo.");
    wait(true);
    message("");
    try {
      if (register) {
        const result = await fetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(data),
        });
        if (!result.ok) {
          message(
            result.status === 409
              ? "E-mail já cadastrado. Entre com sua senha."
              : result.status === 422
                ? "Confira o nome, o e-mail e a senha."
                : "Cadastro indisponível. Tente novamente.",
          );
          return;
        }
        mode(false);
      }
      const res = await fetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: data.email, password: data.password }),
      });
      if (res.ok) {
        navigate(() => router.replace("/dashboard"));
        return;
      }
      message(
        res.status === 429
          ? "Muitas tentativas. Aguarde um minuto."
          : res.status === 401 || res.status === 422
            ? "E-mail ou senha inválidos."
            : "Serviço indisponível. Tente novamente.",
      );
    } catch {
      message("Confira sua conexão e tente novamente.");
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit} onFocus={prepare} aria-busy={busy}>
      <h2>{register ? "Crie sua conta" : "Boas-vindas!"}</h2>
      <p>
        {register
          ? "Comece a organizar suas finanças."
          : "Entre para acessar seu painel financeiro."}
      </p>
      {register && (
        <label>
          Nome completo
          <span>
            <UserRound />
            <input
              name="full_name"
              autoComplete="name"
              required
              maxLength={100}
              minLength={2}
              placeholder="Seu nome"
            />
          </span>
        </label>
      )}
      <label>
        E-mail
        <span>
          <Mail />
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            maxLength={255}
            required
          />
        </span>
      </label>
      <label htmlFor="password">Senha</label>
      <span>
        <LockKeyhole />
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={register ? "new-password" : "current-password"}
          placeholder={
            register ? "No mínimo 12 caracteres" : "Digite sua senha"
          }
          required
          minLength={register ? 12 : 1}
          maxLength={128}
        />
        <button
          type="button"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => reveal(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
      {slow && sending && (
        <div role="status" className="mt-4 text-sm text-slate-300">
          O servidor pode estar iniciando após um período de inatividade. A
          primeira conexão pode levar cerca de um minuto.
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 text-sm text-rose-300">
          {error}
        </div>
      )}
      <button disabled={busy} type="submit">
        {navigating
          ? "Abrindo painel…"
          : sending
            ? register
              ? "Criando conta…"
              : "Entrando…"
            : register
              ? "Criar conta"
              : "Entrar"}
        <ArrowRight />
      </button>
      <div className="text-center text-sm text-slate-400">
        {register ? "Já tem uma conta?" : "Ainda não tem conta?"}{" "}
        <button
          className="font-bold text-emerald-300"
          disabled={busy}
          type="button"
          onClick={() => {
            mode(!register);
            message("");
            reveal(false);
          }}
        >
          {register ? "Entrar" : "Criar conta"}
        </button>
      </div>
      <small>
        <ShieldCheck />
        Sessão protegida
      </small>
    </form>
  );
}
