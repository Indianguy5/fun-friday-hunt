import { createAdminClient } from "@/lib/supabase/admin";
import { getTurnContext } from "@/lib/turn-server";
import ScanClient from "@/components/ScanClient";
import Link from "next/link";

export const dynamic = "force-dynamic";

// The page a printed station QR code opens. No sign-in needed: anyone at
// the station can see the task and the completion code (you have to be
// physically here to scan it). The code is then typed into the game on
// whatever device the player is signed in on - and it only works for the
// team whose current station this is, so turns stay honest.
export default async function ScanPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const admin = createAdminClient();
  const { data: task } = await admin
    .from("tasks")
    .select("number, title, description, code")
    .eq("qr_token", token)
    .single();

  if (!task) {
    return (
      <main className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="text-6xl">🤔</div>
        <h1 className="text-2xl font-black">Unknown QR code</h1>
        <p className="text-slate-400">This code isn&apos;t part of the hunt.</p>
        <Link href="/" className="inline-block text-violet-300 hover:underline">
          ← Back to the hunt
        </Link>
      </main>
    );
  }

  // If the scanning device happens to be signed in as the current player
  // (or helper) at the right station, offer a one-tap complete button.
  const ctx = await getTurnContext();
  const canSubmit =
    typeof ctx !== "string" &&
    ctx.turn.taskNumber === task.number &&
    (ctx.isCurrent || ctx.isHelper);

  return (
    <ScanClient
      station={task.number}
      title={task.title}
      description={task.description}
      code={task.code}
      canSubmit={canSubmit}
    />
  );
}
