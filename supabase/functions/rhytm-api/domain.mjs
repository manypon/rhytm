const enc = new TextEncoder();
const hmac = async (key, value) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, {name:'HMAC',hash:'SHA-256'},false,['sign']), enc.encode(value)));
const equal = (a,b) => {if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
export async function verifyTelegram(initData, token, now=Math.floor(Date.now()/1000)){
  if(typeof initData!=='string'||initData.length>8192||!token)return null;
  try {
    const p=new URLSearchParams(initData);const entries=[...p.entries()];
    if(new Set(entries.map(([k])=>k)).size!==entries.length)return null;
    const hash=p.get('hash');const date=Number(p.get('auth_date'));
    if(!hash||!/^[a-f0-9]{64}$/.test(hash)||!Number.isInteger(date)||date>now+60||now-date>3600)return null;
    const check=entries.filter(([k])=>k!=='hash').sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
    const secret=await hmac(enc.encode('WebAppData'),token);
    const digest=[...await hmac(secret,check)].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(!equal(hash,digest))return null;
    const u=JSON.parse(p.get('user')||'null');
    if(!u||!Number.isSafeInteger(u.id)||u.id<=0||typeof u.first_name!=='string')return null;
    return {id:u.id,name:u.first_name.slice(0,120).trim()||'Пользователь'};
  }catch{return null;}
}
export const tables=['habits','habit_logs','projects','tasks','transactions','budgets','health_entries','mood_entries','focus_sessions','goals','milestones'];
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const validId=uuid;
function str(v,max=120,empty=false){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim()))throw Error('invalid text');return v.trim();}
function num(v,min,max,integer=false){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw Error('invalid number');return v;}
function date(v,nullable=false){if(nullable&&v===null)return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('invalid date');return v;}
function id(v,nullable=false){if(nullable&&v===null)return null;if(!uuid(v))throw Error('invalid id');return v;}
function one(v,choices){if(!choices.includes(v))throw Error('invalid choice');return v;}
function bool(v){if(typeof v!=='boolean')throw Error('invalid boolean');return v;}
export function validateRecord(table,r){
  if(!r||typeof r!=='object'||Array.isArray(r))throw Error('invalid record');
  const base={id:id(r.id)};
  switch(table){
    case 'habits': return {...base,title:str(r.title),icon:one(r.icon,['check','water','book','walk','sleep','sport','mind'])};
    case 'habit_logs':return {...base,habit_id:id(r.habit_id),day:date(r.day)};
    case 'projects':return {...base,title:str(r.title)};
    case 'tasks':return {...base,title:str(r.title),due_date:date(r.due_date,true),priority:one(r.priority,['low','normal','high']),project_id:id(r.project_id,true),done:bool(r.done),completed_day:r.done?date(r.completed_day):null};
    case 'transactions':return {...base,title:str(r.title),kind:one(r.kind,['income','expense']),category:str(r.category,80),amount:num(r.amount,0.01,9999999999),...(r.currency===undefined?{}:{currency:one(r.currency,['RUB','USD','EUR'])}),day:date(r.day)};
    case 'budgets':{const month=date(r.month);if(!month.endsWith('-01'))throw Error('invalid month');return {...base,category:str(r.category,80),amount:num(r.amount,0.01,9999999999),...(r.currency===undefined?{}:{currency:one(r.currency,['RUB','USD','EUR'])}),month};}
    case 'health_entries':return {...base,day:date(r.day),water_ml:num(r.water_ml,0,15000,true),sleep_minutes:num(r.sleep_minutes,0,1440,true),steps:num(r.steps,0,200000,true),weight:r.weight===null?null:num(r.weight,0.01,9999)};
    case 'mood_entries':return {...base,day:date(r.day),mood:num(r.mood,1,5,true),note:str(r.note,2000,true)};
    case 'focus_sessions':return {...base,day:date(r.day),minutes:num(r.minutes,1,180,true),title:str(r.title,120,true)};
    case 'goals':return {...base,title:str(r.title),progress:num(r.progress,0,100,true),due_date:date(r.due_date,true)};
    case 'milestones':return {...base,goal_id:id(r.goal_id),title:str(r.title),done:bool(r.done)};
    default:throw Error('unknown table');
  }
}
export function validateProfile(r){
  if(!r||typeof r!=='object'||Array.isArray(r))throw Error('invalid profile');
  const result={};if('accent' in r)result.accent=one(r.accent,['purple','blue','teal','rose','amber']);
  if('currency' in r)result.currency=one(r.currency,['RUB','USD','EUR']);
  if('height_cm' in r)result.height_cm=r.height_cm===null?null:num(r.height_cm,1,300);
  if('weight_kg' in r)result.weight_kg=r.weight_kg===null?null:num(r.weight_kg,1,1000);
  if('focus_notifications' in r)result.focus_notifications=bool(r.focus_notifications);
  if(!Object.keys(result).length)throw Error('empty profile');return result;
}
export function localDay(timeZone='UTC',now=new Date()){
  if(typeof timeZone!=='string'||timeZone.length>80)throw Error('invalid timezone');
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
export function validHabitDay(day,timeZone,now=new Date()){try{return date(day)===localDay(timeZone,now)}catch{return false}}
export function xp(data){return data.habit_logs.length*10+data.tasks.filter(x=>x.done).length*20+data.focus_sessions.length*15+data.goals.filter(x=>x.progress===100).length*50;}


export function validEntryDay(value,existing,timeZone,now=new Date()){try{return date(value)===localDay(timeZone,now)||existing===value}catch{return false}}
