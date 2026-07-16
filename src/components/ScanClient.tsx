"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Shown after a valid QR scan: the revealed task + secret-code entry.
export default function ScanClient({
  station,
  title,
  description,
  teamName,
  isHelper,
}: {
  station: number;
  title: string;
  description: string;
  teamName: string;
  isHelper: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Wrong code");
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
          {teamName} · Station {station}
          {isHelper && " · you're the helper 🤝"}
        </div>
        <h1 className="text-3xl font-black mt-1">{title}</h1>
      </div>

      <div className="bg-slate-900/80 border border-violet-500/40 rounded-2xl p-6">
        <div className="text-xs uppercase tracking-widest text-slate-400 mb-2">
          Your mission
        </div>
        <p className="text-lg leading-relaxed">{description}</p>
      </div>

      <form onSubmit={submit} className="space-y-2">
        <label className="text-sm text-slate-400">
          Done? Enter the secret code from the station volunteer:
        </label>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Secret code"
            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 font-mono uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-violet-400"
            autoCapitalize="characters"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold px-6 rounded-xl"
          >
            {busy ? "…" : "Done ✓"}
          </button>
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
      </form>
    </main>
  );
}
