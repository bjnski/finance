import { describe, expect, it } from 'vitest';
import { afterScroll } from './useHideOnScroll';

describe('the tab bar stepping aside while scrolling', () => {
  it('hides going down, comes back going up, and always shows near the top', () => {
    expect(afterScroll(0, 600)).toEqual({ hidden: true, from: 600 });
    expect(afterScroll(600, 450)).toEqual({ hidden: false, from: 450 });
    expect(afterScroll(600, 20)).toEqual({ hidden: false, from: 20 });
  });

  it('ignores a jitter of a few pixels, counting on from where the last real move ended', () => {
    expect(afterScroll(600, 596)).toEqual({ hidden: null, from: 600 });
    expect(afterScroll(600, 605)).toEqual({ hidden: null, from: 600 });
    expect(afterScroll(600, 612)).toEqual({ hidden: true, from: 612 });
  });
});
