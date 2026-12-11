import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const config=JSON.parse(readFileSync(new URL('src/research/questionnaire.json',root),'utf8'));
const all=config.questions.flatMap(q=>[q,...q.followups]);
test('20 main questions, 35 optional followups, unique IDs and existing image files',()=>{
  assert.equal(config.questions.length,20);assert.equal(all.length,55);assert.equal(new Set(all.map(q=>q.id)).size,55);
  assert.equal(readdirSync(new URL('public/research/assets/',root)).filter(x=>x.endsWith('.webp')).length,91);
  for(const q of all){assert.equal(q.optional,true);assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);assert.equal(q.rankable,q.type==='multi');for(const image of [q.image,...q.options.map(o=>o.image)].filter(Boolean))assert.ok(existsSync(new URL('public'+image,root)),image);}
});
test('predicate dependencies point only to earlier known questions and valid option IDs',()=>{
  const seen=new Map();
  function check(r){if(!r||r.op==='always')return;if(r.op==='all'){r.rules.forEach(check);return;}assert.ok(['any','someExcept','answeredWithout','without'].includes(r.op));const opts=seen.get(r.questionId);assert.ok(opts,r.questionId);for(const id of r.ids)assert.ok(opts.has(id),r.questionId+': '+id);}
  for(const q of all){check(q.showWhen);for(const o of q.options)check(o.showWhen);seen.set(q.id,new Set(q.options.map(o=>o.id)));}
});
test('Apps Script contract matches client config',()=>{
  const source=readFileSync(new URL('scripts/GoogleForms.gs',root),'utf8');
  const actual=JSON.parse(source.split('\n')[1].slice('const CONTRACT = '.length,-1));
  assert.equal(actual.id,config.id);assert.equal(actual.version,config.version);assert.equal(actual.questions.length,55);
  for(const [i,q] of all.entries()){const s=actual.questions[i];assert.equal(s.id,q.id);assert.equal(s.type,q.type);assert.equal(s.rankable,q.rankable);assert.deepEqual(s.showWhen??undefined,q.showWhen);assert.deepEqual(s.options,q.options.map(({id,label,exclusive,showWhen})=>({id,label,...(exclusive?{exclusive}:{}),...(showWhen?{showWhen}:{})})));}
});
