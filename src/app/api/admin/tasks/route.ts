import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-server";

// Admin-only task editor backend. Regular players can never read the
// tasks table (no RLS policy), so codes stay secret.
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("tasks")
    .select("*")
    .order("number");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tasks: data });
}

export async function PUT(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.tasks)) {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const rows = body.tasks.map(
    (t: {
      number: number;
      title: string;
      description: string;
      location_hint: string;
      code: string;
    }) => ({
      number: t.number,
      title: String(t.title ?? "").trim(),
      description: String(t.description ?? "").trim(),
      location_hint: String(t.location_hint ?? "").trim(),
      code: String(t.code ?? "").trim(),
    })
  );

  const admin = createAdminClient();
  const { error } = await admin
    .from("tasks")
    .upsert(rows, { onConflict: "number" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
