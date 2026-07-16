"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Shown after scanning a station QR: the task, the completion code, and -
// if this device is signed in as the player whose turn it is - a one-tap
// complete button.
export default function ScanClient({
  station,
  title,
  description,
  code,
  canSubmit,
}: {
  station: number;
  title: string;
  description: string;
  code: string;
  canSubmit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not complete");
      setDone(true);
      setTimeout(() => router.push("/"), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <main className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="text-7xl">🎉</div>
        <h1 className="text-2xl font-black text-emerald-300">Task complete!</h1>
        <p className="text-slate-300">The turn passes to your next teammate…</p>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto px-4 py-10 space-y-6">
      <div className="text-center">
        <div className="text-xs uppercase tracking-widest text-violet-400">
          Station {station}
        </div>
        <h1 className="text-3xl font-black mt-1">{title}</h1>
      </div>

      <div className="bg-slate-900/80 border border-violet-500/40 rounded-2xl p-6">
        <div className="text-xs uppercase tracking-widest text-slate-400 mb-2">
          Your mission
        </div>
        <p className="text-lg leading-relaxed">{description}</p>
      </div>

      <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-6 text-center">
        <div className="text-xs uppercase tracking-widest text-emerald-300 mb-2">
          Completion code
        </div>
        <div className="text-4xl font-black font-mono tracking-widest text-emerald-200">
          {code}
        </div>
      </div>

      {canSubmit ? (
        <div className="space-y-2">
          <button
            onClick={submit}
            disabled={busy}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl text-lg"
          >
            {busy ? "…" : "✓ We did it — complete this task"}
          </button>
          {error && <p className="text-red-400 text-sm text-center">{error}</p>}
        </div>
      ) : (
        <p className="text-sm text-slate-400 text-center">
          Do the task first 😄 then whoever&apos;s turn it is types this code
          into the game on their signed-in device (phone or laptop) to pass
          the turn.
        </p>
      )}
    </main>
  );
}
