import { db, redis } from './simulator.js';
import { describeDelivery, type Delivery } from './engine.js';
export interface AIProvider {
  commentary(delivery:Delivery):Promise<string>;
}
export class TemplateProvider implements AIProvider {
  async commentary(delivery:Delivery) { return describeDelivery(delivery); }
}
export class GeminiProvider implements AIProvider {
  async commentary(delivery:Delivery) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return describeDelivery(delivery);
    const factual = describeDelivery(delivery);
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
        method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
        body:JSON.stringify({contents:[{parts:[{text:'Rewrite this cricket delivery in one short sentence. Preserve every fact exactly. '+factual}]}]}),
        signal:AbortSignal.timeout(8000)
      });
      if (!response.ok) return factual;
      const data = await response.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      // Only accept known factual descriptions until a stronger verifier is available.
      const allowed = [factual];
      return text && allowed.includes(text) ? text : factual;
    } catch { return factual; }
  }
}
export async function processCommentary() {
  const provider:AIProvider = process.env.GEMINI_API_KEY ? new GeminiProvider() : new TemplateProvider();
  const balls = await db.ball.findMany({where:{commentaryReady:false},orderBy:{createdAt:'asc'},take:12});
  for (const b of balls) {
    const commentary = await provider.commentary(b);
    await db.ball.update({where:{id:b.id},data:{commentary,commentaryReady:true}});
    await redis.publish('match:'+b.matchId,JSON.stringify({type:'commentary',seq:b.seq,commentary}));
  }
}
export async function answerQuestion(id:string,question:string):Promise<string> {
  const match = await db.match.findUnique({where:{id}});
  if (!match) return 'Match data is unavailable.';
  const q = question.toLowerCase();
  const balls = await db.ball.findMany({where:{matchId:id,innings:match.currentInnings},orderBy:{seq:'asc'}});
  if (/run rate|run-rate/.test(q)) return match.legalBalls ? 'Current run rate: '+(match.totalRuns*6/match.legalBalls).toFixed(2)+'.' : 'No legal balls have been bowled yet.';
  if (/wickets? (have|has|fall|fallen|are)|how many wickets/.test(q)) return 'Wickets fallen: '+match.totalWickets+'.';
  if (/who.*bowl|current bowler/.test(q)) return balls.length ? balls.at(-1)!.bowler+' bowled the latest delivery.' : 'No bowling data is available yet.';
  if (/how many sixes/.test(q)) return 'Sixes hit: '+balls.filter(b=>b.runs===6).length+'.';
  if (/top scorer|highest scorer/.test(q)) {
    const scores = new Map<string,number>();
    for (const b of balls) scores.set(b.batter,(scores.get(b.batter) ?? 0)+b.runs);
    const top = [...scores].sort((a,b)=>b[1]-a[1])[0];
    return top ? top[0]+' leads with '+top[1]+' runs.' : 'No batting data is available yet.';
  }
  if (/last over/.test(q)) {
    const over = Math.floor(match.legalBalls/6)-1;
    if (over<0) return 'No over has been completed yet.';
    const runs = balls.filter(b=>b.over===over).reduce((n,b)=>n+b.runs+b.extras,0);
    return 'Over '+(over+1)+' produced '+runs+' runs.';
  }
  return 'The stored match data does not contain an answer to that question.';
}
