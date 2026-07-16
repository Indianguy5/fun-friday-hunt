import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-server";

// Admin-only: back to the registration phase. Players stay registered;
// teams and progress are wiped. Use ?wipe=players to also clear everyone.
export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }

  const wipePlayers =
    new URL(request.url).searchParams.get("wipe") === "players";
  const admin = createAdminClient();

  if (wipePlayers) {
    await admin.from("players").delete().gte("created_at", "1970-01-01");
  } else {
    await admin
      .from("players")
      .update({ team_id: null, position: null })
      .gte("created_at", "1970-01-01");
  }
  await admin.from("teams").delete().gte("id", 0);
  await admin
    .from("game_state")
    .update({ status: "registration", started_at: null })
    .eq("id", 1);

  return NextResponse.json({ ok: true });
}
