import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/game";
import HomeClient from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <HomeClient isAdmin={isAdminEmail(user?.email)} />;
}
