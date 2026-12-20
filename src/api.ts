import type {State} from './model';
declare global { interface Window {Telegram?:{WebApp?:{initData:string;ready:()=>void;expand:()=>void;setHeaderColor?:(v:string)=>void;setBackgroundColor?:(v:string)=>void;setBottomBarColor?:(v:string)=>void;HapticFeedback?:{impactOccurred:(v:string)=>void;notificationOccurred:(v:string)=>void};BackButton?:{show:()=>void;hide:()=>void;onClick:(fn:()=>void)=>void;offClick:(fn:()=>void)=>void}}}} }
export const tg=window.Telegram?.WebApp;
export const initData=tg?.initData||'';
const env=(import.meta as ImportMeta&{env:Record<string,string>}).env;
export async function api<T=unknown>(body:Record<string,unknown>):Promise<T>{
  if(!env.VITE_SUPABASE_URL||!env.VITE_SUPABASE_PUBLISHABLE_KEY)throw Error('Сервер ещё не настроен.');
  const res=await fetch(env.VITE_SUPABASE_URL+'/functions/v1/rhytm-api',{method:'POST',headers:{'Content-Type':'application/json',apikey:env.VITE_SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({...body,initData,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})});
  const result=await res.json().catch(()=>({error:'Сервер недоступен'}));if(!res.ok)throw Error(result.error||'Ошибка соединения');return result;
}
export async function bootstrap():Promise<State>{return api<State>({action:'bootstrap'});}
export function tap(){try{tg?.HapticFeedback?.impactOccurred('light');}catch{}}

