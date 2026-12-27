import { db } from './simulator.js';
export async function scorecard(id:string) {
  const match = await db.match.findUnique({where:{id}});
  if (!match) return null;
  const balls = await db.ball.findMany({where:{matchId:id,innings:match.currentInnings},orderBy:{seq:'asc'}});
  const batting = new Map<string,{name:string;runs:number;balls:number;fours:number;sixes:number;out:boolean}>();
  const bowling = new Map<string,{name:string;runs:number;legalBalls:number;wickets:number}>();
  const fallOfWickets:{wicket:number;score:number;over:number}[] = [];
  let score = 0, extras = 0;
  for (const b of balls) {
    const bat = batting.get(b.batter) ?? {name:b.batter,runs:0,balls:0,fours:0,sixes:0,out:false};
    bat.runs += b.runs; bat.balls += Number(b.isLegal);
    bat.fours += Number(b.runs===4); bat.sixes += Number(b.runs===6); bat.out ||= b.isWicket;
    batting.set(b.batter,bat);
    const bowl = bowling.get(b.bowler) ?? {name:b.bowler,runs:0,legalBalls:0,wickets:0};
    bowl.runs += b.runs+b.extras; bowl.legalBalls += Number(b.isLegal); bowl.wickets += Number(b.isWicket);
    bowling.set(b.bowler,bowl);
    score += b.runs+b.extras; extras += b.extras;
    if (b.isWicket) fallOfWickets.push({wicket:fallOfWickets.length+1,score,over:b.over});
  }
  return {innings:match.currentInnings,batting:[...batting.values()],bowling:[...bowling.values()],extras,fallOfWickets};
}
