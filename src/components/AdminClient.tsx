"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { teamSizes, stationForSlot, TASK_COUNT } from "@/lib/game";
import type { GameState, Player, Task, Team } from "@/lib/types";

export default function AdminClient() {
  const supabase = useMemo(() => createClient(), []);
  const [game, setGame] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [g, p, t] = await Promise.all([
      supabase.from("game_state").select("*").eq("id", 1).single(),
      supabase.from("players").select("*").order("created_at"),
      supabase.from("teams").select("*").order("id"),
    ]);
    if (g.data) setGame(g.data as GameState);
    if (p.data) setPlayers(p.data as Player[]);
    if (t.data) setTeams(t.data as Team[]);
  }, [supabase]);

  const loadTasks = useCallback(async () => {
    const res = await fetch("/api/admin/tasks");
    const data = await res.json();
    if (res.ok) setTasks(data.tasks);
  }, []);

  useEffect(() => {
    loadAll();
    loadTasks();
    const channel = supabase
      .channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, loadAll)
      .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, loadAll)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_state" }, loadAll)
      .subscribe();
    const poll = setInterval(loadAll, 10000);
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [supabase, loadAll, loadTasks]);

  const call = async (url: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setMsg(
        data.teams
          ? `🎉 Started! ${data.players} players → ${data.teams} teams (sizes: ${data.sizes.join(", ")})`
          : "✅ Done"
      );
      loadAll();
    } catch (e) {
      setMsg(`❌ ${e instanceof Error ? e.message : "Failed"}`);
    } finally {
      setBusy(false);
    }
  };

  const saveTasks = async () => {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/tasks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks }),
    });
    const data = await res.json();
    setMsg(res.ok ? "✅ Tasks saved" : `❌ ${data.error}`);
    setBusy(false);
  };

  const editTask = (number: number, field: keyof Task, value: string) =>
    setTasks((ts) =>
      ts.map((t) => (t.number === number ? { ...t, [field]: value } : t))
    );

  const sizes = teamSizes(players.length);

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-black">🎛️ Host Console</h1>
        <a href="/" className="text-violet-300 text-sm hover:underline">
          ← Player view
        </a>
      </header>

      {msg && (
        <div className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm">
          {msg}
        </div>
      )}

      {/* Status + controls */}
      <section className="grid sm:grid-cols-3 gap-4">
        <Stat label="Phase" value={game?.status === "active" ? "🟢 LIVE" : "🟡 Registration"} />
        <Stat label="Registered" value={String(players.length)} />
        <Stat
          label="Teams (when started)"
          value={players.length ? `${sizes.length} × ${Math.min(...sizes)}-${Math.max(...sizes)}` : "—"}
        />
      </section>

      <section className="flex flex-wrap gap-3">
        {game?.status === "registration" ? (
          <button
            onClick={() =>
              call(
                "/api/start",
                `Start the hunt with ${players.length} players in ${sizes.length} teams? Registration closes.`
              )
            }
            disabled={busy || players.length < 2}
            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white font-bold px-6 py-3 rounded-xl"
          >
            🚀 Start the hunt
          </button>
        ) : (
          <button
            onClick={() =>
              call("/api/reset", "Reset to registration? All team progress is lost.")
            }
            disabled={busy}
            className="bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold px-6 py-3 rounded-xl"
          >
            ↩️ Reset to registration
          </button>
        )}
        <button
          onClick={() =>
            call(
              "/api/reset?wipe=players",
              "Wipe EVERYTHING including registrations? (Use after the event / for a fresh test.)"
            )
          }
          disabled={busy}
          className="bg-red-700 hover:bg-red-600 disabled:opacity-40 text-white font-bold px-6 py-3 rounded-xl"
        >
          🗑️ Full wipe
        </button>
        <a
          href="/admin/qr"
          target="_blank"
          className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3 rounded-xl"
        >
          🖨️ Print QR codes
        </a>
      </section>

      {/* Live team progress */}
      {game?.status === "active" && teams.length > 0 && (
        <section>
          <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">
            Live team progress
          </h2>
          <div className="grid sm:grid-cols-2 gap-2">
            {teams.map((t) => (
              <div
                key={t.id}
                className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3"
              >
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-semibold">
                    {t.finished_at ? "🏁 " : ""}
                    {t.id}. {t.name}
                  </span>
                  <span className="text-slate-400">
                    {!t.finished_at && (
                      <span className="text-violet-300">
                        at st. {stationForSlot(t.start_offset, t.progress)} ·{" "}
                      </span>
                    )}
                    {t.progress}/{TASK_COUNT}
                  </span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${t.finished_at ? "bg-emerald-400" : "bg-violet-400"}`}
                    style={{ width: `${(t.progress / TASK_COUNT) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Registered players */}
      <section>
        <h2 className="text-sm uppercase tracking-widest text-slate-400 mb-3">
          Registered players
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => (
            <span
              key={p.id}
              className="bg-slate-900 border border-slate-800 rounded-full px-3 py-1 text-xs"
            >
              {p.name}
              {p.team_id ? ` · T${p.team_id}#${p.position}` : ""}
            </span>
          ))}
          {!players.length && <span className="text-slate-500 text-sm">Nobody yet</span>}
        </div>
      </section>

      {/* Task editor */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm uppercase tracking-widest text-slate-400">
            Tasks & secret codes
          </h2>
          <button
            onClick={saveTasks}
            disabled={busy}
            className="bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white font-bold px-5 py-2 rounded-xl text-sm"
          >
            💾 Save tasks
          </button>
        </div>
        {tasks.map((t) => (
          <div
            key={t.number}
            className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2"
          >
            <div className="flex gap-2 items-center">
              <span className="font-black text-violet-400 w-8">#{t.number}</span>
              <input
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-semibold"
                value={t.title}
                onChange={(e) => editTask(t.number, "title", e.target.value)}
                placeholder="Task title"
              />
              <input
                className="w-32 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono"
                value={t.code}
                onChange={(e) => editTask(t.number, "code", e.target.value)}
                placeholder="CODE"
              />
            </div>
            <textarea
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm"
              rows={2}
              value={t.description}
              onChange={(e) => editTask(t.number, "description", e.target.value)}
              placeholder="What the pair must do (revealed after QR scan)"
            />
            <input
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm"
              value={t.location_hint}
              onChange={(e) => editTask(t.number, "location_hint", e.target.value)}
              placeholder="Location hint (shown to the player whose turn it is)"
            />
          </div>
        ))}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-xl font-black mt-0.5">{value}</div>
    </div>
  );
}
