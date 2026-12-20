// Public reference rates, no account data or credentials.
export function parseRates(xml){
 const raw=xml.match(/<ValCurs\b[^>]*\bDate="(\d{2}\.\d{2}\.\d{4})"/i)?.[1];
 if(!raw)throw Error('Invalid rate date');
 const rubPerUnit={RUB:1};
 for(const match of xml.matchAll(/<Valute\b[^>]*>([\s\S]*?)<\/Valute>/g)){
  const item=match[1],code=item.match(/<CharCode>([^<]+)<\/CharCode>/)?.[1];
  if(code!=='USD'&&code!=='EUR')continue;
  const nominal=Number(item.match(/<Nominal>([^<]+)<\/Nominal>/)?.[1]);
  const value=Number(item.match(/<Value>([^<]+)<\/Value>/)?.[1]?.replace(',','.'));
  if(nominal>0&&value>0)rubPerUnit[code]=value/nominal;
 }
 if(!rubPerUnit.USD||!rubPerUnit.EUR)throw Error('Missing rate');
 return {date:raw.split('.').reverse().join('-'),source:'Банк России',rubPerUnit};
}
export async function GET(){
 try{
  const response=await fetch('https://www.cbr.ru/scripts/XML_daily.asp',{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!response.ok)throw Error('rate unavailable');
  const xml=new TextDecoder('windows-1251').decode(await response.arrayBuffer());
  return Response.json(parseRates(xml),{headers:{'Cache-Control':'public, s-maxage=3600, stale-while-revalidate=3600'}});
 }catch{return Response.json({error:'Курс валют временно недоступен'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
