// deno test -A   (no network: the register and Supabase are faked)
import assert from "node:assert/strict";
import { findPlates, lookupPlate, rarityFor, valueShare } from "./_shared/register.ts";

const YEAR = new Date().getFullYear();
const CAR = { mispar_rechev: 8460054, tozeret_cd: 588, degem_cd: 83, sug_degem: "P", shnat_yitzur: YEAR - 11, tozeret_nm: "מזדה יפן", kinuy_mishari: "MAZDA 3", ramat_gimur: "SPIRIT", tzeva_rechev: "אדום", sug_delek_nm: "בנזין", tokef_dt: "2027-11-28" };
const SPEC = { tozar: "מזדה", koah_sus: 165, merkav: "סדאן" };
const COUNTS = [
  { tozar: "מזדה", kinuy_mishari: "MAZDA 3", mispar_rechavim_pailim: 9000 },
  { tozar: "מזדה", kinuy_mishari: "MAZDA 3 SPORT", mispar_rechavim_pailim: 1000 },
  { tozar: "מזדה", kinuy_mishari: "MAZDA 6", mispar_rechavim_pailim: 7 },
  { tozar: "אחר", kinuy_mishari: "MAZDA 3", mispar_rechavim_pailim: 5 },
];
type Table = Record<string, unknown>[];
let tables: { car: Table; imported: Table; price: Table; spec: Table; count: Table };
const usual = () => ({ car: [CAR], imported: [], price: [{ mehir: 142_000 }], spec: [SPEC], count: COUNTS });
let down = false, limit = false, saved: any = null;

const IDS: Record<string, keyof typeof tables> = {
  "053cea08": "car", "03adc637": "imported", "39f455bf": "price", "142afde2": "spec", "5e87a7a1": "count",
};
globalThis.fetch = async (input: any, init?: any) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.host === "data.gov.il") {
    if (down) return new Response("down", { status: 503 });
    const records = tables[IDS[url.searchParams.get("resource_id")!.slice(0, 8)]];
    return Response.json({ result: { records, total: records.length } });
  }
  if (url.pathname === "/auth/v1/user") {
    return req.headers.get("Authorization") === "Bearer good"
      ? Response.json({ id: "u1", aud: "authenticated" })
      : Response.json({ message: "bad" }, { status: 401 });
  }
  if (url.pathname.startsWith("/storage/")) return Response.json({}, { status: url.pathname.includes("missing") ? 404 : 200 });
  if (url.pathname.endsWith("/rpc/begin_scan")) {
    return limit ? Response.json({ message: "SCAN_LIMIT" }, { status: 400 }) : Response.json("scan1");
  }
  if (url.pathname.endsWith("/rpc/find_duplicate")) return Response.json(null);
  if (url.pathname.endsWith("/rpc/rarity_for")) return Response.json(rarityFor((await req.json()).on_road));
  if (url.pathname.endsWith("/scans")) { saved = await req.json(); return new Response(null, { status: 204 }); }
  throw new Error("unexpected request " + req.url);
};
Deno.env.set("SUPABASE_URL", "http://supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "k");
let handler!: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; };
await import("./identify-car/index.ts");

async function scan({ path = "u1/a.jpg", token = "good", plate = "84-600-54" as string | undefined } = {}) {
  saved = null;
  const res = await handler(new Request("http://x", {
    method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ photoPath: path, plate }),
  }));
  return { status: res.status, body: await res.json() };
}

Deno.test("an ordinary car", async () => {
  tables = usual();
  const { car, trim } = (await lookupPlate("8460054"))!;
  assert.equal(car.brand, "Mazda");
  assert.equal(car.model, "Mazda 3");
  assert.equal(car.on_road, 10_000, "trims are counted together, other models and makers are not");
  assert.deepEqual(car.categories, ["normal"]);
  assert.ok(car.value_ils > 35_000 && car.value_ils < 55_000);
  assert.equal(car.new_price_ils, 142_000);
  assert.equal(trim, "SPIRIT");
});

Deno.test("a supercar is counted by its exact name", async () => {
  tables = {
    ...usual(), car: [{ ...CAR, kinuy_mishari: "F8 SPIDER", shnat_yitzur: YEAR - 1 }], price: [{ mehir: 2_265_000 }],
    spec: [{ tozar: "פרארי", koah_sus: 720, merkav: "קבריולט" }],
    count: [{ tozar: "פרארי", kinuy_mishari: "F8 SPIDER", mispar_rechavim_pailim: 9 }, { tozar: "פרארי", kinuy_mishari: "F8 TRIBUTO", mispar_rechavim_pailim: 4 }],
  };
  const { car } = (await lookupPlate("8460054"))!;
  assert.equal(`${car.brand} ${car.model}`, "Ferrari F8 Spider");
  assert.equal(car.on_road, 9);
  assert.equal(car.categories[0], "supercar");
});

Deno.test("a privately imported classic", async () => {
  tables = {
    ...usual(), car: [], imported: [{ tozeret_cd: 770, tozeret_nm: "פרארי", degem_nm: "GTB 308 פרארי", shnat_yitzur: 1981, sug_delek_nm: "בנזין" }],
    price: [{ shnat_yitzur: 2005, mehir: 2_000_000 }],
  };
  const { car } = (await lookupPlate("9007855"))!;
  assert.equal(car.model, "GTB 308");
  assert.ok(car.categories.includes("classic") && car.categories.includes("supercar"));
  assert.equal(car.new_price_ils, null);
  assert.equal(car.on_road, 1);
});

Deno.test("finds the plate among other text in a photo", () => {
  assert.deepEqual(findPlates(["TOYOTA", "IL\n84-600-54"]), ["8460054"]);
  assert.deepEqual(findPlates(["853·19·303"]), ["85319303"]);
  assert.deepEqual(findPlates(["853 19 303"]), ["85319303"]);
  assert.deepEqual(findPlates(["1234567", "12.345.67"]), ["1234567"]);
  assert.deepEqual(findPlates(["050-123-4567", "2015", "MAZDA 3"]), []);
});

Deno.test("values fall with age, and rarity follows the numbers on the road", () => {
  for (let age = 1; age < 29; age++) assert.ok(valueShare(age, false) <= valueShare(age - 1, false));
  assert.deepEqual([10_000, 2_000, 300, 50, 5, 4].map(rarityFor), ["common", "uncommon", "rare", "epic", "legendary", "mythic"]);
});

Deno.test("a scan saves the register's facts", async () => {
  tables = usual();
  const { status, body } = await scan();
  assert.equal(status, 200);
  assert.equal(body.rarity, "common");
  assert.equal(body.plate, "8460054");
  assert.equal(saved.plate, "8460054");
  assert.equal(saved.result.model, "Mazda 3");
});

Deno.test("refuses unknown plates, foreign or missing photos, strangers and over-use", async () => {
  tables = { ...usual(), car: [] };
  assert.equal((await scan()).body.error, "PLATE_NOT_FOUND");
  assert.equal((await scan({ plate: undefined })).body.error, "PLATE_NOT_FOUND");
  assert.equal(saved, null);
  assert.equal((await scan({ path: "u2/a.jpg" })).body.error, "BAD_PHOTO");
  assert.equal((await scan({ path: "u1/missing.jpg" })).body.error, "BAD_PHOTO");
  assert.equal((await scan({ token: "bad" })).status, 401);
  down = true;
  assert.equal((await scan()).body.error, "REGISTRY_DOWN");
  down = false; limit = true;
  assert.equal((await scan()).body.error, "SCAN_LIMIT");
  limit = false;
});
