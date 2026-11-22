import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export async function getAuthenticatedSupabase() {
  const supabase = createClient(await cookies());
  const { data, error } = await supabase.auth.getClaims();

  if (error) {
    throw error;
  }

  if (!data?.claims?.sub) {
    redirect("/login");
  }

  return supabase;
}
