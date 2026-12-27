import { json, serveSignedIn } from "../_shared/http.ts";
import { lookupPlate, plateDigits } from "../_shared/register.ts";

const DAILY_LIMIT = Number(Deno.env.get("DAILY_SCAN_LIMIT") ?? 30);

// `plate` was read from the photo on the phone, or typed. Everything saved comes from the register.
// POST { photoPath, plate } -> { scanId, car, rarity, plate, duplicateOf } or { error: CODE }
serveSignedIn(async (req, userId, db) => {
  const { photoPath, plate: sent } = await req.json().catch(() => ({}));
  if (typeof photoPath !== "string" || !photoPath.startsWith(`${userId}/`)) {
    return json({ error: "BAD_PHOTO" }, 400);
  }
  const { data: photo } = await db.storage.from("car-photos").exists(photoPath);
  if (!photo) return json({ error: "BAD_PHOTO" }, 400);

  const begun = await db.rpc("begin_scan", {
    p_owner: userId,
    p_path: photoPath,
    p_daily_limit: DAILY_LIMIT,
  });
  if (begun.error) {
    if (begun.error.message.includes("SCAN_LIMIT")) return json({ error: "SCAN_LIMIT" }, 429);
    throw begun.error;
  }

  const plate = plateDigits(String(sent ?? ""));
  let record;
  try {
    record = await lookupPlate(plate);
  } catch (e) {
    console.error(e);
    return json({ error: "REGISTRY_DOWN" }, 503);
  }
  if (!record) return json({ error: "PLATE_NOT_FOUND" }, 422);

  const { car } = record;
  const saved = await db.from("scans")
    .update({ result: car, plate, plate_country: "IL" })
    .eq("id", begun.data);
  if (saved.error) throw saved.error;

  const [duplicate, rarity] = await Promise.all([
    db.rpc("find_duplicate", { p_owner: userId, p_car: car, p_plate: plate }),
    db.rpc("rarity_for", { on_road: car.on_road }),
  ]);
  if (duplicate.error) throw duplicate.error;
  if (rarity.error) throw rarity.error;
  return json({ scanId: begun.data, car, rarity: rarity.data, plate, duplicateOf: duplicate.data });
});
