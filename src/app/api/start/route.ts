import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-server";
import { teamSizes, TASK_COUNT, TEAM_NAMES, isAdminEmail } from "@/lib/game";

// Admin-only: shuffle everyone who registered, split them equally into
// 20 teams, assign positions 1..N, and give each team its own rotation
// of the 20 stations (team k starts at station k, so no two teams ever
// need the same station at the same step). Then flip the game to
// "active" - every connected phone updates instantly.
export async function POST() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }

  const admin = createAdminClient();

  const { data: game } = await admin
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .single();
  if (game?.status === "active") {
    return NextResponse.json({ error: "Game already started" }, { status: 400 });
  }

  const { data: allPlayers } = await admin.from("players").select("*");

  // Hosts never play - drop any admin rows that slipped into registration
  const hostRows = (allPlayers ?? []).filter((p) => isAdminEmail(p.email));
  if (hostRows.length) {
    await admin
      .from("players")
      .delete()
      .in("id", hostRows.map((p) => p.id));
  }
  const players = (allPlayers ?? []).filter((p) => !isAdminEmail(p.email));

  if (players.length < 2) {
    return NextResponse.json(
      { error: "Need at least 2 registered players (host doesn't count)" },
      { status: 400 }
    );
  }

  // Fisher-Yates shuffle for random, stranger-mixing teams
  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const sizes = teamSizes(shuffled.length);
  const teams = sizes.map((_, i) => ({
    id: i + 1,
    name: TEAM_NAMES[i % TEAM_NAMES.length],
    start_offset: i % TASK_COUNT, // staggered stations
    progress: 0,
    finished_at: null,
  }));

  const assignments: typeof shuffled = [];
  let cursor = 0;
  sizes.forEach((size, teamIdx) => {
    for (let pos = 1; pos <= size; pos++) {
      assignments.push({
        ...shuffled[cursor++],
        team_id: teamIdx + 1,
        position: pos,
      });
    }
  });

  const { error: teamErr } = await admin.from("teams").upsert(teams);
  if (teamErr) {
    return NextResponse.json({ error: teamErr.message }, { status: 500 });
  }

  const { error: playerErr } = await admin
    .from("players")
    .upsert(assignments, { onConflict: "id" });
  if (playerErr) {
    return NextResponse.json({ error: playerErr.message }, { status: 500 });
  }

  const { error: stateErr } = await admin
    .from("game_state")
    .update({ status: "active", started_at: new Date().toISOString() })
    .eq("id", 1);
  if (stateErr) {
    return NextResponse.json({ error: stateErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    players: shuffled.length,
    teams: teams.length,
    sizes,
  });
}
