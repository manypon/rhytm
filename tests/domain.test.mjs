import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verifyTelegram,validateRecord,validateProfile,xp} from '../supabase/functions/rhytm-api/domain.mjs';
const token='123:synthetic-test-secret';
const now=1760000000;
function signed(overrides={}){
  const fields={auth_date:String(now),query_id:'test',user:JSON.stringify({id:42,first_name:'Test'}),...overrides};
  const text=Object.entries(fields).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
  const secret=createHmac('sha256','WebAppData').update(token).digest();
  return new URLSearchParams({...fields,hash:createHmac('sha256',secret).update(text).digest('hex')}).toString();
}
test('valid signed Telegram initData authenticates',async()=>assert.deepEqual(await verifyTelegram(signed(),token,now),{id:42,name:'Test'}));
test('forged, expired, future and duplicate signatures rejected',async()=>{
  for(const raw of [signed().replace('test','other'),signed({auth_date:String(now-3601)}),signed({auth_date:String(now+61)}),signed()+'&user=malicious',signed({user:JSON.stringify({id:-2,first_name:'X'})})])assert.equal(await verifyTelegram(raw,token,now),null);
  assert.equal(await verifyTelegram(signed(),'wrong',now),null);
});
const id='11111111-1111-4111-8111-111111111111';
test('untrusted identity and unknown columns stripped',()=>assert.deepEqual(validateRecord('habits',{id,title:'  Read ',icon:'book',user_id:999,created_at:'bad'}),{id,title:'Read',icon:'book'}));
test('invalid input rejected',()=>{
  assert.throws(()=>validateRecord('transactions',{id,title:'Food',kind:'expense',category:'Food',amount:-20,day:'2026-12-20'}));
  assert.throws(()=>validateRecord('habit_logs',{id,habit_id:id,day:'2026-02-31'}));
  assert.throws(()=>validateRecord('goals',{id,title:'G',progress:101,due_date:null}));
  assert.throws(()=>validateRecord('profiles',{id,user_id:2}));
  assert.throws(()=>validateProfile({accent:'black',currency:'RUB'}));
});
test('completed work XP is derived, not client-supplied',()=>assert.equal(xp({habit_logs:[{},{}],tasks:[{done:true},{done:false}],focus_sessions:[{}],goals:[{progress:100},{progress:50}]}),105));
test('profile partial updates and optional height',()=>{
  assert.deepEqual(validateProfile({currency:'USD'}),{currency:'USD'});
  assert.deepEqual(validateProfile({height_cm:175.5,user_id:999}),{height_cm:175.5});
  assert.deepEqual(validateProfile({height_cm:null}),{height_cm:null});
  assert.throws(()=>validateProfile({height_cm:301}));
  assert.throws(()=>validateProfile({user_id:999}));
});
test('habit day uses server time in requested timezone',async()=>{
  const {validHabitDay}=await import('../supabase/functions/rhytm-api/domain.mjs');
  const now=new Date('2026-12-20T23:30:00Z');
  assert.equal(validHabitDay('2026-12-21','Asia/Yakutsk',now),true);
  assert.equal(validHabitDay('2026-12-20','Asia/Yakutsk',now),false);
  assert.equal(validHabitDay('2026-12-19','UTC',now),false);
  assert.equal(validHabitDay('2026-12-20','invalid',now),false);
});

test('new entries reject past days but existing corrections preserve date',async()=>{
 const {validEntryDay}=await import('../supabase/functions/rhytm-api/domain.mjs');
 const now=new Date('2026-12-20T12:00:00Z');
 assert.equal(validEntryDay('2026-12-19',null,'UTC',now),false);
 assert.equal(validEntryDay('2026-12-19','2026-12-19','UTC',now),true);
 assert.equal(validEntryDay('2026-12-20',null,'UTC',now),true);
 assert.deepEqual(validateProfile({weight_kg:64.5,focus_notifications:true}),{weight_kg:64.5,focus_notifications:true});
 assert.throws(()=>validateProfile({weight_kg:-1}));
});
