import { demoPhotos } from './demoPhotos';
import type { Api, Car, CarFacts, Category, Friend, Group, Metric, Person, Rarity, Scan, Standing } from './types';

/**
 * In-memory stand-in used when no backend is configured, so the app can be tried
 * straight away. Nothing is recognised here: each scan returns the next sample car.
 */

const ME = 'me';

export const rarityFor = (units: number): Rarity =>
  units >= 500_000 ? 'common' : units >= 100_000 ? 'uncommon' : units >= 20_000 ? 'rare'
  : units >= 3_000 ? 'epic' : units >= 300 ? 'legendary' : 'mythic';

const sample = (
  brand: string, model: string, generation: string | null, year: number, span: [number, number],
  categories: Category[], value: number, units: number, horsepower: number, top_speed_kmh: number, fact: [string, string] | null = null,
): CarFacts => ({
  brand, model, generation, year, year_from: span[0], year_to: span[1], categories,
  value_ils: value, value_low_ils: Math.round(value * 0.88), value_high_ils: Math.round(value * 1.15),
  units_produced: units, horsepower, top_speed_kmh,
  fun_fact: fact?.[0] ?? null, fun_fact_he: fact?.[1] ?? null, confidence: 'high', source: 'photo',
});

// Sample figures are rough and only for the demo.
const S = {
  gt3: sample('Porsche', '911 GT3', '991', 2014, [2013, 2019], ['sports', 'supercar'], 950_000, 9_000, 475, 315, ['Its flat-six revs to 9,000 rpm.', 'מנוע הבוקסר שלו מגיע ל־9,000 סל״ד.']),
  golf: sample('Volkswagen', 'Golf GTI', 'Mk5', 2007, [2004, 2009], ['sports', 'normal'], 38_000, 400_000, 200, 235),
  yaris: sample('Toyota', 'Yaris', 'XP90', 2007, [2005, 2013], ['normal'], 18_000, 1_200_000, 106, 175),
  etype: sample('Jaguar', 'E-Type', 'Series 1', 1967, [1961, 1968], ['classic', 'sports'], 620_000, 38_000, 265, 241),
  f40: sample('Ferrari', 'F40', null, 1990, [1987, 1992], ['supercar', 'classic'], 11_500_000, 1_311, 471, 324, ['The last Ferrari approved by Enzo Ferrari himself.', 'הפרארי האחרונה שאנצו פרארי אישר בעצמו.']),
  veyron: sample('Bugatti', 'Veyron', null, 2008, [2005, 2015], ['hypercar'], 8_500_000, 450, 1001, 407),
  ghost: sample('Rolls-Royce', 'Ghost', 'First generation', 2011, [2009, 2020], ['luxury'], 850_000, 15_000, 563, 250),
  mustang: sample('Ford', 'Shelby GT500', 'S197', 2014, [2010, 2014], ['muscle', 'sports'], 340_000, 22_000, 662, 320),
  defender: sample('Land Rover', 'Defender', null, 2012, [1990, 2016], ['offroad', 'suv'], 260_000, 300_000, 122, 145),
  mazda3: sample('Mazda', 'Mazda 3', 'BM', 2014, [2013, 2018], ['normal'], 48_000, 1_500_000, 120, 195),
  aventador: sample('Lamborghini', 'Aventador', null, 2013, [2011, 2022], ['supercar'], 2_200_000, 11_000, 700, 350),
  civic: sample('Honda', 'Civic Si', 'Eighth generation', 2006, [2006, 2011], ['sports', 'normal'], 32_000, 120_000, 197, 215),
  tesla: sample('Tesla', 'Model S', null, 2014, [2012, 2026], ['electric', 'luxury'], 110_000, 400_000, 380, 210),
};

