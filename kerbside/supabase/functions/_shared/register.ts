/**
 * Everything the app knows about a car, worked out from its Israeli number plate with the
 * Ministry of Transport's open data (data.gov.il). Free, needs no key, holds nothing about owners.
 * Used by the server for real accounts and by the app itself for plate lookups and the demo.
 */

export type CarFacts = {
  brand: string;
  model: string;
  year: number;
  /** Same brand and model with overlapping spans count as the same car. */
  year_from: number;
  year_to: number;
  categories: string[];
  value_ils: number;
  value_low_ils: number;
  value_high_ils: number;
  /** Official price when new. Null when the car was imported privately. */
  new_price_ils: number | null;
  /** How many like it are on the road in Israel now. */
  on_road: number;
  horsepower: number | null;
};

export type PlateRecord = {
  plate: string;
  car: CarFacts;
  trim: string | null;
  /** In Hebrew, as registered. */
  colour: string | null;
  fuel: string | null;
  /** YYYY-MM-DD */
  testUntil: string | null;
};

type Row = Record<string, string | number | null>;

const CARS = "053cea08-09bc-40ec-8f7a-156f0677aff3";
const PRIVATE_IMPORTS = "03adc637-b6fe-402b-9937-7c3d3afc9140";
const PRICES = "39f455bf-6db0-4926-859d-017f34eacbcb";
const SPECS = "142afde2-6228-49f9-8a29-9b6c3a0cbe40";
const COUNTS = "5e87a7a1-2f6f-41c1-8aec-7216d52a6cf6";

// The register can take over ten seconds to answer the first query.
const TIMEOUT_MS = 30_000;

async function query(resource: string, options: { filters?: Row; q?: Row; fields?: string; limit?: number; count?: boolean }) {
  const params = Object.entries({
    resource_id: resource,
    limit: options.limit ?? 1,
    include_total: options.count ?? false,
    ...(options.fields && { fields: options.fields }),
    ...(options.filters && { filters: JSON.stringify(options.filters) }),
    ...(options.q && { q: JSON.stringify(options.q) }),
  }).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://data.gov.il/api/3/action/datastore_search?${params}`, { signal: abort.signal });
    if (!res.ok) throw new Error(`data.gov.il answered ${res.status}`);
    const { result } = await res.json();
    return { rows: result.records as Row[], total: Number(result.total ?? 0) };
  } catch {
    throw new Error("REGISTRY_DOWN");
  } finally {
    clearTimeout(timer);
  }
}

const text = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const HEBREW = /[\u0590-\u05FF]/;

