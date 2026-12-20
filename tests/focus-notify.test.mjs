import test from 'node:test';
import assert from 'node:assert/strict';
import {POST} from '../api/focus-notify.js';
test('focus notification requires secret and sends only a focus message',async()=>{
 process.env.RHYTM_FOCUS_DISPATCH_SECRET='test-only';process.env.TELEGRAM_BOT_TOKEN='synthetic';
 const request=(secret)=>new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer '+secret},body:JSON.stringify({chat_id:42,session_id:'11111111-1111-4111-8111-111111111111'})});
 assert.equal((await POST(request('wrong'))).status,403);
 const original=globalThis.fetch;let sent;
 try{globalThis.fetch=async(url,options)=>{sent=JSON.parse(options.body);return new Response('{}')};assert.equal((await POST(request('test-only'))).status,200);assert.equal(sent.chat_id,42);assert.match(sent.text,/Фокус завершён/)}finally{globalThis.fetch=original;delete process.env.RHYTM_FOCUS_DISPATCH_SECRET;delete process.env.TELEGRAM_BOT_TOKEN}
});
