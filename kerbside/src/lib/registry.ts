import { language } from './i18n';

/**
 * Israeli number plates, looked up in the Ministry of Transport's open data.
 * Free, needs no key, and holds nothing about who owns the car.
 */
export type PlateRecord = {
  plate: string;
  maker: string;
  model: string;
  trim: string | null;
  year: number;
  colour: string | null;
  fuel: string | null;
  /** YYYY-MM-DD */
  testUntil: string | null;
};

const VEHICLES = '053cea08-09bc-40ec-8f7a-156f0677aff3';

export const plateDigits = (text: string) => text.replace(/\D/g, '').slice(0, 8);
export const isFullPlate = (digits: string) => /^\d{7,8}$/.test(digits);
export function formatPlate(plate: string) {
  if (/^\d{8}$/.test(plate)) return plate.replace(/^(\d{3})(\d{2})(\d{3})$/, '$1-$2-$3');
  if (/^\d{7}$/.test(plate)) return plate.replace(/^(\d{2})(\d{3})(\d{2})$/, '$1-$2-$3');
  return plate;
}

/** Resolves to null when no car on the road has this plate. */
export async function lookupPlate(plate: string): Promise<PlateRecord | null> {
  const filters = encodeURIComponent(JSON.stringify({ mispar_rechev: Number(plate) }));
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 30_000);
  try {
    const res = await fetch(
      `https://data.gov.il/api/3/action/datastore_search?resource_id=${VEHICLES}&limit=1&include_total=false&filters=${filters}`,
      { signal: abort.signal },
    );
    if (!res.ok) throw new Error('REGISTRY_DOWN');
    const row = (await res.json())?.result?.records?.[0];
    if (!row) return null;
    const he = language === 'he';
    return {
      plate,
      maker: he ? row.tozeret_nm : translate(row.tozeret_nm, MAKERS),
      model: row.kinuy_mishari || row.degem_nm,
      trim: row.ramat_gimur || null,
      year: Number(row.shnat_yitzur),
      colour: row.tzeva_rechev && (he ? row.tzeva_rechev : translate(row.tzeva_rechev, COLOURS)),
      fuel: row.sug_delek_nm && (he ? row.sug_delek_nm : translate(row.sug_delek_nm, FUELS)),
      testUntil: row.tokef_dt || null,
    };
  } catch {
    throw new Error('REGISTRY_DOWN');
  } finally {
    clearTimeout(timer);
  }
}

/** The register is in Hebrew. Anything not listed here is shown as it is. */
const translate = (text: string, words: Record<string, string>) =>
  Object.entries(words).find(([he]) => text.includes(he))?.[1] ?? text;

const COLOURS = {
  שחור: 'Black', לבן: 'White', כסף: 'Silver', כסוף: 'Silver', אפור: 'Grey', כחול: 'Blue', תכלת: 'Light blue',
  אדום: 'Red', בורדו: 'Burgundy', ירוק: 'Green', חום: 'Brown', "בז'": 'Beige', זהב: 'Gold', צהוב: 'Yellow', כתום: 'Orange', סגול: 'Purple',
};
const FUELS = { 'חשמל/בנזין': 'Petrol and electric', 'חשמל/דיזל': 'Diesel and electric', חשמל: 'Electric', בנזין: 'Petrol', דיזל: 'Diesel', 'גפ"מ': 'LPG' };
const MAKERS = {
  'אלפא': 'Alfa Romeo', 'אאודי': 'Audi', 'אודי': 'Audi', 'אופל': 'Opel', 'איסוזו': 'Isuzu', 'ב מ וו': 'BMW', 'ב.מ.וו': 'BMW', 'במוו': 'BMW',
  'ביואיק': 'Buick', 'בי ווי די': 'BYD', "ג'יפ": 'Jeep', 'גילי': 'Geely', "צ'רי": 'Chery', 'דאציה': 'Dacia', 'דייהטסו': 'Daihatsu', 'הונדה': 'Honda',
  'וולוו': 'Volvo', 'טויוטה': 'Toyota', 'טסלה': 'Tesla', 'יגואר': 'Jaguar', 'יונדאי': 'Hyundai', 'לינקולן': 'Lincoln', 'לקסוס': 'Lexus', 'לנד רובר': 'Land Rover',
  'למבורגיני': 'Lamborghini', 'פרארי': 'Ferrari', 'מזארטי': 'Maserati', 'מזדה': 'Mazda', 'מיני': 'Mini', 'מיצובישי': 'Mitsubishi', 'מרצדס': 'Mercedes-Benz',
  'ניסאן': 'Nissan', 'סאנגיונג': 'SsangYong', 'סובארו': 'Subaru', 'סוזוקי': 'Suzuki', 'סיאט': 'Seat', 'סיטרואן': 'Citroën', 'סקודה': 'Skoda',
  'פולקסווגן': 'Volkswagen', 'פורד': 'Ford', 'פורשה': 'Porsche', "פיג'ו": 'Peugeot', 'פיאט': 'Fiat', 'קאדילאק': 'Cadillac', 'קיה': 'Kia', 'רנו': 'Renault', 'שברולט': 'Chevrolet',
};
