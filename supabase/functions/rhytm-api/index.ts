import {verifyTelegram,tables,validateRecord,validateProfile,validId,xp,validHabitDay,localDay,validEntryDay} from './domain.mjs';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey, content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const output=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
const url=Deno.env.get('SUPABASE_URL')||'';
// Fixed trusted production host; never accept a verification URL from a request.
const verifier='https://rhytm-blue.vercel.app/api/telegram-verify';
type Identity={id:number;name:string};
async function remoteAuth(initData:unknown):Promise<Identity|null>{
  if(typeof initData!=='string'||initData.length>8192)return null;
  const response=await fetch(verifier,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData}),redirect:'error',signal:AbortSignal.timeout(8000)});
  if(response.status===401)return null;
  if(!response.ok)throw Error('Verifier unavailable');
  const user=await response.json();
  if(!Number.isSafeInteger(user?.id)||user.id<=0||typeof user.name!=='string'||!user.name.trim()||user.name.length>120)throw Error('Invalid verifier response');
  return {id:user.id,name:user.name};
}
async function authHealth(){
  if(Deno.env.get('TELEGRAM_BOT_TOKEN'))return true;
  try{
    const r=await fetch(verifier,{redirect:'error',signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.json()).configured===true;
  }catch{return false;}
}
function serverKey(){try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';}catch{return '';}}
async function rest(path:string,method='GET',body?:unknown,prefer?:string){
  const key=serverKey();if(!url||!key)throw Error('database configuration');
  const h:Record<string,string>={apikey:key,'Content-Type':'application/json'};
  if(!key.startsWith('sb_secret_'))h.Authorization='Bearer '+key;
  if(prefer)h.Prefer=prefer;
  const response=await fetch(url+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok)throw Error('database request failed');
  const raw=await response.text();return raw?JSON.parse(raw):null;
}
async function load(id:number){
  const profile=(await rest('profiles?telegram_id=eq.'+id+'&select=name,accent,currency,height_cm,weight_kg,focus_notifications'))[0];
  const pairs=await Promise.all(tables.map(async t=>{
    const rows=[];for(let offset=0;true;offset+=500){
      const page=await rest(t+'?user_id=eq.'+id+'&select=*&order=created_at.asc,id.asc&limit=500&offset='+offset);
      rows.push(...page.map(({user_id,...row}:Record<string,unknown>)=>row));if(page.length<500)break;
    }return [t,rows];
  }));
  const data=Object.fromEntries(pairs);return {profile,data,xp:xp(data)};
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return output({error:'Method not allowed'},405);
  let body;try{const raw=await req.text();if(raw.length>16000)return output({error:'Request too large'},413);body=JSON.parse(raw);}catch{return output({error:'Invalid JSON'},400);}
  if(!body||typeof body!=='object')return output({error:'Invalid JSON'},400);
  const token=Deno.env.get('TELEGRAM_BOT_TOKEN');
  if(body.action==='health')return output({status:'ok',version:'0.1.1.3',telegramConfigured:await authHealth()});
  let user:Identity|null;
  try{user=token?await verifyTelegram(body.initData,token):await remoteAuth(body.initData);}
  catch{return output({error:'Сервис авторизации временно недоступен. Попробуйте ещё раз.'},503);}
  if(!user)return output({error:'Сессия Telegram недействительна. Откройте приложение заново.'},401);
  try{
    if(body.action==='bootstrap'){
      await rest('profiles?on_conflict=telegram_id','POST',{telegram_id:user.id,name:user.name},'resolution=ignore-duplicates,return=minimal');
      return output(await load(user.id));
    }
    if(body.action==='export')return output(await load(user.id));
    if(body.action==='erase'){await rest('profiles?telegram_id=eq.'+user.id,'DELETE',undefined,'return=minimal');return output({ok:true});}
    if(body.action==='focus_schedule'){
      if(!validId(body.id)||typeof body.endsAt!=='number'||body.endsAt<=Date.now()||body.endsAt>Date.now()+180*60000+10000)return output({error:'Некорректный таймер'},400);
      const p=(await rest('profiles?telegram_id=eq.'+user.id+'&select=focus_notifications'))[0];
      if(p?.focus_notifications)await rest('focus_notifications?on_conflict=user_id,id','POST',{user_id:user.id,id:body.id,due_at:new Date(body.endsAt).toISOString()},'resolution=merge-duplicates,return=minimal');return output({ok:true});
    }
    if(body.action==='focus_cancel'&&validId(body.id)){await rest('focus_notifications?user_id=eq.'+user.id+'&id=eq.'+body.id+'&dispatched_at=is.null','DELETE',undefined,'return=minimal');return output({ok:true});}
    if(body.action==='profile'){
      let value;try{value=validateProfile(body.record);}catch{return output({error:'Некорректные настройки'},400);}
      await rest('profiles?telegram_id=eq.'+user.id,'PATCH',value,'return=minimal');if(value.focus_notifications===false)await rest('focus_notifications?user_id=eq.'+user.id+'&dispatched_at=is.null','DELETE',undefined,'return=minimal');return output({ok:true});
    }
    if(!tables.includes(body.table))return output({error:'Unknown section'},400);
    const table=body.table;
    if(body.action==='put'){
      let record;try{record=validateRecord(table,body.record);}catch{return output({error:'Некорректная запись'},400);}
      if(table==='habit_logs'&&!validHabitDay(record.day,body.timeZone))return output({error:'Привычки можно отмечать только сегодня'},400);
      if(['transactions','health_entries','mood_entries'].includes(table)&&!validHabitDay(record.day,body.timeZone)){
        const old=(await rest(table+'?user_id=eq.'+user.id+'&id=eq.'+record.id+'&select=day'))[0];
        if(!validEntryDay(record.day,old?.day,body.timeZone))return output({error:'Новые записи можно добавлять только сегодня'},400);
      }
      if(table==='tasks'&&record.completed_day&&!validHabitDay(record.completed_day,body.timeZone)){
        const old=(await rest('tasks?user_id=eq.'+user.id+'&id=eq.'+record.id+'&select=completed_day'))[0];
        if(old?.completed_day!==record.completed_day)return output({error:'Завершить задачу можно только сегодня'},400);
      }
      if((table==='transactions'||table==='budgets')&&!record.currency){
        const old=(await rest(table+'?user_id=eq.'+user.id+'&id=eq.'+record.id+'&select=currency'))[0];
        const p=(await rest('profiles?telegram_id=eq.'+user.id+'&select=currency'))[0];record.currency=old?.currency||p?.currency||'RUB';
      }
      await rest(table+'?on_conflict=user_id,id','POST',{...record,user_id:user.id},'resolution=merge-duplicates,return=minimal');
      return output({ok:true});
    }
    if(body.action==='delete'&&validId(body.id)){
      if(table==='habit_logs'){
        let today;try{today=localDay(body.timeZone);}catch{return output({error:'Некорректный часовой пояс'},400);}
        const rows=await rest(table+'?user_id=eq.'+user.id+'&id=eq.'+body.id+'&day=eq.'+today,'DELETE',undefined,'return=representation');
        if(!rows?.length)return output({error:'Можно изменить только сегодняшние отметки'},400);
      }else await rest(table+'?user_id=eq.'+user.id+'&id=eq.'+body.id,'DELETE',undefined,'return=minimal');return output({ok:true});
    }
    return output({error:'Unknown action'},400);
  }catch{return output({error:'Не удалось сохранить или загрузить данные. Попробуйте ещё раз.'},409);}
});

