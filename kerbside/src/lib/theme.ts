import type { Rarity } from './types';

export const color = {
  road: '#101216',
  panel: '#1B1E25',
  raised: '#292D36',
  line: '#353A45',
  text: '#F4F2EC',
  muted: '#A3A8B4',
  plate: '#FFC800', // rear number-plate yellow
  ink: '#16181D',
  bad: '#FF7A6B',
};
/** The layout loads a Latin or Hebrew typeface under these names. Number plates always use the Latin one, which has no ₪. */
export const font = { bold: 'DisplayBold', semi: 'DisplaySemi', plate: 'Plate', hebrew: 'Hebrew' };

export const rarityColor: Record<Rarity, string> = {
  common: '#A3A8B4', uncommon: '#6FCF7C', rare: '#5AB0FF', epic: '#C58BFF', legendary: '#FF9F43', mythic: '#FF5C7A',
};
