import { describe, expect, it } from 'vitest';
import { cleanName, fullName, splitName } from './personName';

describe('member names', () => {
  it('takes the last word as the surname', () => {
    expect(splitName('Ana Petrova')).toEqual({ firstName: 'Ana', lastName: 'Petrova' });
    expect(splitName('  Ana  Marija   Petrova ')).toEqual({ firstName: 'Ana Marija', lastName: 'Petrova' });
  });

  it('keeps a single word as the first name', () => {
    expect(splitName('Marko')).toEqual({ firstName: 'Marko', lastName: '' });
    expect(splitName(null)).toEqual({ firstName: '', lastName: '' });
  });

  it('joins and tidies the parts', () => {
    expect(fullName({ firstName: ' Marko ', lastName: 'Markov' })).toBe('Marko Markov');
    expect(fullName({ firstName: 'Marko', lastName: '' })).toBe('Marko');
    expect(cleanName({ firstName: ' Ana ', lastName: 'x'.repeat(100) }).lastName).toHaveLength(60);
  });
});
