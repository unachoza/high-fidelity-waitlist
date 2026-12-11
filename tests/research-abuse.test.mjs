import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {submissionAnswers} from '../src/research/state.ts';
import handler from '../api/research.js';
const config=JSON.parse(readFileSync(new URL('../src/research/questionnaire.json',import.meta.url),'utf8'));
const code=readFileSync(new URL('../scripts/GoogleForms.gs',import.meta.url),'utf8');
const payload={questionnaireId:config.id,version:config.version,cohort:'sdsu',campaign:'qa-test',submissionId:'12345678-1234-4234-9234-123456789abc',elapsedSeconds:2,answers:submissionAnswers(config.questions,{}),website:''};
const res=()=>({code:0,data:null,setHeader(){},status(n){this.code=n;return this},json(v){this.data=v;return this}});
const mkReq=(body,ip)=>({method:'POST',headers:{'content-type':'application/json',host:'p.example.com',origin:'https://p.example.com','x-forwarded-for':ip},body});
function withEnv(fn){return async()=>{const f=globalThis.fetch,u=process.env.NTW_RESEARCH_SCRIPT_URL,s=process.env.NTW_RESEARCH_SCRIPT_SECRET;process.env.NTW_RESEARCH_SCRIPT_URL='https://script.google.com/macros/s/test/exec';process.env.NTW_RESEARCH_SCRIPT_SECRET='s';try{await fn()}finally{globalThis.fetch=f;if(u===undefined)delete process.env.NTW_RESEARCH_SCRIPT_URL;else process.env.NTW_RESEARCH_SCRIPT_URL=u;if(s===undefined)delete process.env.NTW_RESEARCH_SCRIPT_SECRET;else process.env.NTW_RESEARCH_SCRIPT_SECRET=s}}}
test('honeypot filled is refused and never forwarded',withEnv(async()=>{let calls=0;globalThis.fetch=async()=>{calls++;return {ok:true,json:async()=>({ok:true,receiptId:'r'})}};const r=res();await handler(mkReq({...payload,website:'http://spam'},'1.1.1.1'),r);assert.equal(r.code,400);assert.equal(calls,0)}));
test('empty honeypot passes, is stripped upstream; instant completion is not blocked',withEnv(async()=>{let sent;globalThis.fetch=async(_u,o)=>{sent=JSON.parse(o.body);return {ok:true,json:async()=>({ok:true,receiptId:'r'})}};const r=res();await handler(mkReq(payload,'2.2.2.2'),r);assert.equal(r.code,200);assert.ok(!('website' in sent.payload));assert.equal(sent.payload.elapsedSeconds,2)}));
test('per-IP limit returns 429 only after 30 requests; other IPs unaffected',withEnv(async()=>{globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,receiptId:'r'})});let r;for(let i=0;i<30;i++){r=res();await handler(mkReq(payload,'3.3.3.3'),r);assert.equal(r.code,200)}r=res();await handler(mkReq(payload,'3.3.3.3'),r);assert.equal(r.code,429);r=res();await handler(mkReq(payload,'4.4.4.4'),r);assert.equal(r.code,200)}));
test('upstream limit reason maps to 429',withEnv(async()=>{globalThis.fetch=async()=>({ok:true,json:async()=>({ok:false,reason:'limit'})});const r=res();await handler(mkReq(payload,'5.5.5.5'),r);assert.equal(r.code,429)}));
function appsScript(props,existing){
  const store={...props};const saved=[];
  const item={createResponse:v=>({v})};
  const form={getItemById:()=>({asParagraphTextItem:()=>item,}),getResponses:()=>existing,createResponse:()=>({withItemResponse(){return this},submit:()=>{saved.push(1);return {getId:()=>'new'}}})};
  const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>store[k]??null,setProperties:o=>Object.assign(store,o)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},FormApp:{openById:()=>form},ContentService:{createTextOutput:t=>({t,setMimeType(){return this}}),MimeType:{JSON:'json'}}});
  vm.runInContext(code,ctx);
  const map={};ctx.fields_().forEach((f,i)=>map[f]=String(i+1));store.FIELD_MAP=JSON.stringify(map);store.FORM_ID='f';store.RESEARCH_SECRET='s';
  return {ctx,saved,store,post:p=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({secret:'s',payload:p})}}).t)};
}
test('Apps Script rejects a filled honeypot',()=>{const a=appsScript({}, []);assert.equal(a.post({...payload,website:'x'}).ok,false);assert.equal(a.saved.length,0)});
test('Apps Script hourly cap blocks new but not retries of saved submissions',()=>{
  const old={getResponseForItem:()=>({getResponse:()=>payload.submissionId}),getId:()=>'old'};
  let a=appsScript({HOURLY_CAP:'1',RATE_WINDOW_START:String(Date.now()),RATE_COUNT:'1'},[]);
  const r=a.post({...payload,submissionId:'aaaaaaaa-1234-4234-9234-123456789abc'});assert.equal(r.ok,false);assert.equal(r.reason,'limit');assert.equal(a.saved.length,0);
  a=appsScript({HOURLY_CAP:'1',RATE_WINDOW_START:String(Date.now()),RATE_COUNT:'1'},[old]);
  const d=a.post(payload);assert.equal(d.ok,true);assert.equal(d.receiptId,'old');
  a=appsScript({HOURLY_CAP:'1',RATE_WINDOW_START:String(Date.now()-3700000),RATE_COUNT:'1'},[]);
  assert.equal(a.post(payload).ok,true);assert.equal(a.saved.length,1);
  a=appsScript({TOTAL_CAP:'1'},[{getResponseForItem:()=>null,getId:()=>'x'}]);assert.equal(a.post(payload).reason,'limit');
});
