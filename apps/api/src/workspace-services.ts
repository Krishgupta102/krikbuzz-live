import { db } from './simulator.js';
import { recentChat } from './community.js';
import { submitPrediction } from './predictions.js';

export async function recordPrediction(userId:string,matchId:string,innings:number,over:number,bucket:string) {
  return db.$transaction(tx=>submitPrediction(tx,userId,matchId,innings,over,bucket));
}

export async function profileDetails(userId:string) {
  const user = await db.user.findUnique({
    where:{id:userId},select:{id:true,name:true,email:true,role:true,createdAt:true}
  });
  if (!user) return null;
  const [history,scored] = await Promise.all([
    db.prediction.findMany({where:{userId},orderBy:{createdAt:'desc'},take:50}),
    db.prediction.aggregate({where:{userId,points:{not:null}},_sum:{points:true},_count:{_all:true}})
  ]);
  const correct = await db.prediction.count({where:{userId,correct:true}});
  return {
    user,history,points:scored._sum.points ?? 0,scored:scored._count._all,correct,
    accuracy:scored._count._all ? Math.round(correct*100/scored._count._all) : 0
  };
}

export type SimulationAction = 'start'|'pause'|'resume';
export async function controlSimulation(matchId:string,action:SimulationAction) {
  if (!['start','pause','resume'].includes(action)) throw Error('Unknown simulation action');
  const match = await db.match.findUnique({where:{id:matchId}});
  if (!match || matchId!=='demo') return null;
  return db.match.update({where:{id:matchId},data:{status:action==='pause'?'paused':'live'}});
}

export async function dashboardDetails(matchId:string,connectedFans:number) {
  const [match,deliveries,messages,moderation] = await Promise.all([
    db.match.findUnique({where:{id:matchId}}),
    db.ball.count({where:{matchId}}),
    recentChat(matchId),
    db.moderationEvent.findMany({where:{matchId},orderBy:{createdAt:'desc'},take:20})
  ]);
  return match ? {match,deliveries,connectedFans,messages,moderation} : null;
}