/** Hebrew maker names, as they start or appear in the register. First match wins. */
const MAKERS: [string, string][] = [
  ["אלפא", "Alfa Romeo"], ["אסטון", "Aston Martin"], ["אאודי", "Audi"], ["אודי", "Audi"], ["בנטלי", "Bentley"],
  ["ב מ וו", "BMW"], ["ב.מ.וו", "BMW"], ["במוו", "BMW"], ["בוגאטי", "Bugatti"], ["ביואיק", "Buick"], ["בי ווי די", "BYD"],
  ["קאדילאק", "Cadillac"], ["שברולט", "Chevrolet"], ["צ'רי", "Chery"], ["קרייזלר", "Chrysler"], ["סיטרואן", "Citroën"],
  ["קופרה", "Cupra"], ["דאצ'יה", "Dacia"], ["דאציה", "Dacia"], ["דייהטסו", "Daihatsu"], ["דייהו", "Daewoo"], ["דיפאל", "Deepal"],
  ["דודג'", "Dodge"], ["דונגפנג", "Dongfeng"], ["די אס", "DS"], ["פרארי", "Ferrari"], ["אף איי דבליו", "FAW"], ["פיאט", "Fiat"],
  ["פורד", "Ford"], ["פורתינג", "Forthing"], ["ג'ילי", "Geely"], ["גילי", "Geely"], ["האמר", "Hummer"], ["הונדה", "Honda"],
  ["יונדאי", "Hyundai"], ["איון", "Aion"], ["איווייס", "Aiways"], ["איסוזו", "Isuzu"], ["ג'אקו", "Jaecoo"], ["ג'ק", "JAC"], ["ג'אק", "JAC"],
  ["יגואר", "Jaguar"], ["ג'יפ", "Jeep"], ["קיי ג'י", "KGM"], ["קיה", "Kia"], ["למבורגיני", "Lamborghini"], ["לנצ'יה", "Lancia"],
  ["לנדרובר", "Land Rover"], ["לנד רובר", "Land Rover"], ["ליפמוטור", "Leapmotor"], ["לקסוס", "Lexus"], ["לינקולן", "Lincoln"],
  ["לינק אנד קו", "Lynk & Co"], ["לוטוס", "Lotus"], ["מזארטי", "Maserati"], ["מקסוס", "Maxus"], ["מזדה", "Mazda"], ["מקלארן", "McLaren"],
  ["מרצדס", "Mercedes-Benz"], ["מ.ג'י", "MG"], ["מ.ג.", "MG"], ["מיני", "Mini"], ["מיצובישי", "Mitsubishi"], ["מורגן", "Morgan"],
  ["ניאו", "NIO"], ["ניסאן", "Nissan"], ["אומודה", "Omoda"], ["אופל", "Opel"], ["אורה", "Ora"], ["פיג'ו", "Peugeot"], ["פיאג'ו", "Piaggio"],
  ["פולסטאר", "Polestar"], ["פורשה", "Porsche"], ["פונטיאק", "Pontiac"], ["רנו", "Renault"], ["רולס", "Rolls-Royce"], ["רובר", "Rover"],
  ["סאאב", "Saab"], ["סיאט", "Seat"], ["סרס", "Seres"], ["סקודה", "Skoda"], ["סקיוול", "Skywell"], ["סמארט", "Smart"], ["סאנגיונג", "SsangYong"],
  ["סובארו", "Subaru"], ["סוזוקי", "Suzuki"], ["טסלה", "Tesla"], ["טויוטה", "Toyota"], ["וולבו", "Volvo"], ["וולוו", "Volvo"],
  ["פולקסווגן", "Volkswagen"], ["וויה", "Voyah"], ["וואי", "WEY"], ["אקספנג", "Xpeng"], ["זיקר", "Zeekr"], ["דיימלר", "Mercedes-Benz"],
];

/** Brands the register files under their parent company, told apart by the model name. */
const SUB_BRANDS: [RegExp, string, RegExp?][] = [
  [/^(MINI|COOPER|ONE)\b/, "Mini", /^MINI /], [/^INFINITI\b/, "Infiniti", /^INFINITI /], [/^LINCOLN\b/, "Lincoln", /^LINCOLN /],
  [/^DODGE\b/, "Dodge", /^DODGE /], [/^JEEP\b/, "Jeep", /^JEEP /], [/^(R\.? ?ROVER|RANGE ROVER|DISCOVERY|DEFENDER|FREELANDER)\b/, "Land Rover"],
];

