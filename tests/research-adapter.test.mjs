import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {blankAnswer,submissionAnswers} from '../src/research/state.ts';
import handler from '../api/research.js';
const config=JSON.parse(readFileSync(new URL('../src/research/questionnaire.json',import.meta.url),'utf8'));
const code=readFileSync(new URL('../scripts/GoogleForms.gs',import.meta.url),'utf8');
const answer=(...ids)=>({...blankAnswer(),selectedOptionIds:ids,status:'done'});
const payload={questionnaireId:config.id,version:config.version,cohort:'sdsu',campaign:'qa-test',submissionId:'12345678-1234-4234-9234-123456789abc',elapsedSeconds:15,answers:submissionAnswers(config.questions,{'style-science':{...answer('my-wardrobe-favorites','my-color-dna'),rankedOptionIds:['my-color-dna']},'eddie-finale':{...blankAnswer(),text:'Test only'},events:{...blankAnswer(),status:'skipped'}})};
const ctx=vm.createContext({});vm.runInContext(code,ctx);
test('Google contract serializes selected and ranked IDs separately and preserves skip',()=>{
  const out=ctx.values_(payload);assert.equal(out['style-science__selected'],'["my-wardrobe-favorites","my-color-dna"]');assert.equal(out['style-science__ranked'],'["my-color-dna"]');assert.equal(out.events__status,'skipped');assert.equal(out['eddie-finale__text'],'Test only');
});
test('Google contract rejects invalid rank, hidden branches, wrong version',()=>{
  assert.throws(()=>ctx.values_({...payload,version:'wrong'}));
  assert.throws(()=>ctx.values_({...payload,answers:{...payload.answers,'share-friction':answer('lost-items')}}));
  assert.throws(()=>ctx.values_({...payload,answers:{...payload.answers,'style-science':{...payload.answers['style-science'],rankedOptionIds:['bad']}}}));
});
test('Vercel adapter refuses unconfigured requests and opaque/unconfirmed results; success needs receipt',async()=>{
  const oldFetch=globalThis.fetch;const prevUrl=process.env.NTW_RESEARCH_SCRIPT_URL,prevSecret=process.env.NTW_RESEARCH_SCRIPT_SECRET;
  function response(){return {code:0,data:null,setHeader(){},status(n){this.code=n;return this},json(v){this.data=v;return this}};}
  const req={method:'POST',headers:{'content-type':'application/json',host:'preview.example.com',origin:'https://preview.example.com'},body:payload};
  try{
    delete process.env.NTW_RESEARCH_SCRIPT_URL;delete process.env.NTW_RESEARCH_SCRIPT_SECRET;let res=response();await handler(req,res);assert.equal(res.code,503);
    process.env.NTW_RESEARCH_SCRIPT_URL='https://script.google.com/macros/s/test/exec';process.env.NTW_RESEARCH_SCRIPT_SECRET='server-only';
    globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true})});res=response();await handler(req,res);assert.equal(res.code,502);
    globalThis.fetch=async(_url,opts)=>{assert.equal(JSON.parse(opts.body).secret,'server-only');return {ok:true,json:async()=>({ok:true,receiptId:'test-receipt'})}};res=response();await handler(req,res);assert.equal(res.code,200);assert.equal(res.data.receiptId,'test-receipt');
    res=response();await handler({...req,headers:{...req.headers,origin:'https://elsewhere.example'}},res);assert.equal(res.code,403);
  }finally{globalThis.fetch=oldFetch;if(prevUrl===undefined)delete process.env.NTW_RESEARCH_SCRIPT_URL;else process.env.NTW_RESEARCH_SCRIPT_URL=prevUrl;if(prevSecret===undefined)delete process.env.NTW_RESEARCH_SCRIPT_SECRET;else process.env.NTW_RESEARCH_SCRIPT_SECRET=prevSecret;}
});
