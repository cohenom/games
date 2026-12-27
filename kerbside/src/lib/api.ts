import { createDemoApi } from './demoApi';
import { createSupabaseApi } from './supabaseApi';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isDemo = !url || !key;
export const api = isDemo ? createDemoApi() : createSupabaseApi(url!, key!);
