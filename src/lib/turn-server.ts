import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTurnInfo } from "@/lib/game";
import type { GameState, Player, Team } from "@/lib/types";

export interface TurnContext {
  userId: string;
  email: string;
  game: GameState;
  me: Player;
  team: Team;
  roster: Player[];
  turn: ReturnType<typeof getTurnInfo>;
  isCurrent: boolean;
  isHelper: boolean;
}

/**
 * Resolves the calling user's team + whose turn it is, all server-side
 * so clients can't spoof turns. Returns a string error message on failure.
 */
export async function getTurnContext(): Promise<TurnContext | string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "Not signed in";

  const admin = createAdminClient();

  const { data: game } = await admin
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .single();
  if (!game || game.status !== "active") return "The game hasn't started yet";

  const { data: me } = await admin
    .from("players")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!me || me.team_id == null) return "You're not on a team";

  const [{ data: team }, { data: roster }] = await Promise.all([
    admin.from("teams").select("*").eq("id", me.team_id).single(),
    admin
      .from("players")
      .select("*")
      .eq("team_id", me.team_id)
      .order("position"),
  ]);
  if (!team || !roster?.length) return "Team not found";

  const turn = getTurnInfo(team.progress, team.start_offset, roster.length);
  if (turn.finished) return "Your team already finished — congrats!";

  const current = turn.currentIdx != null ? roster[turn.currentIdx] : null;
  const helper = turn.helperIdx != null ? roster[turn.helperIdx] : null;

  return {
    userId: user.id,
    email: user.email ?? "",
    game,
    me,
    team,
    roster,
    turn,
    isCurrent: current?.id === user.id,
    isHelper: helper?.id === user.id,
  };
}
