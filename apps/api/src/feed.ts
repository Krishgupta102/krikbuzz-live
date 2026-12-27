import type { WebSocket } from 'ws';
import { db } from './simulator.js';
export type Event = { type:string; seq?:number; [key:string]:unknown };
export class Feed {
  private listeners = new Map<string, Set<(event:Event)=>void>>();
  connectedCount(id:string) { return this.listeners.get(id)?.size ?? 0; }
  publish(id:string,event:Event) { for (const fn of this.listeners.get(id) ?? []) fn(event); }
  async connect(ws:WebSocket,id:string,since:number) {
    let replaying = true;
    let last = since;
    const pending:Event[] = [];
    const send = (e:Event) => {
      if (e.type === 'ball' && typeof e.seq === 'number') {
        if (e.seq <= last) return;
        last = e.seq;
      }
      if (ws.readyState === 1) ws.send(JSON.stringify(e));
    };
    const catchUp = async () => {
      try {
        for (;;) {
          const prior = last;
          const balls = await db.ball.findMany({where:{matchId:id,seq:{gt:last}},orderBy:{seq:'asc'}});
          for (const b of balls) send({type:'ball',...b});
          pending.sort((a,b)=>(a.seq ?? 0)-(b.seq ?? 0));
          let gap = false;
          while (pending.length) {
            const e = pending[0];
            if (e.type==='ball' && typeof e.seq==='number' && e.seq>last+1) { gap=true; break; }
            pending.shift(); send(e);
          }
          if (!gap) break;
          if (last===prior && balls.length===0) throw Error('Sequence gap unavailable');
        }
        replaying = false;
      } catch { ws.close(1011,'Replay unavailable'); }
    };
    const listener = (e:Event) => {
      if (replaying) { pending.push(e); return; }
      if (e.type==='ball' && typeof e.seq==='number' && e.seq>last+1) {
        replaying=true; pending.push(e); void catchUp(); return;
      }
      send(e);
    };
    const group = this.listeners.get(id) ?? new Set();
    this.listeners.set(id,group);
    group.add(listener);
    ws.on('close', () => { group.delete(listener); if (!group.size) this.listeners.delete(id); });
    await catchUp();
  }
}
