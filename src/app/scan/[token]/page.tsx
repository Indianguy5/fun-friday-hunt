import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTurnContext } from "@/lib/turn-server";
import ScanClient from "@/components/ScanClient";

export const dynamic = "force-dynamic";

// The page a printed station QR code opens. Reveals the task only to the
// right person, at the right station, at the right time.
export default async function ScanPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const admin = createAdminClient();
  const { data: task } = await admin
    .from("tasks")
    .select("number, title, description")
    .eq("qr_token", token)
    .single();

  if (!task) {
    return <Msg emoji="🤔" title="Unknown QR code" body="This code isn't part of the hunt." />;
  }

  const ctx = await getTurnContext();
  if (typeof ctx === "string") {
    return (
      <Msg
        emoji="🔒"
        title={`Station ${task.number}`}
        body={
          ctx === "Not signed in"
            ? "Sign in on the main page first, then scan again."
            : ctx
        }
      />
    );
  }

  if (ctx.turn.taskNumber !== task.number) {
    return (
      <Msg
        emoji="🧭"
        title="Wrong station!"
        body={`This is station ${task.number}, but team ${ctx.team.name} needs station ${ctx.turn.taskNumber} right now. Check the app for the location hint.`}
      />
    );
  }

  if (!ctx.isCurrent && !ctx.isHelper) {
    const current = ctx.turn.currentIdx != null ? ctx.roster[ctx.turn.currentIdx] : null;
    return (
      <Msg
        emoji="⏳"
        title="Not your turn yet"
        body={`It's ${current?.name ?? "someone else"}'s turn for ${ctx.team.name}. Cheer them on!`}
      />
    );
  }

  return (
    <ScanClient
      station={task.number}
      title={task.title}
      description={task.description}
      teamName={ctx.team.name}
      isHelper={ctx.isHelper}
    />
  );
}

function Msg({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <main className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
      <div className="text-6xl">{emoji}</div>
      <h1 className="text-2xl font-black">{title}</h1>
      <p className="text-slate-400">{body}</p>
      <Link href="/" className="inline-block text-violet-300 hover:underline">
        ← Back to the hunt
      </Link>
    </main>
  );
}
