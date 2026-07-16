import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/game";

/** Returns the admin's user object, or null if the caller isn't an admin. */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdminEmail(user.email)) return null;
  return user;
}
