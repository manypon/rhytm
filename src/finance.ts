export type Currency='RUB'|'USD'|'EUR';
export type Rates={date:string;source:string;rubPerUnit:Record<Currency,number>};
export function convert(value:number,from:Currency,to:Currency,rates:Rates|null){
 if(from===to)return value;
 if(!rates)return NaN;
 const a=rates.rubPerUnit[from],b=rates.rubPerUnit[to];
 return a>0&&b>0?value*a/b:NaN;
}
export async function fetchRates():Promise<Rates>{
 const r=await fetch('/api/rates',{signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Курс валют недоступен. Попробуйте позже.');
 const v=await r.json();if(!v.date||!v.rubPerUnit||!['RUB','USD','EUR'].every(c=>Number.isFinite(v.rubPerUnit[c])&&v.rubPerUnit[c]>0))throw Error('Не удалось получить курс валют.');
 return v;
}
