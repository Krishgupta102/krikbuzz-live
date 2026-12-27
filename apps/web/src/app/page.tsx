'use client';
import { useEffect, useState } from 'react';
import { MatchDetails } from './MatchDetails';
import { InningsSummary } from './InningsSummary';
import { Community, type ChatMessage } from './Community';
import { OverResults } from './OverResults';
import { PredictionVoting } from './WorkspacePanels';
import { Activity, Radio, RadioTower, CircleDot, Wifi, RefreshCw } from 'lucide-react';
type Match = { id:string; name:string; teamA:string; teamB:string; status:string; currentInnings:number; totalRuns:number; totalWickets:number; legalBalls:number; seq:number; strikerName?:string; nonStrikerName?:string; bowlerName?:string; partnershipRuns?:number; partnershipBalls?:number; targetRuns?:number|null };
type Ball = { seq:number; innings:number; over:number; ball:number; batter:string; bowler:string; runs:number; extras:number; isWicket:boolean; commentary:string };
const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
export default function Home() {
  const [match,setMatch] = useState<Match | null>(null);
  const [balls,setBalls] = useState<Ball[]>([]);
  const [connection,setConnection] = useState('Connecting');
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [chatEvent,setChatEvent] = useState<ChatMessage|null>(null);
  useEffect(() => {
    let stopped = false, socket:WebSocket | undefined, timer:ReturnType<typeof setTimeout> | undefined, seq = 0;
    const connect = () => {
      if (stopped) return;
      const url = new URL('/ws',api); url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('matchId','demo'); url.searchParams.set('since',String(seq));
      socket = new WebSocket(url);
      socket.onopen = () => {
        setConnection('Connected');
        // Refresh once on reconnect, including balls replayed without a snapshot.
        void fetch(api+'/api/matches/demo').then(r=>r.ok ? r.json() : null).then(d=>{
          if (!stopped && d?.match) setMatch(prev=>!prev || d.match.seq>=prev.seq ? d.match : prev);
        }).catch(()=>{});
      };
      socket.onmessage = e => {
        const b = JSON.parse(e.data) as Ball & {type:string;match?:Match;message?:ChatMessage};
        if (b.type === 'chat' && b.message) { setChatEvent(b.message); return; }
        if (b.type === 'commentary') {
          setBalls(prev=>prev.map(x=>x.seq===b.seq ? {...x,commentary:b.commentary} : x));
          return;
        }
        if (b.type !== 'ball' || b.seq <= seq) return;
        seq = b.seq; setBalls(prev => [...prev,b].slice(-200));
        if (b.match) setMatch(prev=>!prev || b.match!.seq>=prev.seq ? b.match! : prev);
      };
      socket.onclose = () => { if (!stopped) { setConnection('Reconnecting'); timer = setTimeout(connect,1500); } };
      socket.onerror = () => socket?.close();
    };
    fetch(api+'/api/matches/demo').then(r => { if (!r.ok) throw Error('Match unavailable'); return r.json(); })
      .then(d => { if (!stopped) { setMatch(d.match); seq=Math.max(0,d.match.seq-200); setError(''); connect(); } })
      .catch(() => { if (!stopped) { setError('Unable to load the match centre.'); setConnection('Offline'); } });
    return () => { stopped = true; socket?.close(); if (timer) clearTimeout(timer); };
  },[attempt]);
  const overs = match ? Math.floor(match.legalBalls/6)+'.'+match.legalBalls%6 : '—';
  const rate = match && match.legalBalls ? (match.totalRuns*6/match.legalBalls).toFixed(2) : '—';
  const requiredRate = match?.targetRuns && match.legalBalls<120
    ? (Math.max(0,match.targetRuns-match.totalRuns)*6/(120-match.legalBalls)).toFixed(2) : null;
  const batting = match && match.currentInnings%2 === 0 ? match.teamB : match?.teamA;
  const bowling = match && match.currentInnings%2 === 0 ? match.teamA : match?.teamB;
  const latest = balls.at(-1);
  return <div className="shell">
    <header><div className="nav"><a className="brand" href="/"><span className="logo"><Activity size={23}/></span>Krikbuzz <b>Live</b></a>
      <nav><a className="active" href="/matches/demo">Match centre</a><a href="/leaderboard">Leaderboard</a><a href="#timeline">Commentary</a><a href="#stats">Statistics</a></nav>
      <span className="live"><i/> LIVE</span></div></header>
    <main>
      <div className="eyebrow"><RadioTower size={15}/> CRICKET MATCH CENTRE</div>
      <h1>Live match centre</h1><p className="intro">Every ball, every moment. Follow the action as it happens.</p>
      {error ? <section className="card error">{error} <button onClick={()=>setAttempt(x=>x+1)}><RefreshCw size={16}/> Retry</button></section> : !match ?
        <section className="card skeleton" aria-label="Loading match"/> :
        <section className="score card">
          <div className="scoretop"><span className="pill"><span className="dot"/> LIVE MATCH</span><span>Innings {match.currentInnings}</span></div>
          <div className="matchname">{match.name}</div>
          <div className="teams"><div><div className="label">BATTING</div><h2>{batting}</h2></div>
            <div className="bigscore">{match.totalRuns}<span>/{match.totalWickets}</span><small>{overs} overs</small></div></div>
          <div className="metrics"><div><span>Bowling</span><strong>{bowling}</strong></div><div><span>Run rate</span><strong>{rate}</strong></div>{match.targetRuns && <><div><span>Target</span><strong>{match.targetRuns}</strong></div>
            <div><span>Required rate</span><strong>{requiredRate ?? '—'}</strong></div></>}
            <div><span>Match status</span><strong>{match.status}</strong></div></div>
        </section>}
      <div className="grid">
        <section className="card panel" id="timeline"><div className="sectionhead"><div><div className="label">MATCH FEED</div><h2>Ball-by-ball</h2></div><Radio size={22}/></div>
          <div className="strip">{balls.slice(-12).map(b=><span key={b.seq} className={'ball '+(b.isWicket?'w':b.runs>=4?'boundary':'')}>{b.isWicket?'W':b.extras?'Wd':b.runs}</span>)}</div>
          <div aria-live="polite">{balls.length ? [...balls].reverse().slice(0,30).map(b=><article className="delivery" key={b.seq}><span className="over">{b.over}.{b.ball}</span><div><strong>{b.batter}</strong><p>{b.commentary}</p></div></article>) : <p className="muted">Waiting for the first delivery.</p>}</div>
        </section>
        <aside><section className="card panel" id="stats"><div className="sectionhead"><div><div className="label">AT A GLANCE</div><h2>Current play</h2></div><CircleDot size={22}/></div>
          <div className="stat"><span>Striker</span><strong>{match?.strikerName ?? latest?.batter ?? '—'}</strong></div>
          <div className="stat"><span>Non-striker</span><strong>{match?.nonStrikerName ?? '—'}</strong></div>
          <div className="stat"><span>Bowler</span><strong>{match?.bowlerName ?? latest?.bowler ?? '—'}</strong></div>
          <div className="stat"><span>Partnership</span><strong>{match?.partnershipRuns ?? 0} ({match?.partnershipBalls ?? 0} balls)</strong></div>
          <div className="stat"><span>Deliveries</span><strong>{match?.seq ?? '—'}</strong></div>
        </section><section className="card panel connection"><Wifi size={18}/><span>{connection}</span><i className={connection==='Connected'?'online':''}/></section>
        <InningsSummary api={api} innings={match?.currentInnings ?? 1}/><MatchDetails api={api} innings={match?.currentInnings ?? 1}/><OverResults api={api} innings={match?.currentInnings ?? 1} completed={Math.floor((match?.legalBalls ?? 0)/6)}/>
        <Community api={api} innings={match?.currentInnings ?? 1} over={Math.floor((match?.legalBalls ?? 0)/6)} chatEvent={chatEvent}/></aside>
      </div>
    </main>
  </div>;
}
