/** Number-plate lookups. Add a country by adding an entry to `registries`. */

export type Registration = { country: string; plate: string; facts: Record<string, unknown> };
type Lookup = (plate: string) => Promise<Record<string, unknown> | null>;

// The Israeli register can take over ten seconds to answer the first query.
const TIMEOUT_MS = 20_000;

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return await res.json();
}

const pick = (row: Record<string, unknown> | undefined, fields: Record<string, string>) =>
  row
    ? Object.fromEntries(
      Object.entries(fields).map(([from, to]) => [to, row[from]]).filter(([, v]) => v != null),
    )
    : null;

const registries: Record<string, Lookup> = {
  // Israel, Ministry of Transport open data. Free, no key.
  IL: async (plate) => {
    if (!/^\d{7,8}$/.test(plate)) return null;
    const filters = encodeURIComponent(JSON.stringify({ mispar_rechev: Number(plate) }));
    const data = await getJson(
      `https://data.gov.il/api/3/action/datastore_search?resource_id=053cea08-09bc-40ec-8f7a-156f0677aff3&limit=1&include_total=false&filters=${filters}`,
    );
    return pick(data?.result?.records?.[0], {
      tozeret_nm: "maker",
      kinuy_mishari: "model",
      degem_nm: "model_code",
      ramat_gimur: "trim",
      shnat_yitzur: "year",
      sug_delek_nm: "fuel",
      tzeva_rechev: "colour",
    });
  },
  // Netherlands, RDW open data. Free, no key.
  NL: async (plate) => {
    const data = await getJson(
      `https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${encodeURIComponent(plate)}`,
    );
    return pick(data?.[0], {
      merk: "maker",
      handelsbenaming: "model",
      datum_eerste_toelating: "first_registered",
      catalogusprijs: "list_price_eur",
      eerste_kleur: "colour",
    });
  },
  // United Kingdom, DVLA Vehicle Enquiry Service. Needs a free key; gives make and year, not model.
  GB: async (plate) => {
    const key = Deno.env.get("DVLA_API_KEY");
    if (!key) return null;
    const data = await getJson(
      "https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles",
      {
        method: "POST",
        headers: { "x-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ registrationNumber: plate }),
      },
    );
    return pick(data, {
      make: "maker",
      yearOfManufacture: "year",
      engineCapacity: "engine_cc",
      fuelType: "fuel",
      colour: "colour",
    });
  },
};

export const cleanPlate = (text: string) => text.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Null when the country isn't supported, the plate isn't found, or the registry is down. */
export async function lookupPlate(
  plate: string,
  country: string | null,
): Promise<Registration | null> {
  const lookup = country ? registries[country.toUpperCase()] : undefined;
  if (!lookup) return null;
  try {
    const facts = await lookup(plate);
    return facts && Object.keys(facts).length ? { country: country!, plate, facts } : null;
  } catch (e) {
    console.error("plate lookup failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
