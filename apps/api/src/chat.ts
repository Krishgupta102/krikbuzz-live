import { db, redis } from './simulator.js';
import { moderate } from './moderation.js';
export class ChatError extends Error {
  constructor(public status:number,message:string) { super(message); }
}
// The caller supplies the user ID from an authenticated session.
export async function submitChat(userId:string,matchId:string,input:string) {
  const text = input.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
  const decision = await moderate(text);
  if (!decision.allowed) {
    const reason = decision.reason ?? 'Message blocked';
    await db.moderationEvent.create({data:{matchId,reason}});
    throw new ChatError(422,reason);
  }
  const match = await db.match.findUnique({where:{id:matchId}});
  if (!match) throw new ChatError(404,'Match not found');
  const message = await db.chatMessage.create({data:{userId,matchId,text},include:{user:{select:{name:true}}}});
  await redis.publish('match:'+matchId,JSON.stringify({type:'chat',message}));
  return message;
}
