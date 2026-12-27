import { describe,it,expect,vi } from 'vitest';
import { EventEmitter } from 'node:events';
const { findMany } = vi.hoisted(()=>({findMany:vi.fn()}));
vi.mock('./simulator.js',()=>({db:{ball:{findMany}}}));
import { Feed } from './feed.js';
import type { WebSocket } from 'ws';
class Socket extends EventEmitter {
  readyState=1;
  sent:unknown[]=[];
  send(text:string) { this.sent.push(JSON.parse(text)); }
  close() { this.emit('close'); }
}
describe('ordered replay',()=>{
  it('buffers live events until replay completes and removes overlap',async()=>{
    let resolve!:(value:unknown[])=>void;
    findMany.mockReturnValueOnce(new Promise(r=>{resolve=r;}));
    const feed=new Feed(), socket=new Socket();
    const connected=feed.connect(socket as unknown as WebSocket,'demo',0);
    feed.publish('demo',{type:'ball',seq:3});
    feed.publish('demo',{type:'ball',seq:2});
    resolve([{seq:1},{seq:2}]);
    await connected;
    feed.publish('demo',{type:'ball',seq:4});
    expect(socket.sent).toEqual([1,2,3,4].map(seq=>({type:'ball',seq})));
    socket.close();
    feed.publish('demo',{type:'ball',seq:5});
    expect(socket.sent).toHaveLength(4);
  });
  it('recovers a missed publication from persisted deliveries',async()=>{
    findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{seq:1},{seq:2}]);
    const feed=new Feed(), socket=new Socket();
    await feed.connect(socket as unknown as WebSocket,'demo',0);
    feed.publish('demo',{type:'ball',seq:2});
    await new Promise(r=>setTimeout(r,0));
    expect(socket.sent).toEqual([1,2].map(seq=>({type:'ball',seq})));
    socket.close();
  });
  it('fans out live events to multiple clients',async()=>{
    findMany.mockResolvedValue([]);
    const feed=new Feed(), a=new Socket(), b=new Socket();
    await Promise.all([feed.connect(a as unknown as WebSocket,'demo',0),feed.connect(b as unknown as WebSocket,'demo',0)]);
    feed.publish('demo',{type:'ball',seq:1});
    expect(a.sent).toEqual(b.sent); expect(a.sent).toHaveLength(1);
    a.close(); b.close();
  });
});
