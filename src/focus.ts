import {day,type Focus} from './model';
export type Timer = {id:string; mode:string; minutes:number; title:string; seconds:number; endsAt:number|null};
export type FocusStore = {timer:Timer|null; pending:Focus[]};
export function scope(initData:string) {
  if(!initData)return 'demo';
  try {const id=JSON.parse(new URLSearchParams(initData).get('user')||'null')?.id;return Number.isSafeInteger(id)&&id>0?'tg-'+id:null;}catch{return null;}
}
export function readFocus(key:string|null):FocusStore {
  try{const x=key&&JSON.parse(localStorage.getItem('rhytm-focus-v2-'+key)||'null');if(x&&Array.isArray(x.pending))return x;}catch{}
  return {timer:null,pending:[]};
}
export function writeFocus(key:string|null,state:FocusStore){try{if(key)localStorage.setItem('rhytm-focus-v2-'+key,JSON.stringify(state));}catch{/* in-memory fallback */}}
export function finishFocus(state:FocusStore,now=Date.now()):FocusStore {
  const t=state.timer;if(!t||t.endsAt===null||t.endsAt>now)return state;
  const completed=new Date(t.endsAt);const date=[completed.getFullYear(),String(completed.getMonth()+1).padStart(2,'0'),String(completed.getDate()).padStart(2,'0')].join('-');
  return {timer:null,pending:t.mode==='Фокус'?[...state.pending.filter(x=>x.id!==t.id),{id:t.id,day:date||day(),minutes:t.minutes,title:t.title}]:state.pending};
}
