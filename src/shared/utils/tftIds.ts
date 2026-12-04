/**
 * Canonical helpers for Riot / CommunityDragon / MetaTFT TFT identifiers.
 * Keep variants explicit: some ids contain meaningful digits, while alias
 * matching often needs those digits ignored.
 */
export function normalizeTftId(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^da_/, '')
    .replace(/^tft(?:set)?\d*_?/, '')
    .replace(/[^a-z0-9]/g, '');
}

export function normalizeTftIdWithoutNumbers(value: unknown): string {
  return normalizeTftId(value).replace(/\d+/g, '');
}

export function normalizeTftIdWithoutTrailingNumbers(value: unknown): string {
  return normalizeTftId(value).replace(/\d+$/, '');
}
