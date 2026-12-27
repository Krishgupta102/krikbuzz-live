'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
type Card = {batting:{name:string;runs:number;balls:number;fours:number;sixes:number;out:boolean}[];bowling:{name:string;runs:number;legalBalls:number;wickets:number}[];extras:number;fallOfWickets:{wicket:number;score:number;over:number}[]};
export function MatchDetails({api,innings}:{api:string;innings:number}) {
  const {data:card,isError:cardError,refetch} = useQuery<Card>({
    queryKey:['scorecard',api,innings],
    refetchInterval:15000,
    queryFn:async()=>{ const r=await fetch(api+'/api/matches/demo/scorecard'); if(!r.ok) throw Error('Scorecard unavailable'); return r.json(); }
  });
  const [question,setQuestion] = useState('');
  const [answer,setAnswer] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function ask(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setAnswer('');
    try {
      const r = await fetch(api+'/api/matches/demo/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})});
      if (!r.ok) throw Error();
      const d = await r.json(); setAnswer(d.answer);
    } catch { setError('Could not retrieve an answer. Please try again.'); }
    finally { setBusy(false); }
  }
  return <>
    <section className="card panel"><div className="label">MATCH DATA</div><h2>Ask the Match</h2>
      <p className="muted">Get answers from the current innings.</p>
      <form onSubmit={ask}><label htmlFor="question">Your question</label><input id="question" value={question} onChange={e=>setQuestion(e.target.value)} required maxLength={300} placeholder="Who is the top scorer?"/>
        <button disabled={busy}>{busy?'Checking…':'Ask match'}</button></form>
      {answer && <p role="status">{answer}</p>}{error && <p role="alert">{error}</p>}
    </section>
    <section className="card panel"><div className="label">INNINGS</div><h2>Scorecard</h2>
      {cardError ? <p role="alert">Scorecard unavailable. <button onClick={()=>void refetch()}>Retry</button></p> : !card ? <p className="muted">Loading scorecard…</p> : <>
        <div className="tablewrap"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
          <tbody>{card.batting.map(b=><tr key={b.name}><td>{b.name}{b.out?'':' *'}</td><td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td></tr>)}</tbody></table></div>
        <h3>Bowling</h3><div className="tablewrap"><table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead>
          <tbody>{card.bowling.map(b=><tr key={b.name}><td>{b.name}</td><td>{Math.floor(b.legalBalls/6)}.{b.legalBalls%6}</td><td>{b.runs}</td><td>{b.wickets}</td></tr>)}</tbody></table></div>
        <p className="muted">Extras: {card.extras}</p><h3>Fall of wickets</h3>
        <p className="muted">{card.fallOfWickets.map(w=>w.wicket+'–'+w.score).join(', ') || 'No wickets yet'}</p>
      </>}
    </section>
  </>;
}
