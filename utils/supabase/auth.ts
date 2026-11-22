import {
  isAuthApiError,
  isAuthSessionMissingError,
  type SupabaseClient,
} from "@supabase/supabase-js";

const invalidSessionCodes = new Set([
  "bad_jwt",
  "refresh_token_not_found",
  "session_expired",
  "session_not_found",
]);

function isInvalidSessionError(error: unknown) {
  if (isAuthApiError(error) || isAuthSessionMissingError(error)) {
    return true;
  }

  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    invalidSessionCodes.has(error.code)
  );
}

export async function getAuthClaims(supabase: SupabaseClient) {
  try {
    const { data, error } = await supabase.auth.getClaims();

    if (error) {
      if (isInvalidSessionError(error)) {
        return { claims: null, invalidSession: true };
      }
      throw error;
    }

    return {
      claims: data?.claims ?? null,
      invalidSession: false,
    };
  } catch (error) {
    if (isInvalidSessionError(error)) {
      return { claims: null, invalidSession: true };
    }
    throw error;
  }
}
