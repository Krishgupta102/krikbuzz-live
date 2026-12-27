'use client';
import { useEffect, useState } from 'react';
type Row = {id:string;name:string;points:number;correct:number;accuracy:number;rank:number};
type Message = {id:string;text:string;createdAt:string;user:{name:string}};
export function Community({api,innings}:{api:string;innings:number}) {
  const [rows,setRows] = useState<Row[]|null>(null);
  const [messages,setMessages] = useState<Message[]|null>(null);
  const [error,setError] = useState(false);
  useEffect(()=>{
    let active = true;
    const controller = new AbortController();
    const refresh = () => {
      Promise.all(['leaderboard','chat'].map(path=>fetch(api+'/api/matches/demo/'+path,{signal:controller.signal}).then(r=>{if(!r.ok) throw Error();return r.json();})))
        .then(([a,b])=>{if(active){setRows(a.leaderboard);setMessages(b.messages);setError(false);}})
        .catch(()=>{if(active)setError(true);});
    };
    refresh();
    const timer = setInterval(refresh,15000);
    return ()=>{active=false;controller.abort();clearInterval(timer);};
  },[api,innings]);
  return <>
    <section className="card panel"><div className="label">COMMUNITY</div><h2>Leaderboard</h2>
      {error ? <p role="alert">Community data unavailable.</p> : rows===null ? <p className="muted">Loading…</p> : rows.length ?
        <table><thead><tr><th>Fan</th><th>Pts</th><th>Acc.</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.rank}. {r.name}</td><td>{r.points}</td><td>{r.accuracy}%</td></tr>)}</tbody></table> :
        <p className="muted">Rankings appear when predictions are scored.</p>}
    </section>
    <section className="card panel"><div className="label">COMMUNITY</div><h2>Fan chat</h2>
      {messages===null ? <p className="muted">Loading messages…</p> : messages.length ? messages.map(m=><article className="delivery" key={m.id}><div><strong>{m.user.name}</strong><p>{m.text}</p></div></article>) : <p className="muted">No messages yet.</p>}
    </section>
  </>;
}
