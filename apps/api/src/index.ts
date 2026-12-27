import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { createClient } from 'redis';
import { db, redis, startSimulator } from './simulator.js';
import { Feed, type Event } from './feed.js';
import { processCommentary } from './ai.js';
import { processInningsSummaries } from './innings-summary.js';
import { app } from './app.js';
const server = createServer(app);
const wss = new WebSocketServer({noServer:true});
const feed = new Feed();
server.on('upgrade',(req,socket,head) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const id = url.searchParams.get('matchId');
  const since = Number(url.searchParams.get('since') ?? 0);
  if (url.pathname !== '/ws' || !id || !Number.isSafeInteger(since) || since < 0) { socket.destroy(); return; }
  wss.handleUpgrade(req,socket,head,ws => { void feed.connect(ws,id,since); });
});
await redis.connect();
const subscriber = createClient({url:process.env.REDIS_URL ?? 'redis://localhost:6379'});
subscriber.on('error',e => console.error('Subscriber:',e.message));
await subscriber.connect();
await subscriber.subscribe('match:demo',message => {
  try { feed.publish('demo',JSON.parse(message) as Event); } catch (e) { console.error(e); }
});
const stop = startSimulator();
let summarizing = false;
const summaryTimer = setInterval(() => {
  if (summarizing) return;
  summarizing = true;
  void processInningsSummaries().catch(e=>console.error('Innings summaries:',e)).finally(()=>{ summarizing=false; });
},5000);
let working = false;
const commentaryTimer = setInterval(() => {
  if (working) return;
  working = true;
  void processCommentary().catch(e=>console.error('Commentary:',e)).finally(()=>{ working=false; });
},1000);
server.listen(Number(process.env.PORT ?? 4000), '0.0.0.0');
process.on('SIGTERM',() => { stop(); clearInterval(commentaryTimer); clearInterval(summaryTimer); server.close(); void db.$disconnect(); void redis.quit(); void subscriber.quit(); });
