import { demoPhotos } from './demoPhotos';
import { lookupPlate, rarityFor } from '../../supabase/functions/_shared/register';
import type { Api, Car, CarFacts, Category, Friend, Group, Metric, Person, Scan, Standing } from './types';

/**
 * In-memory stand-in used when no backend is configured, so the app can be tried
 * straight away. Plate lookups are real; the garages, friends and groups are made up.
 */

const ME = 'me';

const sample = (
  brand: string, model: string, year: number, categories: Category[],
  value: number, newPrice: number | null, on_road: number, horsepower: number,
): CarFacts => ({
  brand, model, year, year_from: year - 2, year_to: year + 2, categories,
  value_ils: value, value_low_ils: Math.round(value * 0.85), value_high_ils: Math.round(value * 1.15),
  new_price_ils: newPrice, on_road, horsepower,
});

// Sample figures are rough and only for the demo.
const S = {
  gt3: sample('Porsche', '911 GT3', 2014, ['supercar', 'sports'], 690_000, 1_400_000, 37, 475),
  golf: sample('Volkswagen', 'Golf GTI', 2007, ['sports'], 23_000, 195_000, 390, 200),
  yaris: sample('Toyota', 'Yaris', 2007, ['normal'], 12_000, 98_000, 94_000, 106),
  etype: sample('Jaguar', 'E-Type', 1967, ['classic', 'sports'], 420_000, null, 2, 265),
  veyron: sample('Bugatti', 'Veyron', 2008, ['hypercar'], 5_200_000, null, 1, 1001),
  ghost: sample('Rolls-Royce', 'Ghost', 2011, ['luxury'], 900_000, 3_900_000, 4, 563),
  mustang: sample('Ford', 'Shelby GT500', 2014, ['muscle', 'sports'], 290_000, null, 3, 662),
  civic: sample('Honda', 'Civic', 2006, ['normal'], 11_000, 121_000, 43_000, 140),
  tesla: sample('Tesla', 'Model S', 2014, ['electric', 'luxury'], 110_000, 480_000, 264, 380),
};

export function createDemoApi(): Api {
  let serial = 0;
  const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const make = (owner_id: string, facts: CarFacts, days: number, photo: string | null = null): Car => ({
    ...facts, id: `car${++serial}`, owner_id, photo_path: '', photo_url: photo ?? demoPhotos[facts.model] ?? null,
    rarity: rarityFor(facts.on_road), created_at: daysAgo(days),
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
    rarest: (c) => c.on_road,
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
    async identify(_userId, photo, plate) {
      const [record] = await Promise.all([lookupPlate(plate), wait(1500)]);
      if (!record) throw new Error('PLATE_NOT_FOUND');
      const car = record.car as CarFacts;
      const scanId = `scan${++serial}`;
      photoOf.set(scanId, photo.uri);
      return { scanId, car, rarity: rarityFor(car.on_road), plate, duplicateOf: twin(car)?.id ?? null, photoPath: '' };
    },
    async collect(scan: Scan) {
      if (twin(scan.car)) throw new Error('DUPLICATE_CAR');
      const car = make(ME, scan.car, 0, photoOf.get(scan.scanId) ?? null);
      cars.push(car);
      plateOf.set(car.id, scan.plate);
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
