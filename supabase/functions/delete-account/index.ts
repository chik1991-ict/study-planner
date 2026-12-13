const supabaseUrl = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const mfaRecencySeconds = 5 * 60;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
  });
}

function readJwtPayload(token) {
  const payload = token.split(".")[1];
  if (!payload) throw new Error("Invalid access token");
  const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const decoded = atob(padded);
  const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { message: "Method not allowed" });
  }

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Account deletion function is missing Supabase server configuration");
    return jsonResponse(503, { message: "Account deletion is not configured" });
  }

  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!accessToken) {
    return jsonResponse(401, { message: "Authentication required" });
  }

  let userResponse;
  try {
    userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    console.error("Could not verify the account deletion request");
    return jsonResponse(502, { message: "Could not verify the account" });
  }
  if (!userResponse.ok) {
    return jsonResponse(401, { message: "Authentication required" });
  }

  let user;
  let claims;
  try {
    user = await userResponse.json();
    claims = readJwtPayload(accessToken);
  } catch {
    return jsonResponse(401, { message: "Invalid authentication token" });
  }
  if (!user.id || claims.sub !== user.id) {
    return jsonResponse(401, { message: "Authentication required" });
  }

  const now = Math.floor(Date.now() / 1000);
  const hasRecentTotp = Array.isArray(claims.amr) && claims.amr.some((method) => {
    if (!method || typeof method !== "object") return false;
    const assuranceMethod = method;
    const timestamp = Number(assuranceMethod.timestamp);
    return assuranceMethod.method === "totp" &&
      Number.isFinite(timestamp) &&
      timestamp <= now + 30 &&
      now - timestamp <= mfaRecencySeconds;
  });
  if (claims.aal !== "aal2" || !hasRecentTotp) {
    return jsonResponse(403, { message: "Verify your authenticator code again before deleting the account" });
  }

  let deletionResponse;
  try {
    deletionResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`,
      {
        method: "DELETE",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );
  } catch {
    console.error("Supabase account deletion request failed");
    return jsonResponse(502, { message: "Could not delete the account. Please try again." });
  }

  if (!deletionResponse.ok) {
    console.error("Supabase account deletion failed", { status: deletionResponse.status });
    return jsonResponse(502, { message: "Could not delete the account. Please try again." });
  }

  return jsonResponse(200, { deleted: true });
});
