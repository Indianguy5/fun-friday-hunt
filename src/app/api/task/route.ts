import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTurnContext } from "@/lib/turn-server";

// Returns the current station + location hint, only to the player whose
// turn it is (or their helper). The task itself stays hidden until the
// QR code at the station is scanned.
export async function GET() {
  const ctx = await getTurnContext();
  if (typeof ctx === "string") {
    return NextResponse.json({ error: ctx }, { status: 403 });
  }
  if (!ctx.isCurrent && !ctx.isHelper) {
    return NextResponse.json(
      { error: "It's not your turn yet" },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const { data: task } = await admin
    .from("tasks")
    .select("number, location_hint")
    .eq("number", ctx.turn.taskNumber)
    .single();
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json({
    station: task.number,
    locationHint: task.location_hint,
  });
}
