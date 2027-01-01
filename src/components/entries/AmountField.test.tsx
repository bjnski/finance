import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ForeignAmountField } from './AmountField';

describe('ForeignAmountField', () => {
  it('shows the amount and rate in the currency it was paid in', () => {
    const html = renderToString(
      <ForeignAmountField original={{ amount: 12.5, currency: 'EUR', rate: 61.5 }} sign="−" onSave={() => {}} onInvalid={() => {}} />,
    );
    expect(html).toContain('value="12,5"');
    expect(html).toContain('value="61,5"');
    expect(html).toContain('€');
    expect(html).toContain('769'); // 12.5 × 61.5, rounded
  });
});
