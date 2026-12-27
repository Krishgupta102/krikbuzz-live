import { describe,it,expect } from 'vitest';
import { bucketFor,pointsFor } from './predictions.js';
describe('prediction scoring',()=>{
  it('classifies boundary values',()=>{ expect([0,5,6,10,11].map(bucketFor)).toEqual(['0-5','0-5','6-10','6-10','11+']); });
  it('scores exact, adjacent, distant and invalid choices',()=>{
    expect(pointsFor('6-10','6-10')).toBe(10);
    expect(pointsFor('0-5','6-10')).toBe(3);
    expect(pointsFor('0-5','11+')).toBe(0);
    expect(pointsFor('invalid','11+')).toBe(0);
  });
});
