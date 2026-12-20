import {timingSafeEqual} from 'node:crypto';
const appUrl='https://rhytm-blue.vercel.app/';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function secretMatches(actual,expected){
  if(!actual||!expected)return false;
  const a=Buffer.from(actual),b=Buffer.from(expected);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export function GET(){return json({configured:!!process.env.TELEGRAM_BOT_TOKEN&&!!process.env.TELEGRAM_WEBHOOK_SECRET});}
export async function POST(request){
  const token=process.env.TELEGRAM_BOT_TOKEN;
  const secret=process.env.TELEGRAM_WEBHOOK_SECRET;
  if(!token||!secret)return json({error:'Not configured'},503);
  if(!secretMatches(request.headers.get('x-telegram-bot-api-secret-token'),secret))return json({error:'Forbidden'},403);
  let body;try{const raw=await request.text();if(raw.length>64000)return json({error:'Request too large'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}
  const message=body?.message;
  if(message?.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||typeof message.text!=='string')return json({ok:true});
  if(!/^\/(?:start|help)(?:@[A-Za-z0-9_]+)?(?:\s|$)/.test(message.text))return json({ok:true});
  try{
    const reply=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(8000),
      body:JSON.stringify({chat_id:message.chat.id,text:'Привет! Это Ритм — твоё личное пространство для задач, привычек, целей и фокуса.\n\nНажми кнопку, чтобы открыть приложение.',reply_markup:{inline_keyboard:[[{text:'Открыть Ритм',web_app:{url:appUrl}}]]}})
    });
    if(!reply.ok||!(await reply.json()).ok)return json({error:'Telegram unavailable'},502);
    return json({ok:true});
  }catch{return json({error:'Telegram unavailable'},502);}
}
