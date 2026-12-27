'use client';
import { useQuery } from '@tanstack/react-query';

type Summary = {highlights:string[];source:string};

export function InningsSummary({api,innings}:{api:string;innings:number}) {
  const completed = innings-1;
  const {data,isError,isPending,refetch} = useQuery<{summary:Summary|null}>({
    queryKey:['innings-summary',api,completed],
    enabled:completed>0,
    queryFn:async()=>{
      const response = await fetch(api+'/api/matches/demo/innings/'+completed+'/summary');
      if (!response.ok) throw Error('Summary unavailable');
      return response.json();
    },
    refetchInterval:query=>query.state.data?.summary ? false : 5000
  });
  if (completed<1) return null;
  return <section className="card panel" aria-label="Completed innings summary">
    <div className="label">INNINGS {completed}</div><h2>Innings highlights</h2>
    {isError ? <p role="alert">Summary unavailable. <button onClick={()=>void refetch()}>Retry</button></p> :
      isPending || !data?.summary ? <p className="muted" role="status">Preparing highlights…</p> :
      <><ol className="summary-list">{data.summary.highlights.map((line,i)=><li key={i}>{line}</li>)}</ol>
        <p className="muted">{data.summary.source==='gemini'?'AI selected highlights':'Match data highlights'}</p></>}
  </section>;
}
