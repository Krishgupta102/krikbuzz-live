import express from 'express';
import { z } from 'zod';
import { db, redis, matchView } from './simulator.js';
import { answerQuestion } from './ai.js';
import { scorecard } from './statistics.js';
import { leaderboard, recentChat } from './community.js';
const app = express();
app.use(express.json());
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
app.use((req,res,next) => {
  if (req.headers.origin === origin) {
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    res.setHeader('Vary','Origin');
  }
  if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});
app.get('/api/health', (_req,res) => { res.json({status:'ok'}); });
app.get('/api/metrics', async (_req,res) => {
  res.json({publishedBalls:Number(await redis.get('metrics:demo:published-balls') ?? 0)});
});
app.get('/api/matches', async (_req,res) => { res.json({matches:(await db.match.findMany()).map(matchView)}); });
app.get('/api/matches/:id', async (req,res) => {
  const match = await db.match.findUnique({where:{id:req.params.id}});
  if (!match) { res.status(404).json({error:'Match not found'}); return; }
  res.json({match:matchView(match)});
});
app.get('/api/matches/:id/balls', async (req,res) => {
  const parsed = z.coerce.number().int().nonnegative().safeParse(req.query.since ?? 0);
  if (!parsed.success) { res.status(400).json({error:'Invalid sequence'}); return; }
  res.json({balls:await db.ball.findMany({where:{matchId:req.params.id,seq:{gt:parsed.data}},orderBy:{seq:'asc'}})});
});
app.get('/api/matches/:id/overs', async (req,res) => {
  const innings = z.coerce.number().int().positive().safeParse(req.query.innings);
  if (!innings.success) { res.status(400).json({error:'Enter a positive innings number'}); return; }
  const match = await db.match.findUnique({where:{id:req.params.id},select:{currentInnings:true}});
  if (!match || innings.data>match.currentInnings) { res.status(404).json({error:'Innings not found'}); return; }
  const overs = await db.overResult.findMany({
    where:{matchId:req.params.id,innings:innings.data},orderBy:{over:'desc'},take:6
  });
  res.json({overs});
});
app.get('/api/matches/:id/leaderboard', async (req,res) => {
  res.json({leaderboard:await leaderboard(req.params.id)});
});
app.get('/api/matches/:id/chat', async (req,res) => {
  res.json({messages:await recentChat(req.params.id)});
});
app.get('/api/matches/:id/innings/:innings/summary', async (req,res) => {
  const innings = z.coerce.number().int().positive().safeParse(req.params.innings);
  if (!innings.success) { res.status(400).json({error:'Invalid innings'}); return; }
  const summary = await db.inningsSummary.findUnique({where:{matchId_innings:{matchId:req.params.id,innings:innings.data}}});
  if (!summary) { res.status(404).json({error:'Completed innings not found'}); return; }
  if (!summary.ready) { res.status(202).json({summary:null}); return; }
  res.json({summary});
});
app.get('/api/matches/:id/scorecard', async (req,res) => {
  const card = await scorecard(req.params.id);
  if (!card) { res.status(404).json({error:'Match not found'}); return; }
  res.json(card);
});
app.post('/api/matches/:id/ask', async (req,res) => {
  const body = z.object({question:z.string().trim().min(1).max(300)}).safeParse(req.body);
  if (!body.success) { res.status(400).json({error:'Enter a question of up to 300 characters'}); return; }
  res.json({answer:await answerQuestion(req.params.id,body.data.question)});
});
app.use((err:Error,_req:express.Request,res:express.Response,_next:express.NextFunction) => {
  console.error(err); res.status(500).json({error:'Request failed'});
});
export { app };
