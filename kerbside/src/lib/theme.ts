import type { Category, Rarity } from './types';

export const color = {
  road: '#16181D',
  panel: '#20232A',
  raised: '#2B2F38',
  line: '#353A45',
  text: '#F4F2EC',
  muted: '#A3A8B4',
  plate: '#FFC800', // rear number-plate yellow
  ink: '#16181D',
  bad: '#FF7A6B',
};
export const font = { bold: 'BarlowCondensed_700Bold', semi: 'BarlowCondensed_600SemiBold' };

export const rarityColor: Record<Rarity, string> = {
  common: '#A3A8B4', uncommon: '#6FCF7C', rare: '#5AB0FF', epic: '#C58BFF', legendary: '#FF9F43', mythic: '#FF5C7A',
};
export const rarityLabel: Record<Rarity, string> = {
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic',
};
export const categoryLabel: Record<Category, string> = {
  hypercar: 'Hypercars', supercar: 'Supercars', sports: 'Sports', muscle: 'Muscle', luxury: 'Luxury',
  classic: 'Classic', suv: 'SUVs', offroad: 'Off-road', truck: 'Trucks', electric: 'Electric', normal: 'Normal',
};
