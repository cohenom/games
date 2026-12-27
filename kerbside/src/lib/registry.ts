import { language } from './i18n';
import { findPlates } from '../../supabase/functions/_shared/register';

export { isFullPlate, lookupPlate, plateDigits, type PlateRecord } from '../../supabase/functions/_shared/register';

export function formatPlate(plate: string) {
  if (/^\d{8}$/.test(plate)) return plate.replace(/^(\d{3})(\d{2})(\d{3})$/, '$1-$2-$3');
  if (/^\d{7}$/.test(plate)) return plate.replace(/^(\d{2})(\d{3})(\d{2})$/, '$1-$2-$3');
  return plate;
}

/**
 * Plates readable in a photo, using the phone's own text recognition: free, and nothing is sent anywhere.
 * Empty in the browser and in Expo Go, which don't have it, so people type the plate there.
 */
export async function readPlates(uri: string): Promise<string[]> {
  try {
    const reader = require('expo-text-extractor') as typeof import('expo-text-extractor');
    if (!reader.isSupported) return [];
    return findPlates(await reader.extractTextFromImage(uri)).slice(0, 3);
  } catch (e) {
    console.warn('plate reading unavailable', e);
    return [];
  }
}

/** Colours and fuels come from the register in Hebrew. Anything not listed is shown as it is. */
export const localName = (hebrew: string) =>
  language === 'he' ? hebrew : WORDS.find(([he]) => hebrew.includes(he))?.[1] ?? hebrew;

const WORDS = [
  ['חשמל/בנזין', 'Petrol and electric'], ['חשמל/דיזל', 'Diesel and electric'], ['חשמל', 'Electric'], ['בנזין', 'Petrol'],
  ['דיזל', 'Diesel'], ['גפ', 'LPG'], ['שחור', 'Black'], ['לבן', 'White'], ['כסף', 'Silver'], ['כסוף', 'Silver'], ['אפור', 'Grey'],
  ['תכלת', 'Light blue'], ['כחול', 'Blue'], ['אדום', 'Red'], ['בורדו', 'Burgundy'], ['ירוק', 'Green'], ['חום', 'Brown'],
  ["בז'", 'Beige'], ['זהב', 'Gold'], ['צהוב', 'Yellow'], ['כתום', 'Orange'], ['סגול', 'Purple'], ['אחר', 'Other colour'],
];
