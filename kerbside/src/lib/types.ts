import type { PlateRecord } from './registry';

export const CATEGORIES = [
  'hypercar', 'supercar', 'sports', 'muscle', 'luxury', 'classic',
  'suv', 'offroad', 'truck', 'electric', 'normal',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;
export type Rarity = (typeof RARITIES)[number];

export type CarFacts = {
  brand: string;
  model: string;
  generation: string | null;
  year: number;
  year_from: number;
  year_to: number;
  categories: Category[];
  value_ils: number;
  value_low_ils: number;
  value_high_ils: number;
  units_produced: number;
  horsepower: number | null;
  top_speed_kmh: number | null;
  fun_fact: string | null;
  fun_fact_he: string | null;
  confidence: 'low' | 'medium' | 'high';
  source: 'photo' | 'registry';
};

export type Car = CarFacts & {
  id: string;
  owner_id: string;
  photo_path: string;
  photo_url: string | null;
  rarity: Rarity;
  created_at: string;
};

export type Scan = {
  scanId: string;
  car: CarFacts;
  rarity: Rarity;
  plate: string | null;
  /** The car already in your garage that this one would duplicate. */
  duplicateOf: string | null;
  photoPath: string;
};

export type Person = {
  id: string;
  username: string;
  display_name: string;
  garage_value: number;
  car_count: number;
};
export type Friend = Omit<Person, 'garage_value' | 'car_count'> & {
  garage_value: number | null;
  car_count: number | null;
  status: 'friend' | 'incoming' | 'outgoing';
};

export type Group = {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string | null;
  member_count: number;
};

export type Metric = 'garage_value' | 'top_value' | 'rarest' | 'most_cars' | 'most_powerful' | 'oldest';
export type Standing = {
  rank: number | null;
  user_id: string;
  username: string;
  display_name: string;
  score: number | null;
  car_id: string | null;
  car_name: string | null;
};

export type Api = {
  signIn(email: string, password: string): Promise<void>;
  /** Resolves to false when the address must be confirmed by email first. */
  signUp(email: string, password: string): Promise<boolean>;
  signOut(): Promise<void>;
  sendResetCode(email: string): Promise<void>;
  /** Also signs in. */
  resetPassword(email: string, code: string, password: string): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Calls back with the signed-in user's id now and on every change. */
  onUser(callback: (id: string | null) => void): () => void;

  createProfile(id: string, username: string, displayName: string): Promise<void>;
  getPerson(id: string): Promise<Person | null>;

  listCars(ownerId: string): Promise<Car[]>;
  getCar(id: string): Promise<{ car: Car; plate: string | null } | null>;
  deleteCar(car: Car): Promise<void>;
  /** `typed` is the record of a plate the person looked up first. `base64` is a resized JPEG; `uri` is the same picture for display. */
  identify(userId: string, photo: { uri: string; base64: string }, typed: PlateRecord | null): Promise<Scan>;
  collect(scan: Scan): Promise<string>;
  discard(scan: Scan): Promise<void>;

  listFriends(): Promise<Friend[]>;
  requestFriend(username: string): Promise<void>;
  acceptFriend(id: string): Promise<void>;
  removeFriend(id: string): Promise<void>;

  block(id: string): Promise<void>;
  unblock(id: string): Promise<void>;
  listBlocked(): Promise<Pick<Person, 'id' | 'username' | 'display_name'>[]>;
  report(id: string): Promise<void>;

  listGroups(): Promise<Group[]>;
  createGroup(name: string): Promise<string>;
  joinGroup(code: string): Promise<string>;
  addToGroup(groupId: string, userId: string): Promise<void>;
  removeFromGroup(groupId: string, userId: string): Promise<void>;
  leaderboard(groupId: string, metric: Metric, since: Date | null): Promise<Standing[]>;
};
