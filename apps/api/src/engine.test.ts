import { describe, it, expect } from 'vitest';
import { generateDelivery, describeDelivery } from './engine.js';
describe('delivery generation', () => {
  it('distinguishes wides from legal balls', () => {
    expect(generateDelivery(() => 0)).toMatchObject({ extras: 1, isLegal: false });
    expect(generateDelivery(() => .5)).toMatchObject({ runs: 1, isLegal: true });
  });
  it('describes wickets and boundaries from actual data', () => {
    expect(describeDelivery(generateDelivery(() => .07))).toContain('Wicket');
    expect(describeDelivery(generateDelivery(() => .99))).toContain('Six');
  });
});
