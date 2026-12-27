import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import type { Api, Car, Friend, Group, Person, Scan, Standing } from './types';

const BUCKET = 'car-photos';

export function createSupabaseApi(url: string, key: string): Api {
  const db = createClient(url, key, {
    auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: Platform.OS === 'web' },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (s) =>
      s === 'active' ? db.auth.startAutoRefresh() : db.auth.stopAutoRefresh(),
    );
  }
  const photos = db.storage.from(BUCKET);

  async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await db.rpc(name, args);
    if (error) throw error;
    return data as T;
  }

  async function call<T>(name: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await db.functions.invoke(name, { body });
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error ?? 'SERVER_ERROR');
    }
    if (error) throw error;
    return data as T;
  }

  async function withPhotos(rows: Car[]): Promise<Car[]> {
    if (!rows.length) return [];
    const { data } = await photos.createSignedUrls(rows.map((r) => r.photo_path), 24 * 3600);
    const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
    return rows.map((r) => ({ ...r, photo_url: urls.get(r.photo_path) ?? null }));
  }

  return {
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signUp(email, password) {
      const { data, error } = await db.auth.signUp({ email, password });
      if (error) throw error;
      return data.session !== null;
    },
    async signOut() {
      const { error } = await db.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    async sendResetCode(email) {
      const { error } = await db.auth.resetPasswordForEmail(email);
      if (error) throw error;
    },
    async resetPassword(email, code, password) {
      const checked = await db.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (checked.error) throw checked.error;
      const { error } = await db.auth.updateUser({ password });
      if (error) throw error;
    },
    async deleteAccount() {
      await call('delete-account', {});
      await db.auth.signOut({ scope: 'local' });
    },
    onUser(callback) {
      const { data } = db.auth.onAuthStateChange((_event, session) => callback(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },

    async createProfile(id, username, displayName) {
      const { error } = await db.from('profiles').insert({ id, username, display_name: displayName });
      if (error) throw error;
    },
    getPerson: async (id) => (await rpc<Person[]>('get_person', { p_user: id }))[0] ?? null,

    async listCars(ownerId) {
      const { data, error } = await db
        .from('cars').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false });
      if (error) throw error;
      return withPhotos(data as Car[]);
    },
    async getCar(id) {
      const [car, plate] = await Promise.all([
        db.from('cars').select('*').eq('id', id).maybeSingle(),
        db.from('car_plates').select('plate').eq('car_id', id).maybeSingle(),
      ]);
      if (car.error) throw car.error;
      if (!car.data) return null;
      return { car: (await withPhotos([car.data as Car]))[0], plate: plate.data?.plate ?? null };
    },
    async deleteCar(car) {
      const { error } = await db.from('cars').delete().eq('id', car.id);
      if (error) throw error;
      await photos.remove([car.photo_path]);
    },
    async identify(userId, photo, typed) {
      const bytes = Uint8Array.from(atob(photo.base64), (c) => c.charCodeAt(0));
      const photoPath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
      const { error } = await photos.upload(photoPath, bytes.buffer, { contentType: 'image/jpeg' });
      if (error) throw error;
      try {
        return { ...(await call<Omit<Scan, 'photoPath'>>('identify-car', { photoPath, plate: typed?.plate })), photoPath };
      } catch (e) {
        photos.remove([photoPath]).catch(() => {});
        throw e;
      }
    },
    collect: (scan) => rpc('collect_scan', { p_scan: scan.scanId }),
    async discard(scan) {
      await photos.remove([scan.photoPath]);
    },

    listFriends: () => rpc<Friend[]>('list_friends'),
    requestFriend: (username) => rpc('request_friend', { p_username: username }),
    acceptFriend: (id) => rpc('accept_friend', { p_user: id }),
    removeFriend: (id) => rpc('remove_friend', { p_user: id }),

    block: (id) => rpc('block_user', { p_user: id }),
    unblock: (id) => rpc('unblock_user', { p_user: id }),
    listBlocked: () => rpc('list_blocked'),
    report: (id) => rpc('report_user', { p_user: id }),

    listGroups: () => rpc<Group[]>('list_groups'),
    createGroup: (name) => rpc('create_group', { p_name: name }),
    joinGroup: (code) => rpc('join_group', { p_code: code }),
    addToGroup: (groupId, userId) => rpc('add_group_member', { p_group: groupId, p_user: userId }),
    removeFromGroup: (groupId, userId) => rpc('remove_group_member', { p_group: groupId, p_user: userId }),
    leaderboard: (groupId, metric, since) =>
      rpc<Standing[]>('group_leaderboard', { p_group: groupId, p_metric: metric, p_since: since?.toISOString() ?? null }),
  };
}
