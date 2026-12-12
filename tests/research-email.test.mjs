import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {checkEmail} from '../src/research/email.ts';
import {submissionAnswers} from '../src/research/state.ts';
import handler from '../api/research.js';
const config=JSON.parse(readFileSync(new URL('../src/research/questionnaire.json',import.meta.url),'utf8'));
const code=readFileSync(new URL('../scripts/GoogleForms.gs',import.meta.url),'utf8');
const base={questionnaireId:config.id,version:config.version,cohort:'sdsu',campaign:'qa-test',submissionId:'12345678-1234-4234-9234-123456789abc',elapsedSeconds:5,answers:submissionAnswers(config.questions,{})};
const ctx=vm.createContext({});vm.runInContext(code,ctx);
test('email check: empty ok, trimmed, malformed rejected',()=>{
  assert.deepEqual(checkEmail('  '),{ok:true,value:''});
  assert.deepEqual(checkEmail(' a@b.co '),{ok:true,value:'a@b.co'});
  for(const bad of ['a','a@b','@b.co','a b@c.co','a@@b.co','x'.repeat(250)+'@b.co'])assert.equal(checkEmail(bad).ok,false,bad);
});
test('Apps Script keeps email as its own field; absent email adds nothing; bad email rejected',()=>{
  assert.ok(ctx.fields_().includes('email'));
  assert.equal(ctx.values_({...base,email:'qa@example.com'}).email,'qa@example.com');
  assert.ok(!('email' in ctx.values_(base)));
  assert.ok(!('email' in ctx.values_({...base,email:''})));
  assert.throws(()=>ctx.values_({...base,email:'nope'}));
  assert.throws(()=>ctx.values_({...base,email:{a:1}}));
});
test('API forwards valid email upstream and refuses malformed email',async()=>{
  const f=globalThis.fetch,u=process.env.NTW_RESEARCH_SCRIPT_URL,s=process.env.NTW_RESEARCH_SCRIPT_SECRET;
  process.env.NTW_RESEARCH_SCRIPT_URL=' "https://script.google.com/macros/s/test/exec"\n';process.env.NTW_RESEARCH_SCRIPT_SECRET='s\n';
  const res=()=>({code:0,data:null,setHeader(){},status(n){this.code=n;return this},json(v){this.data=v;return this}});
  const req=b=>({method:'POST',headers:{'content-type':'application/json',host:'p.example.com','x-forwarded-for':'9.9.9.9'},body:b});
  try{
    let sent;globalThis.fetch=async(url,o)=>{sent={url,body:JSON.parse(o.body)};return {ok:true,json:async()=>({ok:true,receiptId:'r'})}};
    let r=res();await handler(req({...base,email:'qa@example.com'}),r);assert.equal(r.code,200);assert.equal(sent.body.payload.email,'qa@example.com');assert.equal(sent.url,'https://script.google.com/macros/s/test/exec');assert.equal(sent.body.secret,'s');
    r=res();await handler(req({...base,email:'bad'}),r);assert.equal(r.code,400);
    delete process.env.NTW_RESEARCH_SCRIPT_URL;r=res();await handler(req(base),r);assert.equal(r.code,503);assert.equal(r.data.reason,'missing_url');
    process.env.NTW_RESEARCH_SCRIPT_URL='https://script.google.com/a/macros/x.edu/s/abc/exec';r=res();await handler(req(base),r);assert.equal(r.data.reason,'bad_url_format');
    assert.ok(!JSON.stringify(r.data).includes('x.edu'));
  }finally{globalThis.fetch=f;for(const [k,v] of [['NTW_RESEARCH_SCRIPT_URL',u],['NTW_RESEARCH_SCRIPT_SECRET',s]]){if(v===undefined)delete process.env[k];else process.env[k]=v}}
});
