import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getAuthClaims } from "./auth";
import { getSupabaseConfig } from "./config";

const protectedPaths = [
  "/inicio",
  "/mantenciones",
  "/gastos",
  "/sueldo",
  "/herramientas",
  "/caja",
];

function isProtectedPath(pathname: string) {
  return protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function clearSupabaseCookies(
  response: NextResponse,
  cookieNames: string[],
) {
  cookieNames.forEach((name) => {
    response.cookies.set(name, "", { maxAge: 0, path: "/" });
  });
}

export async function updateSession(request: NextRequest) {
  const { supabaseUrl, supabaseKey } = getSupabaseConfig();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const { claims, invalidSession } = await getAuthClaims(supabase);
  const user = claims?.sub ? claims : null;
  const invalidCookieNames = invalidSession
    ? request.cookies
        .getAll()
        .map(({ name }) => name)
        .filter((name) => name.startsWith("sb-"))
    : [];

  if (invalidSession) {
    invalidCookieNames.forEach((name) => request.cookies.delete(name));
    supabaseResponse = NextResponse.next({ request });
    clearSupabaseCookies(supabaseResponse, invalidCookieNames);
  }

  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const loginResponse = NextResponse.redirect(
      new URL("/login", request.url),
    );
    clearSupabaseCookies(loginResponse, invalidCookieNames);
    return loginResponse;
  }

  return supabaseResponse;
}
