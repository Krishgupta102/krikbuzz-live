import WebSocket from 'ws';
const count = Number(process.env.CLIENTS ?? 50);
const duration = Number(process.env.DURATION_MS ?? 20000);
const base = process.env.WS_URL ?? 'ws://localhost:4000/ws?matchId=demo';
const api = process.env.API_URL ?? 'http://localhost:4000';
async function published() {
  try { const r=await fetch(api+'/api/metrics'); if (!r.ok) return null; return (await r.json()).publishedBalls; }
  catch { return null; }
}
const before = await published();
const started = Date.now(), initial = Number(process.env.SINCE ?? 0);
let received=0, duplicates=0, outOfOrder=0, missing=0, connected=0, reconnects=0, closing=false;
const latency=[], clients=[], liveSequences=new Set();
function connect(c) {
  const url = new URL(base); url.searchParams.set('since',String(c.last));
  const ws = new WebSocket(url); c.ws=ws;
  ws.on('open',()=>{ if (!c.opened) {connected++; c.opened=true;} else reconnects++; });
  ws.on('error',()=>{});
  ws.on('close',()=>{ if (!closing) setTimeout(()=>connect(c),250); });
  ws.on('message',raw=>{
    const b=JSON.parse(raw.toString());
    if (b.type!=='ball') return;
    received++;
    if (c.seen.has(b.seq)) { duplicates++; return; }
    if (b.seq<c.last) outOfOrder++;
    if (b.seq>c.last+1) missing+=b.seq-c.last-1;
    c.seen.add(b.seq); c.last=b.seq;
    const created=new Date(b.createdAt).getTime();
    if (created>=started) { liveSequences.add(b.seq); latency.push(Math.max(0,Date.now()-created)); }
  });
}
for (let i=0;i<count;i++) {
  const c={ws:null,last:initial,seen:new Set(),opened:false};
  clients.push(c); connect(c);
}
const interrupt=setTimeout(()=>{ for (const c of clients) c.ws?.close(); },duration/2);
setTimeout(async()=>{
  closing=true; clearTimeout(interrupt);
  const max=Math.max(initial,...clients.map(c=>c.last));
  for (const c of clients) if(c.last<max) missing+=max-c.last;
  clients.forEach(c=>c.ws?.close());
  latency.sort((a,b)=>a-b);
  const percentile=p=>latency.length ? latency[Math.min(latency.length-1,Math.ceil(latency.length*p)-1)] : null;
  const after = await published();
  console.log(JSON.stringify({connectedClients:connected,reconnections:reconnects,messagesSent:before===null || after===null ? null : after-before,observedLiveSequences:liveSequences.size,messagesReceived:received,missingMessages:missing,duplicateMessages:duplicates,outOfOrderMessages:outOfOrder,averageLatencyMs:latency.length?latency.reduce((a,b)=>a+b,0)/latency.length:null,p95LatencyMs:percentile(.95),p99LatencyMs:percentile(.99)},null,2));
},duration);
