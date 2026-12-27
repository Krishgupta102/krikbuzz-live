import { db, redis, playerNames } from './simulator.js';
import { describeDelivery, type Delivery } from './engine.js';
// The provider selects from lines derived only from the delivery. This keeps
// names, runs, boundaries and wickets out of free-form model output.
function commentaryOptions(d:Delivery):string[] {
  const base = describeDelivery(d);
  if (d.isWicket) return [base,'A wicket falls on this delivery.','The delivery ends in a wicket.'];
  if (d.extraType) return [base,'An extra is recorded for the batting side.'];
  if (d.runs===4) return [base,'The batting side adds four runs.','Four runs added from the ball.'];
  if (d.runs===6) return [base,'The batting side adds six runs.','Six runs added from the ball.'];
  if (!d.runs) return [base,'No runs from the ball.','A dot ball for the batting side.'];
  return [base,'The batting side adds '+d.runs+(d.runs===1?' run.':' runs.')];
}
export interface AIProvider {
  commentary(delivery:Delivery):Promise<string>;
}
export class TemplateProvider implements AIProvider {
  async commentary(delivery:Delivery) { return describeDelivery(delivery); }
}
export class GeminiProvider implements AIProvider {
  async commentary(delivery:Delivery) {
    const options = commentaryOptions(delivery);
    const key = process.env.GEMINI_API_KEY;
    if (!key) return options[0];
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
        method:'POST',
        headers:{'Content-Type':'application/json','x-goog-api-key':key},
        body:JSON.stringify({
          contents:[{parts:[{text:'Choose the most engaging accurate cricket commentary line from these options. Return JSON {"index":number}. Options: '+JSON.stringify(options)}]}],
          generationConfig:{responseMimeType:'application/json'}
        }),
        signal:AbortSignal.timeout(8000)
      });
      if (!response.ok) return options[0];
      const data = await response.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
      const result = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}') as {index?:unknown};
      return typeof result.index==='number' && Number.isInteger(result.index) && result.index>=0 && result.index<options.length
        ? options[result.index] : options[0];
    } catch { return options[0]; }
  }
}
export async function processCommentary() {
  const provider:AIProvider = process.env.GEMINI_API_KEY ? new GeminiProvider() : new TemplateProvider();
  const balls = await db.ball.findMany({where:{commentaryReady:false},orderBy:{createdAt:'asc'},take:12});
  let cursor = 0;
  const worker = async () => {
    while (cursor<balls.length) {
      const b = balls[cursor++];
      const commentary = await provider.commentary(b);
      const updated = await db.ball.updateMany({where:{id:b.id,commentaryReady:false},data:{commentary,commentaryReady:true}});
      if (updated.count) await redis.publish('match:'+b.matchId,JSON.stringify({type:'commentary',seq:b.seq,commentary}));
    }
  };
  await Promise.all(Array.from({length:Math.min(4,balls.length)},worker));
}
export async function answerQuestion(id:string,question:string):Promise<string> {
  const match = await db.match.findUnique({where:{id}});
  if (!match) return 'Match data is unavailable.';
  const q = question.toLowerCase();
  const balls = await db.ball.findMany({where:{matchId:id,innings:match.currentInnings,seq:{lte:match.seq}},orderBy:{seq:'asc'}});
  if (/required run rate|required rate|asking rate/.test(q)) {
    if (!match.targetRuns || match.legalBalls>=120) return 'There is no active chase target.';
    return 'Required run rate: '+(Math.max(0,match.targetRuns-match.totalRuns)*6/(120-match.legalBalls)).toFixed(2)+'.';
  }
  if (/run rate|run-rate/.test(q)) return match.legalBalls ? 'Current run rate: '+(match.totalRuns*6/match.legalBalls).toFixed(2)+'.' : 'No legal balls have been bowled yet.';
  if (/wickets? (have|has|fall|fallen|are)|how many wickets/.test(q)) return 'Wickets fallen: '+match.totalWickets+'.';
  if (/who.*bowl|current bowler/.test(q)) return balls.length ? balls.at(-1)!.bowler+' bowled the latest delivery.' : 'No bowling data is available yet.';
  if (/boundaries|fours and sixes/.test(q) && /batsman|batter|striker|current/.test(q)) {
    const batter = playerNames(match.currentInnings)[match.striker];
    const count = balls.filter(b=>b.batter===batter && (b.runs===4 || b.runs===6)).length;
    return batter+' has hit '+count+' boundaries in this innings.';
  }
  if (/how many fours/.test(q)) return 'Fours hit: '+balls.filter(b=>b.runs===4).length+'.';
  if (/how many sixes/.test(q)) return 'Sixes hit: '+balls.filter(b=>b.runs===6).length+'.';
  if (/top scorer|highest scorer/.test(q)) {
    const scores = new Map<string,number>();
    for (const b of balls) scores.set(b.batter,(scores.get(b.batter) ?? 0)+b.runs);
    const ranked = [...scores].sort((a,b)=>b[1]-a[1]);
    if (!ranked.length) return 'No batting data is available yet.';
    const leaders = ranked.filter(([,runs])=>runs===ranked[0][1]).map(([name])=>name);
    return leaders.length===1 ? leaders[0]+' leads with '+ranked[0][1]+' runs.'
      : leaders.join(' and ')+' are tied on '+ranked[0][1]+' runs.';

  }
  if (/last over/.test(q)) {
    const over = Math.floor(match.legalBalls/6)-1;
    if (over<0) return 'No over has been completed yet.';
    const runs = balls.filter(b=>b.over===over).reduce((n,b)=>n+b.runs+b.extras,0);
    return 'Over '+(over+1)+' produced '+runs+' runs.';
  }
  return 'The stored match data does not contain an answer to that question.';
}
