import { json, serveSignedIn } from "../_shared/http.ts";

// Deletes the caller's photos and account. The database cascades everything else.
serveSignedIn(async (_req, userId, db) => {
  const bucket = db.storage.from("car-photos");
  while (true) {
    const { data, error } = await bucket.list(userId, { limit: 1000 });
    if (error) throw error;
    if (!data.length) break;
    const removed = await bucket.remove(data.map((f) => `${userId}/${f.name}`));
    if (removed.error) throw removed.error;
    if (!removed.data.length) throw new Error("photos could not be removed");
  }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
  return json({ ok: true });
});
