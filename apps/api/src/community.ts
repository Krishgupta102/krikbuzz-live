import { db } from './simulator.js';
export async function leaderboard(matchId:string) {
  const predictions = await db.prediction.findMany({where:{matchId,points:{not:null}},include:{user:{select:{id:true,name:true}}}});
  const users = new Map<string,{id:string;name:string;points:number;correct:number;total:number}>();
  for (const p of predictions) {
    const row = users.get(p.userId) ?? {...p.user,points:0,correct:0,total:0};
    row.points += p.points ?? 0; row.correct += Number(p.correct); row.total++;
    users.set(p.userId,row);
  }
  return [...users.values()].sort((a,b)=>b.points-a.points || b.correct-a.correct || a.id.localeCompare(b.id))
    .map((r,i)=>({...r,rank:i+1,accuracy:Math.round(100*r.correct/r.total)}));
}
export async function recentChat(matchId:string) {
  const messages = await db.chatMessage.findMany({where:{matchId},include:{user:{select:{name:true}}},orderBy:{createdAt:'desc'},take:50});
  return messages.reverse();
}
