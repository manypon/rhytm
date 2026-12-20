import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {GET,POST} from '../api/telegram-verify.js';

const syntheticToken='123:synthetic-test-secret';
const request=body=>new Request('https://example.test/api/telegram-verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('verifier health and fail-closed without token',async()=>{
  delete process.env.TELEGRAM_BOT_TOKEN;
  assert.equal((await GET().json()).configured,false);
  assert.equal((await POST(request({initData:'fake'}))).status,503);
});
test('verifier approves a correct signature and rejects changed identity',async()=>{
  process.env.TELEGRAM_BOT_TOKEN=syntheticToken;
  try {
    const data={auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:42,first_name:'Test'})};
    const check=Object.entries(data).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n');
    const secret=createHmac('sha256','WebAppData').update(syntheticToken).digest();
    const raw=new URLSearchParams({...data,hash:createHmac('sha256',secret).update(check).digest('hex')}).toString();
    const response=await POST(request({initData:raw}));
    assert.equal(response.status,200);assert.deepEqual(await response.json(),{id:42,name:'Test'});
    assert.equal((await POST(request({initData:raw.replace('42','99')}))).status,401);
    assert.equal((await POST(request({initData:'fake'}))).status,401);
  }finally{delete process.env.TELEGRAM_BOT_TOKEN;}
});
