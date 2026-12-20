export type Accent='purple'|'blue'|'teal'|'rose'|'amber';
export type Profile={name:string;accent:Accent;currency:'RUB'|'USD'|'EUR';height_cm?:number|null;weight_kg?:number|null;focus_notifications?:boolean};
type Base={id:string;created_at?:string};
export type Habit=Base&{title:string;icon:string};
export type HabitLog=Base&{habit_id:string;day:string};
export type Project=Base&{title:string};
export type Task=Base&{title:string;due_date:string|null;priority:'low'|'normal'|'high';project_id:string|null;done:boolean;completed_day:string|null};
export type Transaction=Base&{currency?:Profile['currency'];title:string;kind:'income'|'expense';category:string;amount:number;day:string};
export type Budget=Base&{currency?:Profile['currency'];category:string;amount:number;month:string};
export type Health=Base&{day:string;water_ml:number;sleep_minutes:number;steps:number;weight:number|null};
export type Mood=Base&{day:string;mood:number;note:string};
export type Focus=Base&{day:string;minutes:number;title:string};
export type Goal=Base&{title:string;progress:number;due_date:string|null};
export type Milestone=Base&{goal_id:string;title:string;done:boolean};
export type Data={habits:Habit[];habit_logs:HabitLog[];projects:Project[];tasks:Task[];transactions:Transaction[];budgets:Budget[];health_entries:Health[];mood_entries:Mood[];focus_sessions:Focus[];goals:Goal[];milestones:Milestone[]};
export type Table=keyof Data;
export type Item<K extends Table>=Data[K][number];
export type State={profile:Profile;data:Data};
export const uid=()=>crypto.randomUUID();
export function day(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export const month=()=>day().slice(0,7)+'-01';
export function empty():Data{return {habits:[],habit_logs:[],projects:[],tasks:[],transactions:[],budgets:[],health_entries:[],mood_entries:[],focus_sessions:[],goals:[],milestones:[]};}
export const moodLabels=['Очень плохое','Плохое','Нейтральное','Хорошее','Отличное'];
export const moodEmoji=['😞','🙁','😐','🙂','😄'];
export const categories=['Питание','Жильё','Транспорт','Развлечения','Здоровье','Покупки','Работа','Прочее'];
export function demo():State{
  const data=empty(),newId=uid,today=day();
  data.habits=[['Выпить воду','water'],['Прочитать 20 минут','book'],['Прогулка','walk'],['Лечь спать вовремя','sleep'],['Тренировка','sport']].map(([title,icon])=>({id:newId(),title,icon}));
  for(let d=-5;d<=0;d++)for(let i=0;i<(d===0?3:d===-2?5:4);i++)data.habit_logs.push({id:newId(),habit_id:data.habits[i].id,day:day(d)});
  data.projects=[{id:newId(),title:'Личное'},{id:newId(),title:'Работа'}];
  data.tasks=[{id:newId(),title:'Подготовить презентацию',priority:'high',due_date:today,project_id:data.projects[1].id,done:false,completed_day:null},{id:newId(),title:'Составить план недели',priority:'normal',due_date:today,project_id:data.projects[0].id,done:false,completed_day:null},{id:newId(),title:'Ответить на письма',priority:'low',due_date:today,project_id:data.projects[1].id,done:true,completed_day:today}];
  data.transactions=[{id:newId(),title:'Зарплата',kind:'income',amount:45000,category:'Работа',day:day(-4)},{id:newId(),title:'Продукты',kind:'expense',amount:1240,category:'Питание',day:today},{id:newId(),title:'Подписка',kind:'expense',amount:299,category:'Развлечения',day:day(-1)}];
  data.budgets=[{id:newId(),category:'Питание',amount:10000,month:month()}];
  data.health_entries=[{id:newId(),day:today,water_ml:1300,sleep_minutes:440,steps:6420,weight:null}];
  data.mood_entries=[{id:newId(),day:day(-2),mood:3,note:'Спокойный день.'},{id:newId(),day:day(-1),mood:4,note:'Получилось закончить важное дело.'},{id:newId(),day:today,mood:4,note:'Хорошее начало дня.'}];
  data.focus_sessions=[{id:newId(),day:today,minutes:25,title:'Работа над проектом'}];
  data.goals=[{id:newId(),title:'Купить новый ПК',progress:58,due_date:null},{id:newId(),title:'Выучить английский',progress:45,due_date:null},{id:newId(),title:'Съездить в путешествие',progress:20,due_date:null}];
  return {profile:{name:'Друг',accent:'purple',currency:'RUB'},data};
}
export function localLoad():State{try{const raw=localStorage.getItem('rhytm-demo-v1');if(raw){const parsed=JSON.parse(raw);if(parsed.profile&&parsed.data)return parsed;}}catch{}return demo();}
export function localSave(state:State){try{localStorage.setItem('rhytm-demo-v1',JSON.stringify(state));}catch{/* storage unavailable */}}
export function habitCount(d:Data,date=day()){return d.habits.filter(h=>d.habit_logs.some(l=>l.habit_id===h.id&&l.day===date)).length;}
export function streak(d:Data){let n=0;let start=habitCount(d)?0:-1;while(n<3650&&habitCount(d,day(start-n))>0)n++;return n;}
export function xp(d:Data){return d.habit_logs.length*10+d.tasks.filter(t=>t.done).length*20+d.focus_sessions.length*15+d.goals.filter(g=>g.progress===100).length*50;}
export function money(value:number,currency:Profile['currency']){return !Number.isFinite(value)?'—':new Intl.NumberFormat('ru-RU',{style:'currency',currency,maximumFractionDigits:2}).format(value);}
export function nfmt(v:number){return Intl.NumberFormat('ru-RU').format(v);}
export function duration(minutes:number){return minutes>=60?Math.floor(minutes/60)+' ч '+minutes%60+' м':minutes+' мин';}
export function applyPut<K extends Table>(data:Data,table:K,item:Item<K>):Data {const rows=data[table] as Item<K>[];return {...data,[table]:rows.some(r=>r.id===item.id)?rows.map(r=>r.id===item.id?item:r):[...rows,item]};}
export function applyDelete(data:Data,table:Table,id:string):Data{
  const result={...data,[table]:data[table].filter(r=>r.id!==id)};
  if(table==='habits')result.habit_logs=result.habit_logs.filter(x=>x.habit_id!==id);
  if(table==='goals')result.milestones=result.milestones.filter(x=>x.goal_id!==id);
  if(table==='projects')result.tasks=result.tasks.map(t=>t.project_id===id?{...t,project_id:null}:t);
  return result;
}

