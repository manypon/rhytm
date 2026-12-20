import {verifyTelegram,tables,validateRecord,validateProfile,validId,xp} from './domain.mjs';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey, content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const output=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
const url=Deno.env.get('SUPABASE_URL')||'';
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
  const profile=(await rest('profiles?telegram_id=eq.'+id+'&select=name,accent,currency'))[0];
  const pairs=await Promise.all(tables.map(async t=>{
    const rows=[];for(let offset=0;offset<10000;offset+=500){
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
  if(body.action==='health')return output({status:'ok',version:'0.1.0.0',telegramConfigured:!!token});
  if(!token)return output({error:'Telegram-бот ещё не настроен'},503);
  const user=await verifyTelegram(body.initData,token);if(!user)return output({error:'Сессия Telegram недействительна. Откройте приложение заново.'},401);
  try{
    if(body.action==='bootstrap'){
      await rest('profiles?on_conflict=telegram_id','POST',{telegram_id:user.id,name:user.name},'resolution=ignore-duplicates,return=minimal');
      return output(await load(user.id));
    }
    if(body.action==='erase'){await rest('profiles?telegram_id=eq.'+user.id,'DELETE',undefined,'return=minimal');return output({ok:true});}
    if(body.action==='profile'){
      let value;try{value=validateProfile(body.record);}catch{return output({error:'Некорректные настройки'},400);}
      await rest('profiles?telegram_id=eq.'+user.id,'PATCH',value,'return=minimal');return output({ok:true});
    }
    if(!tables.includes(body.table))return output({error:'Unknown section'},400);
    const table=body.table;
    if(body.action==='put'){
      let record;try{record=validateRecord(table,body.record);}catch{return output({error:'Некорректная запись'},400);}
      await rest(table+'?on_conflict=user_id,id','POST',{...record,user_id:user.id},'resolution=merge-duplicates,return=minimal');
      return output({ok:true});
    }
    if(body.action==='delete'&&validId(body.id)){
      await rest(table+'?user_id=eq.'+user.id+'&id=eq.'+body.id,'DELETE',undefined,'return=minimal');return output({ok:true});
    }
    return output({error:'Unknown action'},400);
  }catch{return output({error:'Не удалось сохранить или загрузить данные. Попробуйте ещё раз.'},409);}
});
