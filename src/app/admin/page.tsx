import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-server";
import AdminClient from "@/components/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  if (!user) redirect("/");
  return <AdminClient />;
}
