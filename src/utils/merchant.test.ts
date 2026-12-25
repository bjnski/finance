import { describe, expect, it } from 'vitest';
import { containsWords, merchantKey, shopName, significantWords } from './merchant';

describe('merchantKey', () => {
  it('lowercases and strips punctuation', () => {
    expect(merchantKey('Tinex DOOEL, Skopje')).toBe('tinex dooel skopje');
  });
  it('transliterates Macedonian Cyrillic', () => {
    expect(merchantKey('ТИНЕКС ДООЕЛ Скопје')).toBe('tineks dooel skopje');
    expect(merchantKey('Ѓорѓи Ќосе')).toBe('gjorgji kjose');
  });
  it('returns empty for texts with no letters or digits', () => {
    expect(merchantKey(' --- ')).toBe('');
  });
});

describe('containsWords', () => {
  it('matches whole words in order', () => {
    expect(containsWords('vero market centar', 'vero')).toBe(true);
    expect(containsWords('vero market centar', 'market centar')).toBe(true);
  });
  it('does not match parts of words', () => {
    expect(containsWords('veronika', 'vero')).toBe(false);
  });
  it('never matches an empty needle', () => {
    expect(containsWords('anything', '')).toBe(false);
  });
});

describe('significantWords', () => {
  it('drops noise, short words and numbers', () => {
    expect(significantWords('POS Tinex DOOEL Skopje 1234 na')).toEqual(['tinex']);
  });
});

describe('shopName', () => {
  it('keeps the words that name the shop', () => {
    expect(shopName('POS 1234 ZEGIN APTEKA 23 SKOPJE MK')).toBe('Zegin Apteka');
    expect(shopName('RAMSTOR-SKOPJE MK')).toBe('Ramstor');
    expect(shopName('ТИНЕКС ДООЕЛ Скопје')).toBe('Tineks');
  });

  it('gives up on names that would catch any café or pharmacy', () => {
    expect(shopName('KAFE 22 SKOPJE')).toBeUndefined();
    expect(shopName('APTEKA')).toBeUndefined();
    expect(shopName('POS 4411 MK')).toBeUndefined();
  });
});
