'use client';
import { useQuery } from '@tanstack/react-query';
type Over = {over:number;runs:number;bucket:string};

export function OverResults({api,innings,completed}:{api:string;innings:number;completed:number}) {
  const {data,isPending,isError,refetch} = useQuery<Over[]>({
    queryKey:['over-results',api,innings,completed],
    queryFn:async()=>{
      const r=await fetch(api+'/api/matches/demo/overs?innings='+innings);
      if (!r.ok) throw Error('Over results unavailable');
      return (await r.json()).overs;
    }
  });
  return <section className="card panel" aria-label="Completed overs">
    <div className="label">OVER RESULTS</div><h2>Over tracker</h2>
    <p className="muted">Recent scoring buckets for the current innings.</p>
    {isError ? <p role="alert">Over results unavailable. <button onClick={()=>void refetch()}>Retry</button></p> :
      isPending ? <p role="status">Loading overs…</p> :
      !data?.length ? <p className="muted">Results appear after the first over.</p> :
      <table><thead><tr><th>Over</th><th>Runs</th><th>Bucket</th></tr></thead>
        <tbody>{data.map(o=><tr key={o.over}><td>{o.over+1}</td><td>{o.runs}</td><td>{o.bucket}</td></tr>)}</tbody></table>}
  </section>;
}
