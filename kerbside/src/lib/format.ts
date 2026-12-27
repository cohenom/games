const trim = (n: number) => (n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));

export function money(n: number) {
  if (n >= 999_500_000) return `$${trim(n / 1e9)}B`;
  if (n >= 999_500) return `$${trim(n / 1e6)}M`;
  if (n >= 10_000) return `$${Math.round(n / 1000)}K`;
  return `$${count(n)}`;
}
export const count = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');
export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;
