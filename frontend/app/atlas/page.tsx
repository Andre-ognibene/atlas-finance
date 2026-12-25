import AppShell from "@/components/app-shell";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import Chat, { type History } from "./chat";
import "./atlas.css";

export const metadata = { title: "Atlas" };

export default async function AtlasPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const token = await requireAccessToken();
  const history = await serverGet<History>("/atlas/messages", token);
  const { month } = await searchParams;
  const current = new Date().toISOString().slice(0, 7);
  const initial =
    typeof month === "string" &&
    /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(month) &&
    month <= current
      ? month
      : current;
  return (
    <AppShell>
      <Chat
        pinned={month === initial}
        key={history.user_id + initial + String(month === initial)}
        history={history}
        initial={initial}
        current={current}
      />
    </AppShell>
  );
}
