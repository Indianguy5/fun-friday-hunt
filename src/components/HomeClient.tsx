"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getTurnInfo, stationForSlot, TASK_COUNT } from "@/lib/game";
import type { GameState, Player, Team } from "@/lib/types";

export default function HomeClient({ isAdmin }: { isAdmin: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const registering = useRef(false);

  const loadAll = useCallback(async () => {
    const [g, p, t] = await Promise.all([
      supabase.from("game_state").select("*").eq("id", 1).single(),
      // Only the columns the UI needs - 200 clients re-fetch this list on
      // every change, so the payload size matters for bandwidth quotas
      supabase
        .from("players")
        .select("id,name,team_id,position,created_at")
        .order("created_at"),
      supabase.from("teams").select("*").order("id"),
    ]);
    if (g.data) setGame(g.data as GameState);
    if (p.data) setPlayers(p.data as Player[]);
    if (t.data) setTeams(t.data as Team[]);
  }, [supabase]);

  // --- auth ---
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  // --- initial load + realtime + safety-net polling ---
  useEffect(() => {
    if (!user) return;
    loadAll();

    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(loadAll, 250); // debounce bursts of changes
    };

    const channel = supabase
      .channel("game-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "game_state" },
        reload
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "teams" },
        reload
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        reload
      )
      .subscribe();

    // Fallback if realtime hiccups (e.g. client 201+ past the free-tier
    // connection cap). 30s keeps 200 clients well inside bandwidth quotas.
    const poll = setInterval(loadAll, 30000);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [supabase, user, loadAll]);

  // --- auto-register the signed-in user during the registration phase ---
  // (the host is never registered - they run the show from /admin)
  const me = user ? players.find((p) => p.id === user.id) : undefined;
  useEffect(() => {
    if (!user || !game || me || registering.current || isAdmin) return;
    if (game.status !== "registration") return;
    registering.current = true;
    supabase
      .from("players")
      .insert({
        id: user.id,
        email: user.email ?? "",
        name:
          (user.user_metadata?.full_name as string) ??
          user.email?.split("@")[0] ??
          "Player",
        avatar_url: (user.user_metadata?.avatar_url as string) ?? null,
      })
      .then(({ error }) => {
        registering.current = false;
        // 23505 = already registered (double-tab race) - that's fine
        if (!error || error.code === "23505") loadAll();
      });
  }, [user, game, me, isAdmin, supabase, loadAll]);

  const signIn = () =>
    supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });

  const signOut = async () => {
    await supabase.auth.signOut();
    location.reload();
  };

  // ---------- render ----------
  if (!authReady) {
    return <Shell><p className="text-center text-slate-400 py-20">Loading…</p></Shell>;
  }

  if (!user) {
    return (
      <Shell>
        <div className="text-center py-16 space-y-6">
          <h1 className="text-4xl font-black tracking-tight">
            🕵️ Fun Friday <span className="text-violet-400">Treasure Hunt</span>
          </h1>
          <p className="text-slate-300 max-w-md mx-auto">
            Team up with strangers, race through 20 QR-code stations, and
            take turns solving challenges. One hour. Twenty teams. One winner.
          </p>
          <button
            onClick={signIn}
            className="inline-flex items-center gap-3 bg-white text-slate-900 font-semibold px-6 py-3 rounded-xl hover:bg-slate-200 transition"
          >
            <GoogleIcon /> Sign in with Google to register
          </button>
        </div>
      </Shell>
    );
  }

  if (!game) {
    return <Shell><p className="text-center text-slate-400 py-20">Connecting…</p></Shell>;
  }

  return (
    <Shell
      header={
        <div className="flex items-center justify-between">
          <span className="font-bold">🕵️ Fun Friday Hunt</span>
          <div className="flex items-center gap-3 text-sm">
            {isAdmin && (
              <a href="/admin" className="text-violet-300 hover:underline">
                Admin
              </a>
            )}
            <span className="text-slate-400 hidden sm:inline">
              {me?.name ?? user.email}
            </span>
            <button onClick={signOut} className="text-slate-500 hover:text-slate-300">
              Sign out
            </button>
          </div>
        </div>
      }
    >
      {game.status === "registration" ? (
        <Lobby me={me} count={players.length} isAdmin={isAdmin} />
      ) : (
        <ActiveGame me={me} players={players} teams={teams} isAdmin={isAdmin} />
      )}
    </Shell>
  );
}

// ================= Lobby =================

