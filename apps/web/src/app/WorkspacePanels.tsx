'use client';
import { useState } from 'react';
import type { ChatMessage } from './Community';

export type Bucket = '0-5'|'6-10'|'11+';
export type PredictionRow = {
  id:string;innings:number;over:number;bucket:string;points:number|null;correct:boolean|null
};
export type ProfileData = {
  user:{name:string;email:string;role:string;createdAt:string};
  history:PredictionRow[];points:number;scored:number;correct:number;accuracy:number
};
export type DashboardData = {
  match:{name:string;status:string;currentInnings:number};
  deliveries:number;connectedFans:number;messages:ChatMessage[];
  moderation:{id:string;reason:string;createdAt:string}[]
};
export type SimulationAction = 'start'|'pause'|'resume';

export function PredictionVoting({innings,over,locked,prediction,onVote}:{
  innings:number;over:number;locked:boolean;prediction?:PredictionRow|null;
  onVote?:(input:{innings:number;over:number;bucket:Bucket})=>Promise<PredictionRow>
}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [saved,setSaved] = useState<PredictionRow|null>(null);
  const current = prediction ?? (saved?.innings===innings && saved.over===over ? saved : null);
  async function vote(bucket:Bucket) {
    if (!onVote) return;
    setBusy(true); setError('');
    try { setSaved(await onVote({innings,over,bucket})); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save prediction.'); }
    finally { setBusy(false); }
  }
  return <section className="card panel" aria-label="Over prediction">
    <div className="label">INNINGS {innings}</div><h2>Predict over {over+1}</h2>
    <p className="muted">Choose the total runs. An exact pick earns 10 points and an adjacent pick earns 3.</p>
    <div className="vote-options">{(['0-5','6-10','11+'] as const).map(bucket=>
      <button key={bucket} disabled={!onVote || locked || !!current || busy} onClick={()=>void vote(bucket)}>{bucket}</button>
    )}</div>
    {current ? <p role="status">Your pick is {current.bucket}{current.points!==null ? ' · '+current.points+' points' : ' · Saved'}.</p> :
      <p className="muted">{locked?'Predictions are locked for this over.':!onVote?'Sign in to submit a prediction.':'Voting is open.'}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function ChatComposer({onSend}:{onSend?:(text:string)=>Promise<void>}) {
  const [text,setText] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function send(e:React.FormEvent) {
    e.preventDefault();
    if (!onSend || !text.trim()) return;
    setBusy(true); setError('');
    try { await onSend(text.trim()); setText(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Message could not be sent.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={send}>
    <label htmlFor="chat-text">Message</label>
    <input id="chat-text" value={text} maxLength={500} onChange={e=>setText(e.target.value)} disabled={!onSend} required/>
    <button disabled={!onSend || busy || !text.trim()}>{busy?'Sending…':'Send message'}</button>
    {!onSend && <p className="muted">Sign in to join the chat.</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function ProfilePanel({profile}:{profile:ProfileData}) {
  return <section className="card panel"><div className="label">PROFILE</div><h2>{profile.user.name}</h2>
    <p className="muted">{profile.user.email} · {profile.user.role}</p>
    <div className="stat"><span>Points</span><strong>{profile.points}</strong></div>
    <div className="stat"><span>Accuracy</span><strong>{profile.accuracy}%</strong></div>
    <div className="stat"><span>Scored predictions</span><strong>{profile.scored}</strong></div>
    <h3>Prediction history</h3>
    {profile.history.length ? <div className="tablewrap"><table><thead><tr><th>Innings</th><th>Over</th><th>Pick</th><th>Points</th></tr></thead>
      <tbody>{profile.history.map(p=><tr key={p.id}><td>{p.innings}</td><td>{p.over+1}</td><td>{p.bucket}</td><td>{p.points ?? 'Pending'}</td></tr>)}</tbody>
    </table></div> : <p className="muted">No predictions yet.</p>}
  </section>;
}

export function AdminPanel({data,onControl}:{data:DashboardData;onControl:(action:SimulationAction)=>Promise<void>}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function control(action:SimulationAction) {
    setBusy(true); setError('');
    try { await onControl(action); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update simulation.'); }
    finally { setBusy(false); }
  }
  return <section className="card panel"><div className="label">ADMIN</div><h2>Simulator dashboard</h2>
    <p>{data.match.name} · {data.match.status}</p>
    <div className="vote-options">{(['start','pause','resume'] as const).map(a=><button key={a} disabled={busy} onClick={()=>void control(a)}>{a}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    <div className="stat"><span>Deliveries</span><strong>{data.deliveries}</strong></div>
    <div className="stat"><span>Connected fans on this instance</span><strong>{data.connectedFans}</strong></div>
    <h3>Recent chat</h3>{data.messages.length ? data.messages.slice(-10).map(m=><p key={m.id}>{m.user.name}: {m.text}</p>) : <p className="muted">No messages.</p>}
    <h3>Moderation activity</h3>{data.moderation.length ? data.moderation.map(m=><p key={m.id}>{m.reason}</p>) : <p className="muted">No blocked messages.</p>}
  </section>;
}
