import type { Prisma } from '@prisma/client';
export const buckets = ['0-5','6-10','11+'] as const;
export function bucketFor(runs:number) { return buckets[runs<=5 ? 0 : runs<=10 ? 1 : 2]; }
export function pointsFor(predicted:string,actual:string) {
  const a = buckets.findIndex(x=>x===predicted), b = buckets.findIndex(x=>x===actual);
  return a<0 || b<0 ? 0 : a===b ? 10 : Math.abs(a-b)===1 ? 3 : 0;
}
export async function scoreOver(tx:Prisma.TransactionClient,matchId:string,innings:number,over:number) {
  const deliveries = await tx.ball.findMany({where:{matchId,innings,over}});
  const runs = deliveries.reduce((n,b)=>n+b.runs+b.extras,0);
  const bucket = bucketFor(runs);
  await tx.overResult.create({data:{matchId,innings,over,runs,bucket}});
  const predictions = await tx.prediction.findMany({where:{matchId,innings,over}});
  for (const p of predictions) await tx.prediction.update({where:{id:p.id},data:{points:pointsFor(p.bucket,bucket),correct:p.bucket===bucket}});
}
export async function submitPrediction(tx:Prisma.TransactionClient, userId:string, matchId:string, innings:number, over:number, bucket:string) {
  if (!buckets.some(b=>b===bucket)) throw new Error('Invalid prediction bucket');
  const rows = await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "Match" WHERE id = ${matchId} FOR UPDATE`;
  if (!rows.length) throw new Error('Match not found');
  const match = await tx.match.findUniqueOrThrow({where:{id:matchId}});
  // The current over has begun as soon as any delivery, including a wide, is recorded.
  const begun = await tx.ball.findFirst({where:{matchId,innings,over}});
  const next = Math.floor(match.legalBalls/6);
  if (innings!==match.currentInnings || over<next || begun || over>next+1)
    throw new Error('Predictions are closed for this over');
  return tx.prediction.create({data:{userId,matchId,innings,over,bucket}});
}