function Lobby({
  me,
  count,
  isAdmin,
}: {
  me?: Player;
  count: number;
  isAdmin: boolean;
}) {
  return (
    <div className="text-center py-12 space-y-8">
      <div>
        <div className="text-6xl mb-4">{isAdmin ? "🎤" : "🎟️"}</div>
        <h2 className="text-2xl font-bold">
          {isAdmin
            ? "You're the host!"
            : me
            ? `You're in, ${me.name.split(" ")[0]}!`
            : "Registering you…"}
        </h2>
        <p className="text-slate-400 mt-2">
          {isAdmin
            ? "You won't be drawn into a team — run the show from the Admin panel."
            : "Hang tight — the host will start the hunt soon. Teams are drawn randomly, so get ready to meet some new people!"}
        </p>
      </div>
      <div className="inline-block bg-slate-900/70 border border-slate-800 rounded-2xl px-10 py-6">
        <div className="text-5xl font-black text-violet-400">{count}</div>
        <div className="text-slate-400 text-sm mt-1">
          {count === 1 ? "hunter registered" : "hunters registered"}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        This page updates live — no need to refresh.
      </p>
    </div>
  );
}

// ================= Active game =================

function ActiveGame({
  me,
  players,
  teams,
  isAdmin,
}: {
  me?: Player;
  players: Player[];
  teams: Team[];
  isAdmin: boolean;
}) {
  if (!me || me.team_id == null) {
    return (
      <div className="text-center py-16 space-y-3">
        <div className="text-5xl">{isAdmin ? "🎤" : "😅"}</div>
        <h2 className="text-xl font-bold">
          {isAdmin ? "The hunt is live!" : "The hunt already started"}
        </h2>
        <p className="text-slate-400">
          {isAdmin ? (
            <>
              You&apos;re the host — follow every team live on the{" "}
              <a href="/admin" className="text-violet-300 hover:underline">
                Admin panel
              </a>
              .
            </>
          ) : (
            "You weren't registered when teams were drawn. Find the host — they can slot you in as a helper!"
          )}
        </p>
      </div>
    );
  }

  const team = teams.find((t) => t.id === me.team_id);
  if (!team) return null;

  const roster = players
    .filter((p) => p.team_id === team.id)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const turn = getTurnInfo(team.progress, team.start_offset, roster.length);
  const current = turn.currentIdx != null ? roster[turn.currentIdx] : null;
  const helper = turn.helperIdx != null ? roster[turn.helperIdx] : null;
  const next = turn.nextIdx != null ? roster[turn.nextIdx] : null;

  const finishedTeams = teams
    .filter((t) => t.finished_at)
    .sort((a, b) => (a.finished_at! < b.finished_at! ? -1 : 1));
  const myRank = finishedTeams.findIndex((t) => t.id === team.id) + 1;

  const isMyTurn = current?.id === me.id;
  const isHelper = helper?.id === me.id;
  const isNext = next?.id === me.id;

  return (
    <div className="space-y-6 py-6">
      {/* Team header */}
      <div className="flex items-end justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest text-violet-400">
            Team {team.id}
          </div>
          <h2 className="text-2xl font-black">{team.name}</h2>
          <div className="text-xs text-slate-500 mt-0.5">
            Route starts at station {team.start_offset + 1}
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-black text-violet-400">
            {team.progress}<span className="text-slate-500 text-xl">/{TASK_COUNT}</span>
          </div>
          <div className="text-xs text-slate-400">tasks done</div>
        </div>
      </div>

      {/* Turn banner */}
      {turn.finished ? (
        <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-2">
          <div className="text-5xl">🏆</div>
          <h3 className="text-xl font-bold text-emerald-300">
            You finished all {TASK_COUNT} tasks!
          </h3>
          {myRank > 0 && (
            <p className="text-emerald-200">
              Your team came in <b>#{myRank}</b>
              {myRank === 1 && " — CHAMPIONS! 🎉"}
            </p>
          )}
        </div>
      ) : (
        <div
          className={`rounded-2xl p-5 border ${
            isMyTurn
              ? "bg-violet-500/15 border-violet-400"
              : "bg-slate-900/70 border-slate-800"
          }`}
        >
          <div className="text-xs uppercase tracking-widest text-slate-400 mb-1">
            Now playing — Station {turn.taskNumber}
          </div>
          <div className="text-lg">
            {isMyTurn ? (
              <span className="font-bold text-violet-300">
                It&apos;s YOUR turn! 🎯
              </span>
            ) : (
              <span>
                <b>{current?.name}</b>&apos;s turn
              </span>
            )}
            {helper && (
              <span className="text-slate-300">
                {" "}· helped by {isHelper ? <b className="text-amber-300">YOU 🤝</b> : <b>{helper.name}</b>}
              </span>
            )}
          </div>
          {next && (
            <div className="text-sm mt-2 text-slate-400">
              Up next:{" "}
              {isNext ? (
                <b className="text-amber-300">YOU — get ready! ⏳</b>
              ) : (
                <b>{next.name}</b>
              )}
            </div>
          )}
          {(isMyTurn || isHelper) && <MyTurnPanel isHelper={isHelper} />}
        </div>
      )}

      {/* Blueprint */}
      <div>
        <h3 className="text-sm uppercase tracking-widest text-slate-400 mb-3">
          Relay blueprint
          {roster.length === 1 && (
            <span className="normal-case tracking-normal text-slate-500">
              {" "}
              — solo squad, every turn is yours 💪
            </span>
          )}
        </h3>
        <ol className="space-y-1.5">
          {Array.from({ length: TASK_COUNT }, (_, slot) => {
            const solo = roster.length === 1;
            const p = roster[slot % roster.length];
            const helperP =
              slot > 0 && !solo ? roster[(slot - 1) % roster.length] : null;
            const station = stationForSlot(team.start_offset, slot);
            const done = slot < team.progress;
            const isCurrent = !turn.finished && slot === team.progress;
            return (
              <li
                key={slot}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 border text-sm ${
                  isCurrent
                    ? "bg-violet-500/15 border-violet-400"
                    : done
                    ? "bg-emerald-500/5 border-emerald-500/30 text-slate-400"
                    : "bg-slate-900/50 border-slate-800"
                }`}
              >
                <span className="w-6 text-center">
                  {done ? "✅" : isCurrent ? "▶️" : "•"}
                </span>
                <span className="font-mono text-xs text-slate-500 w-20">
                  Station {station}
                </span>
                <span className={`flex-1 ${isCurrent ? "font-bold" : ""}`}>
                  {solo
                    ? isCurrent
                      ? "Your turn"
                      : ""
                    : (
                        <>
                          {p?.name ?? "—"}
                          <span className="text-slate-500">
                            {" "}
                            (#{(slot % roster.length) + 1})
                          </span>
                        </>
                      )}
                </span>
                {helperP && helperP.id !== p?.id && !done && (
                  <span className="text-xs text-slate-500 hidden sm:inline">
                    + {helperP.name.split(" ")[0]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Leaderboard */}
      {finishedTeams.length > 0 && (
        <div>
          <h3 className="text-sm uppercase tracking-widest text-slate-400 mb-3">
            🏁 Finish line
          </h3>
          <ol className="space-y-1.5">
            {finishedTeams.map((t, i) => (
              <li
                key={t.id}
                className={`flex items-center gap-3 rounded-xl px-4 py-2 border text-sm ${
                  t.id === team.id
                    ? "bg-amber-500/10 border-amber-500/40"
                    : "bg-slate-900/50 border-slate-800"
                }`}
              >
                <span className="w-8 font-black">
                  {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
                </span>
                <span className="flex-1 font-semibold">{t.name}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

// ================= My-turn panel =================

function MyTurnPanel({ isHelper }: { isHelper: boolean }) {
  const [info, setInfo] = useState<{
    station: number;
    locationHint: string;
  } | null>(null);
  const [entered, setEntered] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enterGame = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/task");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load task");
      setInfo(data);
      setEntered(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e: React.FormEvent) => {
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
      setCode("");
      // realtime will refresh the screen and pass the turn
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (!entered) {
    return (
      <div className="mt-4">
        <button
          onClick={enterGame}
          disabled={busy}
          className="w-full bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition text-lg"
        >
          {busy ? "Loading…" : isHelper ? "🤝 Join as helper" : "🎮 Enter the game"}
        </button>
        {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3 bg-slate-950/60 rounded-xl p-4 border border-slate-800">
      <div>
        <div className="text-xs uppercase tracking-widest text-slate-400">
          Go to Station {info?.station}
        </div>
        <div className="text-lg font-semibold">📍 {info?.locationHint}</div>
      </div>
      <p className="text-sm text-slate-300">
        1️⃣ Find the station and <b>scan its QR code</b> — any phone works, no
        sign-in needed. It shows your task and a completion code. 2️⃣ Do the
        task with your partner. 3️⃣ Type the completion code below.
      </p>
      <form onSubmit={submitCode} className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Secret code"
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 font-mono uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-violet-400"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold px-5 rounded-xl transition"
        >
          {busy ? "…" : "Done ✓"}
        </button>
      </form>
      {error && <p className="text-red-400 text-sm">{error}</p>}
    </div>
  );
}

// ================= chrome =================

function Shell({
  children,
  header,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
}) {
  return (
    <main className="max-w-2xl mx-auto px-4 py-4">
      {header && (
        <header className="border-b border-slate-800 pb-3 mb-2">{header}</header>
      )}
      {children}
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
