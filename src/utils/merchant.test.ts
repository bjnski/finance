import { describe, expect, it } from 'vitest';
import { containsWords, merchantKey, significantWords } from './merchant';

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
