import { PrismaClient } from '@prisma/client';
import { createClient } from 'redis';
import { generateDelivery, describeDelivery } from './engine.js';
import { scoreOver } from './predictions.js';
export const db = new PrismaClient();
export const redis = createClient({ url: process.env.REDIS_URL ?? 'redis://localhost:6379' });
redis.on('error', e => console.error('Redis:', e.message));
const teams = [
  ['Arjun Rao','Dev Shah','Kabir Singh','Rohit Mehta','Vivek Patel','Neel Kumar','Aman Joshi','Ravi Das','Ishaan Roy','Manav Sen','Aditya Gill'],
  ['Yash Verma','Rahul Nair','Vihaan Reddy','Rohan Bose','Sahil Jain','Avi Menon','Nikhil Rao','Karan Paul','Dhruv Das','Om Shah','Jay Roy']
];
export function playerNames(innings: number) { return teams[(innings - 1) % 2]; }
export async function tick() {
  // PostgreSQL transaction locks serialize simulation across API instances.
  const ball = await db.$transaction(async tx => {
    const locked = await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "Match" WHERE id = 'demo' FOR UPDATE SKIP LOCKED`;
    if (!locked.length) return null;
    const m = await tx.match.findUniqueOrThrow({where:{id:'demo'}});
    if (m.status !== 'live') return null;
    const previous = await tx.ball.findFirst({where:{matchId:m.id},orderBy:{seq:'desc'}});
    if (previous && Date.now()-previous.createdAt.getTime()<2500) return null;
    const names = playerNames(m.currentInnings);
    const d = generateDelivery();
    const b = await tx.ball.create({data:{
      matchId:m.id, seq:m.seq+1, innings:m.currentInnings,
      over:Math.floor(m.legalBalls/6), ball:m.legalBalls%6+1,
      batter:names[m.striker], bowler:playerNames(m.currentInnings+1)[7+Math.floor(m.legalBalls/6)%4],
      ...d, commentary:describeDelivery(d)
    }});
    const legal = m.legalBalls + Number(d.isLegal);
    const wk = m.totalWickets + Number(d.isWicket);
    const end = legal >= 120 || wk >= 10;
    if ((d.isLegal && legal % 6 === 0) || (end && legal % 6 !== 0)) {
      await scoreOver(tx,m.id,m.currentInnings,Math.floor(m.legalBalls/6));
    }
    if (end) {
      // The summary job is committed alongside the final delivery.
      await tx.inningsSummary.create({data:{matchId:m.id,innings:m.currentInnings}});
    }
    let striker = m.striker, nonStriker = m.nonStriker, nextBatter = m.nextBatter;
    if (d.isWicket) striker = Math.min(nextBatter++,10);
    if (d.runs % 2 === 1) [striker,nonStriker] = [nonStriker,striker];
    if (d.isLegal && legal % 6 === 0) [striker,nonStriker] = [nonStriker,striker];
    await tx.match.update({where:{id:m.id},data:{
      striker:end ? 0 : striker, nonStriker:end ? 1 : nonStriker, nextBatter:end ? 2 : nextBatter,
      seq:b.seq, currentInnings:end ? m.currentInnings+1 : m.currentInnings,
      totalRuns:end ? 0 : m.totalRuns+d.runs+d.extras,
      totalWickets:end ? 0 : wk, legalBalls:end ? 0 : legal
    }});
    return b;
  });
  if (ball) {
    await redis.publish('match:demo', JSON.stringify({type:'ball',...ball}));
    await redis.incr('metrics:demo:published-balls');
  }
}
export function startSimulator() {
  const timer = setInterval(() => { void tick().catch(e => console.error('Simulation:',e)); }, 2800);
  return () => clearInterval(timer);
}
