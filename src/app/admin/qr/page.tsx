import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/admin-server";
import { createAdminClient } from "@/lib/supabase/admin";
import QrSheet from "@/components/QrSheet";

export const dynamic = "force-dynamic";

export default async function QrPage() {
  const user = await requireAdmin();
  if (!user) redirect("/");

  const admin = createAdminClient();
  const { data: tasks } = await admin
    .from("tasks")
    .select("number, title, location_hint, code, qr_token")
    .order("number");

  const h = await headers();
  const site =
    process.env.NEXT_PUBLIC_SITE_URL ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  return <QrSheet tasks={tasks ?? []} siteUrl={site.replace(/\/$/, "")} />;
}
