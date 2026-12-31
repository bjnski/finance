import { describe, expect, it } from 'vitest';
import { scrollPages } from './useScrollPages';

describe('a sideways row’s scroll cues', () => {
  it('shows nothing when everything fits', () => {
    expect(scrollPages(0, 360, 360)).toEqual({ before: false, after: false, pages: 1, page: 0 });
    expect(scrollPages(0, 360, 362)).toMatchObject({ pages: 1, after: false });
  });

  it('says there is more to the right at the start, both ways in the middle, and to the left at the end', () => {
    expect(scrollPages(0, 360, 900)).toEqual({ before: false, after: true, pages: 3, page: 0 });
    expect(scrollPages(360, 360, 900)).toEqual({ before: true, after: true, pages: 3, page: 1 });
    expect(scrollPages(540, 360, 900)).toEqual({ before: true, after: false, pages: 3, page: 2 }); // the end, though not a whole screen on
  });

  it('doesn’t count a sliver of overflow as another page', () => {
    expect(scrollPages(0, 360, 370).pages).toBe(1);
    expect(scrollPages(0, 360, 740).pages).toBe(2);
  });
});
