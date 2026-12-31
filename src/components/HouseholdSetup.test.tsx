import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { HouseholdSetup, HouseholdUnavailable } from './HouseholdSetup';

describe('the screen for someone not in a household yet', () => {
  const html = renderToString(<HouseholdSetup uid="link-code-123" onCreate={async () => {}} onSignOut={() => {}} />);

  it('offers to start a household', () => {
    expect(html).toContain('Start a household');
    expect(html).toContain('Start household');
  });

  it('offers to join one with their link code', () => {
    expect(html).toContain('Or join one');
    expect(html).toContain('link-code-123');
  });
});

describe('when the household lookup fails', () => {
  const html = renderToString(<HouseholdUnavailable onSignOut={() => {}} />);

  it('says so and offers no way to start a new household', () => {
    expect(html).toContain('Couldn’t open your household');
    expect(html).not.toContain('Start household');
  });
});
