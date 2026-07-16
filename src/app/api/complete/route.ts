import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTurnContext } from "@/lib/turn-server";
import { TASK_COUNT } from "@/lib/game";

// The current player (or helper) submits the station's secret code to
// complete the task and pass the turn to the next teammate.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!code) {
    return NextResponse.json({ error: "Enter the code" }, { status: 400 });
  }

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
    .select("number, code")
    .eq("number", ctx.turn.taskNumber)
    .single();
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (task.code.trim().toLowerCase() !== code.toLowerCase()) {
    return NextResponse.json(
      { error: "Wrong code — check the station again!" },
      { status: 400 }
    );
  }

  const newProgress = ctx.team.progress + 1;
  const finished = newProgress >= TASK_COUNT;

  // Optimistic lock on progress so a double-submit can't skip a task.
  const { data: updated, error } = await admin
    .from("teams")
    .update({
      progress: newProgress,
      finished_at: finished ? new Date().toISOString() : null,
    })
    .eq("id", ctx.team.id)
    .eq("progress", ctx.team.progress)
    .select();

  if (error || !updated?.length) {
    return NextResponse.json(
      { error: "Someone on your team just submitted — refresh!" },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, progress: newProgress, finished });
}
