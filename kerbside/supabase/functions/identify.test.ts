// deno test -A   (no network: Claude, the registries and Supabase are all faked)
import assert from "node:assert/strict";

const CAR = {
  brand: "Mazda", model: "MX-5", generation: "ND", year: 2018, year_from: 2015, year_to: 2026,
  categories: ["sports"], value_ils: 21000, value_low_ils: 18000, value_high_ils: 25000,
  units_produced: 250000, horsepower: 181, top_speed_kmh: 219, fun_fact: "Fact.", fun_fact_he: "עובדה.", confidence: "high",
};
const PLATE = { text: "123-45-678", country: "IL" };

type Reply = Record<string, unknown>;
let replies: Reply[] = [];
let asked: any[] = [];
let registry: () => Response = () => Response.json({ result: { records: [] } });
let saved: any = null;
let limit = false;

globalThis.fetch = async (input: any, init?: any) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.host === "api.anthropic.com") {
    asked.push(await req.json());
    const answer = replies.shift()!;
    return Response.json({
      id: "msg", type: "message", role: "assistant", model: "m", stop_details: null,
      stop_reason: answer.refuse ? "refusal" : "end_turn", usage: { input_tokens: 1, output_tokens: 1 },
      content: answer.refuse ? [] : [{ type: "text", text: JSON.stringify(answer) }],
    });
  }
  if (url.host === "data.gov.il") return registry();
  if (url.pathname === "/auth/v1/user") {
    return req.headers.get("Authorization") === "Bearer good"
      ? Response.json({ id: "u1", aud: "authenticated" })
      : Response.json({ message: "bad" }, { status: 401 });
  }
  if (url.pathname.startsWith("/storage/")) return new Response("jpegbytes");
  if (url.pathname.endsWith("/rpc/begin_scan")) {
    return limit ? Response.json({ message: "SCAN_LIMIT" }, { status: 400 }) : Response.json("scan1");
  }
  if (url.pathname.endsWith("/rpc/find_duplicate")) return Response.json(null);
  if (url.pathname.endsWith("/rpc/rarity_for")) return Response.json("uncommon");
  if (url.pathname.endsWith("/cars")) return Response.json([{ brand: "Fiat", model: "500" }]);
  if (url.pathname.endsWith("/scans")) { saved = await req.json(); return new Response(null, { status: 204 }); }
  throw new Error("unexpected request " + req.url);
};

Deno.env.set("SUPABASE_URL", "http://supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "k");
Deno.env.set("ANTHROPIC_API_KEY", "k");
let handler!: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; };
await import("./identify-car/index.ts");

async function scan(r: Reply[], { path = "u1/a.jpg", token = "good", plate = undefined as string | undefined } = {}) {
  replies = r; asked = []; saved = null;
  const res = await handler(new Request("http://x", {
    method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ photoPath: path, plate }),
  }));
  return { status: res.status, body: await res.json() };
}
const car = (extra = {}) => ({ verdict: "car", car: CAR, plate: null, registry_matches: null, ...extra });

Deno.test("identifies from the photo alone", async () => {
  const { status, body } = await scan([car()]);
  assert.equal(status, 200);
  assert.equal(body.car.model, "MX-5");
  assert.equal(body.car.source, "photo");
  assert.equal(body.rarity, "uncommon");
  assert.equal(body.car.fun_fact_he, "עובדה.");
  assert.equal(asked.length, 1);
  assert.equal(asked[0].messages[0].content[0].source.data, btoa("jpegbytes"));
  assert.match(asked[0].messages[0].content[1].text, /Fiat 500/);
});

Deno.test("a registered plate gets a second look with the official record", async () => {
  registry = () => Response.json({ result: { records: [{ tozeret_nm: "מאזדה", shnat_yitzur: 2019 }] } });
  const { body } = await scan([car({ plate: PLATE }), car({ plate: PLATE, registry_matches: true, car: { ...CAR, year: 2019 } })]);
  assert.equal(asked.length, 2);
  assert.match(asked[1].messages[0].content[1].text, /"year":2019/);
  assert.equal(body.car.year, 2019);
  assert.equal(body.car.source, "registry");
  assert.equal(saved.plate, "12345678");
});

Deno.test("a record for a different car is not credited", async () => {
  const { body } = await scan([car({ plate: PLATE }), car({ plate: PLATE, registry_matches: false })]);
  assert.equal(body.car.source, "photo");
});

Deno.test("a typed plate counts only when its record matches the photo", async () => {
  const good = await scan([car(), car({ registry_matches: true })], { plate: "123-45-678" });
  assert.equal(good.body.plate, "12345678");
  assert.equal(good.body.car.source, "registry");
  const wrong = await scan([car(), car({ registry_matches: false })], { plate: "123-45-678" });
  assert.equal(wrong.body.plate, null);
  assert.equal(wrong.body.car.source, "photo");
});

Deno.test("falls back to the photo when the registry or second look fails", async () => {
  const second = await scan([car({ plate: PLATE }), { refuse: true }]);
  assert.equal(second.body.car.year, 2018);
  registry = () => new Response("down", { status: 503 });
  const down = await scan([car({ plate: PLATE })]);
  assert.equal(down.status, 200);
  assert.equal(asked.length, 1);
});

Deno.test("refuses non-cars, foreign photos, strangers and over-use", async () => {
  assert.equal((await scan([{ ...car(), verdict: "not_real", car: null }])).body.error, "NOT_REAL");
  assert.equal(saved, null);
  assert.equal((await scan([], { path: "u2/a.jpg" })).body.error, "BAD_PHOTO");
  assert.equal((await scan([], { token: "bad" })).status, 401);
  limit = true;
  assert.equal((await scan([])).body.error, "SCAN_LIMIT");
  limit = false;
});

Deno.test("impossible numbers are pulled into range", async () => {
  const { body } = await scan([car({ car: { ...CAR, units_produced: 0, year_from: 2030, year_to: 1990, value_low_ils: 99999, categories: [] } })]);
  assert.equal(body.car.units_produced, 1);
  assert.equal(body.car.year_from, 2018);
  assert.equal(body.car.year_to, 2018);
  assert.equal(body.car.value_low_ils, 21000);
  assert.deepEqual(body.car.categories, ["normal"]);
});
