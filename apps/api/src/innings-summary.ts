import { db, redis } from './simulator.js';

type Delivery = {batter:string;runs:number;extras:number;isLegal:boolean;isWicket:boolean;over:number};

// Every candidate is calculated from the completed innings. The model can
// select highlights, but cannot supply names, scores, or other facts.
function candidates(balls:Delivery[]):string[] {
  const runs = balls.reduce((n,b)=>n+b.runs+b.extras,0);
  const wickets = balls.filter(b=>b.isWicket).length;
  const legal = balls.filter(b=>b.isLegal).length;
  const batting = new Map<string,number>();
  const overs = new Map<number,number>();
  for (const b of balls) {
    batting.set(b.batter,(batting.get(b.batter) ?? 0)+b.runs);
    overs.set(b.over,(overs.get(b.over) ?? 0)+b.runs+b.extras);
  }
  const top = [...batting].sort((a,b)=>b[1]-a[1])[0];
  const bestOver = [...overs].sort((a,b)=>b[1]-a[1])[0];
  const fours = balls.filter(b=>b.runs===4).length;
  const sixes = balls.filter(b=>b.runs===6).length;
  const facts = [
    'The innings finished on '+runs+'/'+wickets+' after '+Math.floor(legal/6)+'.'+legal%6+' overs.',
    top ? top[0]+' scored '+top[1]+' runs, the most in the innings.' : '',
    bestOver ? 'Over '+(bestOver[0]+1)+' produced '+bestOver[1]+' runs, the highest over total.' : '',
    'The batting side hit '+fours+' fours and '+sixes+' sixes.',
    legal ? 'The innings run rate was '+(runs*6/legal).toFixed(2)+'.' : ''
  ];
  return facts.filter(Boolean);
}

async function chooseHighlights(facts:string[]):Promise<{highlights:string[];source:string}> {
  const fallback = {highlights:facts.slice(0,3),source:'template'};
  const key = process.env.GEMINI_API_KEY;
  if (!key || facts.length<3) return fallback;
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({
        contents:[{parts:[{text:'Choose three distinct highlight indices from the following cricket facts. Include index 0 for the innings result. Return JSON {"indices":[0,number,number]}. Facts: '+JSON.stringify(facts)}]}],
        generationConfig:{responseMimeType:'application/json'}
      }),
      signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return fallback;
    const data = await response.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
    const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}') as {indices?:unknown};
    const indices = parsed.indices;
    if (!Array.isArray(indices) || indices.length!==3 || indices[0]!==0 ||
        new Set(indices).size!==3 || !indices.every(i=>Number.isInteger(i) && i>=0 && i<facts.length)) return fallback;
    return {highlights:indices.map(i=>facts[i]),source:'gemini'};
  } catch { return fallback; }
}

export async function processInningsSummaries() {
  const jobs = await db.inningsSummary.findMany({where:{ready:false},orderBy:{createdAt:'asc'},take:5});
  for (const job of jobs) {
    const balls = await db.ball.findMany({where:{matchId:job.matchId,innings:job.innings},orderBy:{seq:'asc'}});
    if (!balls.length) continue;
    const result = await chooseHighlights(candidates(balls));
    const updated = await db.inningsSummary.updateMany({
      where:{id:job.id,ready:false},data:{...result,ready:true}
    });
    if (updated.count) await redis.publish('match:'+job.matchId,JSON.stringify({
      type:'innings-summary',innings:job.innings,...result
    }));
  }
}
