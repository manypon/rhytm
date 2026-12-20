import {timingSafeEqual} from 'node:crypto';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request){
 const secret=process.env.RHYTM_FOCUS_DISPATCH_SECRET,token=process.env.TELEGRAM_BOT_TOKEN;
 if(!secret||!token)return reply({error:'Not configured'},503);
 const actual=Buffer.from(request.headers.get('authorization')||''),expected=Buffer.from('Bearer '+secret);
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return reply({error:'Forbidden'},403);
 let data;try{data=await request.json();}catch{return reply({error:'Invalid JSON'},400);}
 if(!Number.isSafeInteger(data?.chat_id)||data.chat_id<=0||typeof data.session_id!=='string'||!/^[a-f0-9-]{36}$/i.test(data.session_id))return reply({error:'Invalid job'},400);
 try{const r=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(7000),body:JSON.stringify({chat_id:data.chat_id,text:'⏱ Фокус завершён! Сделайте небольшой перерыв.',reply_markup:{inline_keyboard:[[{text:'Открыть Ритм',web_app:{url:'https://rhytm-blue.vercel.app/'}}]]}})});return r.ok?reply({ok:true}):reply({error:'Telegram unavailable'},502)}catch{return reply({error:'Telegram unavailable'},502)}
}