function naming(maker: string, registered: string) {
  let brand = MAKERS.find(([he]) => maker.includes(he))?.[1] ?? maker;
  let model = text(registered).toUpperCase();
  for (const [pattern, name, prefix] of SUB_BRANDS) {
    if (!pattern.test(model)) continue;
    brand = name;
    if (prefix) model = model.replace(prefix, "");
    break;
  }
  // Mixed names such as "GTB 308 פרארי" repeat the maker in Hebrew.
  if (HEBREW.test(model) && /[A-Z0-9]{2}/.test(model)) model = text(model.replace(/[\u0590-\u05FF"'.,]+/g, " "));
  // "FIAT 500" is a 500, but "MAZDA 3" stays whole: "3" alone says too little.
  const short = model.startsWith(`${brand.toUpperCase()} `) ? model.slice(brand.length + 1) : model;
  if (short.length > 2) model = short;
  const pretty = model.replace(/\b(?!XDRIVE|SDRIVE|EDRIVE|TFSI|QUATTRO)[A-Z]{4,}\b/g, (word) => word[0] + word.slice(1).toLowerCase());
  return { brand, model: pretty || text(registered) || "?" };
}

const LUXURY = ["Bentley", "Rolls-Royce", "Maserati", "Aston Martin"];
const SPORTY = /\b(GTI|GTS|GT[0-9]?|RS ?\d*|AMG|STI|WRX|TYPE R|NISMO|M[2-8]|JCW|ABARTH|CUPRA|VRS|MX-?5|BRZ|GR|SUPRA|TT|Z[34])\b/;
const MUSCLE = /\b(MUSTANG|CAMARO|CHALLENGER|CHARGER|CORVETTE|FIREBIRD)\b/;
const OFFROAD = /\b(WRANGLER|DEFENDER|JIMNY|LAND ?CRUISER|PATROL|PAJERO|BRONCO|HUMMER|G ?(350|400|450|500|55|63|580)\w?)\b/;

function sections(
  { brand, model, age, hp, price, body, fuel }:
    { brand: string; model: string; age: number; hp: number; price: number; body: string; fuel: string },
) {
  const open = /קופה|קבריולט/.test(body);
  const suv = body.includes("פנאי") || body.includes("שדה");
  const found: string[] = [];
  const add = (section: string, when: boolean) => { if (when) found.push(section); };
  add("hypercar", brand === "Bugatti" || (["Ferrari", "McLaren", "Lamborghini"].includes(brand) && hp >= 900));
  add("supercar", !suv && !found.length && (["Ferrari", "Lamborghini", "McLaren"].includes(brand) ||
    (open && hp >= 450 && price >= 900_000 && !LUXURY.includes(brand))));
  add("classic", age >= 30);
  add("muscle", MUSCLE.test(model));
  add("sports", !found.includes("hypercar") && !suv && (SPORTY.test(model) || (open && hp >= 180) || (brand === "Porsche" && !/PANAMERA|TAYCAN/.test(model))));
  add("luxury", LUXURY.includes(brand) || (price >= 450_000 && !found.includes("supercar") && !found.includes("sports")));
  add("offroad", OFFROAD.test(model) || brand === "Hummer");
  add("suv", suv);
  add("truck", body.includes("תא "));
  add("electric", fuel === "חשמל");
  return found.length ? found.slice(0, 3) : ["normal"];
}

/** Supercars lose value slowly. */
const isPrized = (categories: string[]) => categories.includes("supercar") || categories.includes("hypercar");

/** Share of the new price a car this old still sells for. A rule of thumb, not an appraisal. */
export function valueShare(age: number, prized: boolean) {
  if (age <= 0) return 0.95;
  const share = prized ? 0.9 * 0.95 ** (age - 1) : 0.85 * 0.9 ** (age - 1);
  // Most cars hit a floor; past thirty they start being kept as classics.
  return Math.max(share, age >= 30 ? (prized ? 0.4 : 0.15) : 0.04);
}

const round = (n: number) => { const step = n >= 1_000_000 ? 10_000 : n >= 100_000 ? 1_000 : 100; return Math.max(step, Math.round(n / step) * step); };

const median = (numbers: number[]) => numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

/** The part of a registered name that says which car it is: COROLLA in "COROLLA SPORT", MAZDA 3 in "MAZDA 3 SPORT". */
const family = (name: string) => /^(MAZDA|FIAT|MODEL|SERIES|NEW|SMART|TESLA MODEL) \S+/.exec(name)?.[0] ?? name.split(" ")[0];

const like = (name: string) => name.replace(/[^\p{L}\p{N}]/gu, "");

async function regular(row: Row, thisYear: number): Promise<CarFacts> {
  const variant = { tozeret_cd: row.tozeret_cd, degem_cd: row.degem_cd, sug_degem: row.sug_degem, shnat_yitzur: row.shnat_yitzur };
  const registered = text(row.kinuy_mishari).toUpperCase();
  const [price, spec, counted] = await Promise.all([
    query(PRICES, { filters: variant }).then((r) => r.rows[0]),
    query(SPECS, { filters: variant }).then((r) => r.rows[0]),
    registered
      ? query(COUNTS, { q: { kinuy_mishari: family(registered) }, fields: "tozar,kinuy_mishari,mispar_rechavim_pailim", limit: 10_000 }).then((r) => r.rows)
      : query(COUNTS, { filters: variant }).then((r) => r.rows),
  ]);
  const { brand, model } = naming(text(spec?.tozar) || text(row.tozeret_nm), registered || text(row.degem_nm));
  const year = Number(row.shnat_yitzur);
  const age = thisYear - year;
  const hp = Number(spec?.koah_sus) || 0;
  const newPrice = Number(price?.mehir) || 0;
  const categories = sections({ brand, model, age, hp, price: newPrice, body: text(spec?.merkav), fuel: text(row.sug_delek_nm) });

  // Special versions are counted by their exact name. Ordinary cars are counted as a family, because
  // the register spells their trims dozens of ways and an odd spelling shouldn't make a rare car.
  const special = hp >= 300 || LUXURY.includes(brand) || categories.some((c) => ["hypercar", "supercar", "sports", "muscle"].includes(c));
  const on_road = counted
    .filter((r) => !registered || (r.tozar === spec?.tozar && (special
      ? like(text(r.kinuy_mishari).toUpperCase()) === like(registered)
      : family(text(r.kinuy_mishari).toUpperCase()) === family(registered))))
    .reduce((sum, r) => sum + Number(r.mispar_rechavim_pailim || 0), 0);

  const value = newPrice * valueShare(age, isPrized(categories));
  return {
    brand, model, year, year_from: year - 2, year_to: year + 2, categories,
    value_ils: round(value), value_low_ils: round(value * 0.85), value_high_ils: round(value * 1.15),
    new_price_ils: newPrice || null, on_road: Math.max(1, on_road), horsepower: hp || null,
  };
}

/** Privately imported cars have no price or specs, so their value comes from the brand's other cars. */
async function privatelyImported(row: Row, thisYear: number): Promise<CarFacts> {
  const [same, prices] = await Promise.all([
    query(PRIVATE_IMPORTS, { filters: { tozeret_cd: row.tozeret_cd, degem_nm: row.degem_nm }, count: true }),
    query(PRICES, { filters: { tozeret_cd: row.tozeret_cd }, fields: "shnat_yitzur,mehir", limit: 10_000 }),
  ]);
  const { brand, model } = naming(text(row.tozeret_nm), text(row.degem_nm));
  const year = Number(row.shnat_yitzur);
  const age = thisYear - year;
  const nearest = prices.rows.sort((a, b) => Math.abs(Number(a.shnat_yitzur) - year) - Math.abs(Number(b.shnat_yitzur) - year)).slice(0, 25);
  const price = nearest.length ? median(nearest.map((r) => Number(r.mehir))) : 150_000;
  const categories = sections({ brand, model, age, hp: 0, price, body: "", fuel: text(row.sug_delek_nm) });
  const value = price * valueShare(age, isPrized(categories));
  return {
    brand, model, year, year_from: year - 2, year_to: year + 2, categories,
    value_ils: round(value), value_low_ils: round(value * 0.5), value_high_ils: round(value * 1.8),
    new_price_ils: null, on_road: Math.max(1, same.total), horsepower: null,
  };
}

export const plateDigits = (input: string) => input.replace(/\D/g, "").slice(0, 8);
export const isFullPlate = (digits: string) => /^\d{7,8}$/.test(digits);

/** Null when no car on the road has this plate. Throws REGISTRY_DOWN when the register can't be reached. */
export async function lookupPlate(plate: string): Promise<PlateRecord | null> {
  if (!isFullPlate(plate)) return null;
  const filters = { mispar_rechev: Number(plate) };
  const [car, imported] = await Promise.all([query(CARS, { filters }), query(PRIVATE_IMPORTS, { filters })]);
  const row = car.rows[0] ?? imported.rows[0];
  if (!row) return null;
  const thisYear = new Date().getFullYear();
  return {
    plate,
    car: await (car.rows[0] ? regular(row, thisYear) : privatelyImported(row, thisYear)),
    trim: text(row.ramat_gimur) || null,
    colour: text(row.tzeva_rechev) || null,
    fuel: text(row.sug_delek_nm) || null,
    testUntil: text(row.tokef_dt).slice(0, 10) || null,
  };
}

/** Plate-shaped numbers in text read from a photo, best guess first. */
export function findPlates(lines: string[]): string[] {
  const found = new Map<string, number>();
  for (const line of lines.flatMap((l) => l.split("\n"))) {
    // 12-345-67 or 123-45-678. The dashes are often read as dots, colons or spaces, or missed.
    for (const m of line.matchAll(/(?<!\d)(?:(\d{3})([^\d\n]{0,3})(\d{2})([^\d\n]{0,3})(\d{3})|(\d{2})([^\d\n]{0,3})(\d{3})([^\d\n]{0,3})(\d{2}))(?!\d)/g)) {
      const digits = m[0].replace(/\D/g, "");
      const separated = /\d\D+\d+\D+\d/.test(m[0]);
      found.set(digits, Math.max(found.get(digits) ?? 0, separated ? 2 : 1));
    }
  }
  return [...found].sort((a, b) => b[1] - a[1]).map(([digits]) => digits);
}

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

/** The database applies the same steps in rarity_for(). */
export const rarityFor = (onRoad: number): Rarity =>
  onRoad >= 10_000 ? "common" : onRoad >= 2_000 ? "uncommon" : onRoad >= 300 ? "rare"
  : onRoad >= 50 ? "epic" : onRoad >= 5 ? "legendary" : "mythic";
