import {verifyTelegram} from '../supabase/functions/rhytm-api/domain.mjs';

const json = (body,status=200)=>Response.json(body,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
export function GET(){
  return json({configured:!!process.env.TELEGRAM_BOT_TOKEN});
}
export async function POST(request){
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if(!token)return json({error:'Not configured'},503);
  let body;
  try {
    const raw=await request.text();
    if(raw.length>16000)return json({error:'Request too large'},413);
    body=JSON.parse(raw);
  } catch{return json({error:'Invalid JSON'},400);}
  const user=await verifyTelegram(body?.initData,token);
  return user?json({id:user.id,name:user.name}):json({error:'Invalid Telegram signature'},401);
}
