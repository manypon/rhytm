import test from 'node:test';
import assert from 'node:assert/strict';
import {GET,POST} from '../api/telegram-webhook.js';
test('webhook rejects unsigned and handles private start with app button',async()=>{
  process.env.TELEGRAM_BOT_TOKEN='123:synthetic-test-secret';
  process.env.TELEGRAM_WEBHOOK_SECRET='synthetic_webhook_key';
  let sent;
  const previous=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{sent=JSON.parse(options.body);return Response.json({ok:true});};
  const make=(secret,type='private',text='/start')=>new Request('https://example.test/api/telegram-webhook',{method:'POST',headers:{'x-telegram-bot-api-secret-token':secret,'Content-Type':'application/json'},body:JSON.stringify({message:{chat:{type,id:42},text}})});
  try{
    assert.equal((await GET().json()).configured,true);
    assert.equal((await POST(make('wrong'))).status,403);
    assert.equal(sent,undefined);
    assert.equal((await POST(make('synthetic_webhook_key','group'))).status,200);
    assert.equal(sent,undefined);
    assert.equal((await POST(make('synthetic_webhook_key'))).status,200);
    assert.equal(sent.chat_id,42);
    assert.equal(sent.reply_markup.inline_keyboard[0][0].web_app.url,'https://rhytm-blue.vercel.app/');
  }finally{globalThis.fetch=previous;delete process.env.TELEGRAM_BOT_TOKEN;delete process.env.TELEGRAM_WEBHOOK_SECRET;}
});
