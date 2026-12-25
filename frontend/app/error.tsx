"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] p-8 text-white">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-bold">Não foi possível carregar os dados</h1>
        <p className="text-slate-400">
          Verifique sua conexão e tente novamente.
        </p>
        <button
          onClick={() => reset()}
          className="rounded-xl bg-emerald-500 px-5 py-2 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