export function createDemoApi(): Api {
  let serial = 0;
  const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const make = (owner_id: string, facts: CarFacts, days: number, photo: string | null = null): Car => ({
    ...facts, id: `car${++serial}`, owner_id, photo_path: '', photo_url: photo ?? demoPhotos[facts.model] ?? null,
    rarity: rarityFor(facts.units_produced), created_at: daysAgo(days),
  });

  let signedIn = true;
  let name: { username: string; display_name: string } | null = { username: 'alex', display_name: 'Alex' };
  let listener: ((id: string | null) => void) | null = null;
  let cars: Car[] = [
    make(ME, S.gt3, 1), make(ME, S.golf, 3), make(ME, S.etype, 40), make(ME, S.yaris, 45),
    make(ME, S.mustang, 50), make(ME, S.tesla, 55),
    make('noa', S.veyron, 60), make('noa', S.yaris, 2), make('noa', S.civic, 9),
    make('sam', S.ghost, 5), make('sam', S.mustang, 6), make('sam', S.golf, 50),
  ];
  const others: Record<string, { username: string; display_name: string }> = {
    noa: { username: 'noa_v12', display_name: 'Noa' },
    sam: { username: 'samspots', display_name: 'Sam' },
    lee: { username: 'lee', display_name: 'Lee' },
  };
  let friends: Record<string, Friend['status']> = { noa: 'friend', sam: 'friend', lee: 'incoming' };
  let groups: (Omit<Group, 'member_count'> & { members: string[] })[] = [
    { id: 'g1', name: 'Sunday Spotters', invite_code: 'DEMO123456', owner_id: ME, members: [ME, 'noa', 'sam'] },
  ];
  const upcoming = [S.f40, S.aventador, S.gt3, S.defender, S.civic];
  let next = 0;
  let blocked: string[] = [];

  const person = (id: string): Person | null => {
    const who = id === ME ? name : others[id];
    if (!who) return null;
    const own = cars.filter((c) => c.owner_id === id);
    return { id, ...who, car_count: own.length, garage_value: own.reduce((sum, c) => sum + c.value_ils, 0) };
  };
  const twin = (f: CarFacts) =>
    cars.find((c) => c.owner_id === ME && c.brand === f.brand && c.model === f.model &&
      c.year_from <= f.year_to && f.year_from <= c.year_to);
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const setSignedIn = (value: boolean) => { signedIn = value; listener?.(value ? ME : null); };
  const plateOf = new Map<string, string>();
  const photoOf = new Map<string, string>();

  const score: Record<Exclude<Metric, 'garage_value' | 'most_cars'>, (c: Car) => number | null> = {
    top_value: (c) => c.value_ils,
    rarest: (c) => c.units_produced,
    most_powerful: (c) => c.horsepower,
    oldest: (c) => c.year,
  };

  return {
    async signIn() { setSignedIn(true); },
    async signUp() { setSignedIn(true); return true; },
    async signOut() { setSignedIn(false); },
    async sendResetCode() {},
    async resetPassword() { setSignedIn(true); },
    async deleteAccount() { cars = cars.filter((c) => c.owner_id !== ME); name = null; setSignedIn(false); },
    onUser(callback) { listener = callback; callback(signedIn ? ME : null); return () => { listener = null; }; },

    async createProfile(_id, username, display_name) { name = { username, display_name }; },
    async getPerson(id) { return blocked.includes(id) ? null : person(id); },

    async listCars(ownerId) {
      return cars.filter((c) => c.owner_id === ownerId).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getCar(id) {
      const car = cars.find((c) => c.id === id);
      return car ? { car, plate: plateOf.get(id) ?? null } : null;
    },
    async deleteCar(car) { cars = cars.filter((c) => c.id !== car.id); },
    async identify(_userId, photo, typed) {
      await wait(2600);
      // A looked-up plate is real, so show the matching sample car when there is one.
      const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = typed && Object.values(S).find((c) => plain(typed.model).includes(plain(c.model)));
      const facts = match ? { ...match, year: typed.year, source: 'registry' as const } : upcoming[next++ % upcoming.length];
      const scanId = `scan${++serial}`;
      photoOf.set(scanId, photo.uri);
      return {
        scanId, car: facts, rarity: rarityFor(facts.units_produced), plate: match ? typed.plate : null,
        duplicateOf: twin(facts)?.id ?? null, photoPath: '',
      };
    },
    async collect(scan: Scan) {
      if (twin(scan.car)) throw new Error('DUPLICATE_CAR');
      const car = make(ME, scan.car, 0, photoOf.get(scan.scanId) ?? null);
      cars.push(car);
      if (scan.plate) plateOf.set(car.id, scan.plate);
      return car.id;
    },
    async discard() {},

    async listFriends() {
      return Object.entries(friends).map(([id, status]) => {
        const p = person(id)!;
        return status === 'friend' ? { ...p, status } : { ...p, garage_value: null, car_count: null, status };
      });
    },
    async requestFriend(username) {
      const clean = username.trim().replace(/^@/, '').toLowerCase();
      if (clean === name?.username) throw new Error('THATS_YOU');
      const id = Object.keys(others).find((k) => others[k].username === clean);
      if (!id) throw new Error('USER_NOT_FOUND');
      friends = { ...friends, [id]: friends[id] === 'incoming' ? 'friend' : friends[id] ?? 'outgoing' };
    },
    async acceptFriend(id) { friends = { ...friends, [id]: 'friend' }; },
    async removeFriend(id) { const { [id]: _gone, ...rest } = friends; friends = rest; },

    async block(id) { blocked = [...blocked, id]; const { [id]: _gone, ...rest } = friends; friends = rest; },
    async unblock(id) { blocked = blocked.filter((b) => b !== id); },
    async listBlocked() { return blocked.map((id) => ({ id, ...others[id] })); },
    async report() {},

    async listGroups() { return groups.map(({ members, ...g }) => ({ ...g, member_count: members.length })); },
    async createGroup(groupName) {
      const id = `g${++serial}`;
      groups = [{ id, name: groupName.trim(), invite_code: `DEMO${100000 + serial}`, owner_id: ME, members: [ME] }, ...groups];
      return id;
    },
    async joinGroup(code) {
      const g = groups.find((x) => x.invite_code === code.trim().toUpperCase());
      if (!g) throw new Error('BAD_CODE');
      return g.id;
    },
    async addToGroup(groupId, userId) {
      groups = groups.map((g) => (g.id === groupId ? { ...g, members: [...new Set([...g.members, userId])] } : g));
    },
    async removeFromGroup(groupId, userId) {
      groups = userId === ME
        ? groups.filter((g) => g.id !== groupId)
        : groups.map((g) => (g.id === groupId ? { ...g, members: g.members.filter((m) => m !== userId) } : g));
    },
    async leaderboard(groupId, metric, since) {
      const group = groups.find((g) => g.id === groupId);
      if (!group) throw new Error('NOT_ALLOWED');
      const sign = metric === 'rarest' || metric === 'oldest' ? 1 : -1; // lowest wins, or highest wins
      const rows = group.members.map((id): Standing => {
        const { username, display_name } = person(id)!;
        const own = cars.filter((c) => c.owner_id === id && (!since || new Date(c.created_at) >= since));
        const base = { rank: null, user_id: id, username, display_name, car_id: null, car_name: null };
        if (!own.length) return { ...base, score: null };
        if (metric === 'garage_value') return { ...base, score: own.reduce((n, c) => n + c.value_ils, 0) };
        if (metric === 'most_cars') return { ...base, score: own.length };
        const value = (c: Car) => score[metric](c) ?? -sign * Infinity;
        const best = own.reduce((a, b) => (sign * (value(b) - value(a)) < 0 ? b : a));
        return { ...base, score: score[metric](best), car_id: best.id, car_name: `${best.year} ${best.brand} ${best.model}` };
      });
      const scored = rows.filter((r) => r.score !== null).sort((a, b) => sign * (a.score! - b.score!));
      return [
        ...scored.map((r) => ({ ...r, rank: 1 + scored.filter((o) => sign * (o.score! - r.score!) < 0).length })),
        ...rows.filter((r) => r.score === null),
      ];
    },
  };
}
