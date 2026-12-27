import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import { I18nManager, Platform } from 'react-native';
export { auto, ltr } from './bidi';
import { en, he, type Strings } from './strings';

export type Language = 'en' | 'he';
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'he', label: 'עברית' },
];

/**
 * Set once by loadLanguage() before the first screen renders. Switching direction needs an
 * app reload anyway, so these never change while the app is running. Read them while
 * rendering, not at the top level of a module.
 */
export let language: Language = 'en';
export let t: Strings = en;

const CHOICE = 'language';
const DIRECTION_TRIED = 'direction-tried';

/** Uses the saved choice, else the phone's language. Resolves to false if the app is about to reload. */
export async function loadLanguage(): Promise<boolean> {
  const saved = await AsyncStorage.getItem(CHOICE).catch(() => null);
  const phone = getLocales()[0]?.languageCode;
  language = saved === 'en' || saved === 'he' ? saved : phone === 'he' || phone === 'iw' ? 'he' : 'en';
  t = language === 'he' ? he : en;

  const rtl = language === 'he';
  if (Platform.OS === 'web') {
    document.documentElement.lang = language;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    return true;
  }
  if (I18nManager.isRTL === rtl) {
    await AsyncStorage.removeItem(DIRECTION_TRIED).catch(() => {});
    return true;
  }
  // The new direction only applies after a reload. Try that once, so a phone that
  // ignores the setting still opens instead of reloading forever.
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  try {
    if ((await AsyncStorage.getItem(DIRECTION_TRIED)) === language) return true;
    await AsyncStorage.setItem(DIRECTION_TRIED, language);
    await reloadAppAsync('Layout direction changed');
    return false;
  } catch {
    return true;
  }
}

export async function chooseLanguage(next: Language) {
  if (next === language) return;
  await AsyncStorage.multiRemove([DIRECTION_TRIED]);
  await AsyncStorage.setItem(CHOICE, next);
  if (Platform.OS === 'web') window.location.reload();
  else await reloadAppAsync('Language changed');
}
