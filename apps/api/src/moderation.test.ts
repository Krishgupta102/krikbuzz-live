import { describe,it,expect } from 'vitest';
import { localModeration } from './moderation.js';
describe('local chat moderation',()=>{
  it('accepts cricket discussion',()=>expect(localModeration('What a fantastic six!').allowed).toBe(true));
  it('blocks threats and oversized messages',()=>{
    expect(localModeration('I will hurt you').allowed).toBe(false);
    expect(localModeration('x'.repeat(501)).allowed).toBe(false);
  });
});
