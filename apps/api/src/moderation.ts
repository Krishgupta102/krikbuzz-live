export type Moderation = {allowed:boolean;reason?:string};
export function localModeration(text:string):Moderation {
  if (!text.trim() || text.length>500) return {allowed:false,reason:'Messages must contain 1–500 characters.'};
  const patterns = [
    /\b(kill|murder|hurt|shoot|stab)\s+(you|him|her|them|yourself)\b/i,
    /\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*)\b/i,
    /\b(hate|exterminate)\s+(all|every)\b/i,
    /(https?:\/\/\S+.*){3}/i,
    /(.)\1{14,}/i
  ];
  return patterns.some(p=>p.test(text)) ? {allowed:false,reason:'This message may violate community guidelines.'} : {allowed:true};
}
export async function moderate(text:string):Promise<Moderation> {
  const local = localModeration(text);
  if (!local.allowed || !process.env.GEMINI_API_KEY) return local;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
      body:JSON.stringify({
        systemInstruction:{parts:[{text:'Classify the supplied chat message for abuse, hate, threats, sexual content or spam. Return JSON with allowed boolean only.'}]},
        contents:[{parts:[{text}]}],
        generationConfig:{responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:{allowed:{type:'BOOLEAN'}},required:['allowed']}}
      }),signal:AbortSignal.timeout(6000)
    });
    if (!r.ok) return local;
    const data = await r.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
    const result = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}') as {allowed?:boolean};
    if (result.allowed === false) return {allowed:false,reason:'This message violates community guidelines.'};
    return local;
  } catch { return local; }
}
