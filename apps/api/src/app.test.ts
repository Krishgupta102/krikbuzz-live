import { describe,it,expect } from 'vitest';
import request from 'supertest';
import { app } from './app.js';
describe('public API',()=>{
  it('reports health',async()=>{
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200); expect(r.body).toEqual({status:'ok'});
  });
  it('rejects an invalid replay cursor',async()=>{
    const r = await request(app).get('/api/matches/demo/balls?since=-1');
    expect(r.status).toBe(400);
  });
  it('rejects an empty match question',async()=>{
    const r = await request(app).post('/api/matches/demo/ask').send({question:''});
    expect(r.status).toBe(400);
  });
});
