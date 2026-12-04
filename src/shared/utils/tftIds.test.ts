import { describe, expect, it } from 'vitest';
import {
  normalizeTftId,
  normalizeTftIdWithoutNumbers,
  normalizeTftIdWithoutTrailingNumbers,
} from './tftIds';

describe('TFT identifier normalization', () => {
  it('removes Riot prefixes and normalizes case and accents', () => {
    expect(normalizeTftId('DA_TFT13_Ékko')).toBe('ekko');
  });

  it('preserves meaningful digits in canonical identifiers', () => {
    expect(normalizeTftId('TFT_Unit_2')).toBe('unit2');
  });

  it('can ignore all digits when matching aliases', () => {
    expect(normalizeTftIdWithoutNumbers('TFT13_Akali2')).toBe('akali');
  });

  it('can ignore only a trailing variant suffix', () => {
    expect(normalizeTftIdWithoutTrailingNumbers('TFT_Akali2')).toBe('akali');
    expect(normalizeTftIdWithoutTrailingNumbers('TFT_Unit_2')).toBe('unit2');
  });
});
