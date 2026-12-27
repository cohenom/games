import { Buffer } from "node:buffer";
import { json, serveSignedIn } from "../_shared/http.ts";
import { identify, tidy } from "../_shared/identify.ts";
import { cleanPlate, lookupPlate } from "../_shared/plates.ts";

const DAILY_LIMIT = Number(Deno.env.get("DAILY_SCAN_LIMIT") ?? 30);

// POST { photoPath } -> { scanId, car, rarity, plate, duplicateOf } or { error: CODE }
serveSignedIn(async (req, userId, db) => {
  const { photoPath } = await req.json().catch(() => ({}));
  if (typeof photoPath !== "string" || !photoPath.startsWith(`${userId}/`)) {
    return json({ error: "BAD_PHOTO" }, 400);
  }
  const { data: photo } = await db.storage.from("car-photos").download(photoPath);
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

  const base64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
  const owned = await db.from("cars").select("brand, model").eq("owner_id", userId)
    .order("created_at", { ascending: false }).limit(500);
  const names = [...new Set((owned.data ?? []).map((c) => `${c.brand} ${c.model}`))];

  let answer = await identify(base64, names);
  const plate = answer.plate && cleanPlate(answer.plate.text);
  const country = answer.plate?.country ?? null;
  let source: "photo" | "registry" = "photo";
  if (answer.verdict === "car" && plate) {
    const registration = await lookupPlate(plate, country);
    if (registration) {
      // Look again with the official record in hand. If that fails, the first answer still stands.
      const second = await identify(base64, names, registration).catch((e) => {
        console.error(e);
        return null;
      });
      if (second?.verdict === "car" && second.car) {
        answer = second;
        if (second.registry_matches) source = "registry";
      }
    }
  }
  if (answer.verdict !== "car" || !answer.car) {
    const code = { no_car: "NO_CAR", not_real: "NOT_REAL", unclear: "UNCLEAR", car: "UNCLEAR" };
    return json({ error: code[answer.verdict] }, 422);
  }

  const car = { ...tidy(answer.car), source };
  const saved = await db.from("scans")
    .update({ result: car, plate: plate || null, plate_country: country })
    .eq("id", begun.data);
  if (saved.error) throw saved.error;

  const [duplicate, rarity] = await Promise.all([
    db.rpc("find_duplicate", { p_owner: userId, p_car: car, p_plate: plate || null }),
    db.rpc("rarity_for", { units: car.units_produced }),
  ]);
  if (duplicate.error) throw duplicate.error;
  if (rarity.error) throw rarity.error;
  return json({
    scanId: begun.data,
    car,
    rarity: rarity.data,
    plate: plate || null,
    duplicateOf: duplicate.data,
  });
});
