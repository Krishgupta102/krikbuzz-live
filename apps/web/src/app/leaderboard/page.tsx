'use client';
import { useQuery } from '@tanstack/react-query';
import { Activity, Trophy } from 'lucide-react';
type Row = {id:string;name:string;points:number;correct:number;accuracy:number;rank:number};
const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
export default function Leaderboard() {
  const {data,isPending,isError,refetch} = useQuery<Row[]>({
    queryKey:['leaderboard'],refetchInterval:5000,
    queryFn:async()=>{const r=await fetch(api+'/api/matches/demo/leaderboard');if(!r.ok)throw Error();return (await r.json()).leaderboard;}
  });
  return <><header><div className="nav"><a className="brand" href="/"><span className="logo"><Activity size={23}/></span>Krikbuzz <b>Live</b></a><nav><a href="/matches/demo">Match centre</a><a className="active" href="/leaderboard">Leaderboard</a></nav></div></header>
    <main><div className="eyebrow"><Trophy size={15}/> COMMUNITY</div><h1>Leaderboard</h1><p className="intro">Prediction standings for the live demo match.</p>
      <section className="card panel">{isPending ? <p>Loading standings…</p> : isError ? <p role="alert">Standings unavailable. <button onClick={()=>void refetch()}>Retry</button></p> :
        !data.length ? <p className="muted">Rankings appear when predictions are scored.</p> :
        <div className="tablewrap"><table><thead><tr><th>Fan</th><th>Rank</th><th>Points</th><th>Correct</th><th>Accuracy</th></tr></thead><tbody>{data.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.rank}</td><td>{r.points}</td><td>{r.correct}</td><td>{r.accuracy}%</td></tr>)}</tbody></table></div>}</section>
    </main></>;
}
