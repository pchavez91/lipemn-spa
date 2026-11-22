import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getAuthClaims } from "@/utils/supabase/auth";

export default async function InicioLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = createClient(await cookies());
  const { claims } = await getAuthClaims(supabase);

  if (!claims?.sub) {
    redirect("/login");
  }

  return children;
}
