import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getAuthClaims } from "@/utils/supabase/auth";

export async function getAuthenticatedSupabase() {
  const supabase = createClient(await cookies());
  const { claims } = await getAuthClaims(supabase);

  if (!claims?.sub) {
    redirect("/login");
  }

  return supabase;
}
