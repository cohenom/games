import { createClient } from "@supabase/supabase-js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });

/** Full-access client. Never return its errors to the caller unfiltered. */
export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

/** Wraps a handler with CORS, sign-in checking and a catch-all. Errors are `{ error: CODE }`. */
export function serveSignedIn(
  handler: (req: Request, userId: string, db: ReturnType<typeof admin>) => Promise<Response>,
) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    try {
      const db = admin();
      const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
      const { data } = await db.auth.getUser(token);
      if (!data.user) return json({ error: "SIGNED_OUT" }, 401);
      return await handler(req, data.user.id, db);
    } catch (e) {
      console.error(e);
      return json({ error: "SERVER_ERROR" }, 500);
    }
  });
}
