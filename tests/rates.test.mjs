import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRates} from '../api/rates.js';
test('reference rates parse nominal and decimal comma, reject missing rates',()=>{
 const xml='<ValCurs Date="20.12.2026"><Valute><CharCode>USD</CharCode><Nominal>1</Nominal><Value>100,25</Value></Valute><Valute><CharCode>EUR</CharCode><Nominal>10</Nominal><Value>1100,00</Value></Valute></ValCurs>';
 assert.deepEqual(parseRates(xml),{date:'2026-12-20',source:'Банк России',rubPerUnit:{RUB:1,USD:100.25,EUR:110}});
 assert.throws(()=>parseRates('<ValCurs Date="20.12.2026"/>'));
});
