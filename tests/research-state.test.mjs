import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blankAnswer, toggleOption, toggleRank, moveRank, prune, submissionAnswers, visibleFollowups, visibleOptions } from '../src/research/state.ts';
const { questions } = JSON.parse(readFileSync(new URL('../src/research/questionnaire.json',import.meta.url),'utf8'));
const all = questions.flatMap(q=>[q,...q.followups]);
const q = id=>all.find(x=>x.id===id);
const answer = (...ids)=>({...blankAnswer(),selectedOptionIds:ids,status:'done'});
const skip = ()=>({...blankAnswer(),status:'skipped'});
const pick = (id,a,opt)=>toggleOption(q(id),a,q(id).options.find(o=>o.id===opt));
test('select first, rank only on deliberate action, allow every selected choice',()=>{
  const target=q('style-science'); let a=blankAnswer();
  for(const o of target.options.filter(x=>!x.exclusive)) a=toggleOption(target,a,o);
  assert.equal(a.selectedOptionIds.length,15); assert.deepEqual(a.rankedOptionIds,[]);
  for(const id of a.selectedOptionIds) a=toggleRank(target,a,id);
  assert.equal(a.rankedOptionIds.length,15);
  const first=a.rankedOptionIds[0],second=a.rankedOptionIds[1];
  a=moveRank(a,0,1); assert.deepEqual(a.rankedOptionIds.slice(0,2),[second,first]);
  a=pick('style-science',a,first); assert.ok(!a.rankedOptionIds.includes(first));
  a=pick('style-science',a,'none-of-these'); assert.deepEqual(a.selectedOptionIds,['none-of-these']); assert.deepEqual(a.rankedOptionIds,[]);
  a=pick('style-science',a,first); assert.deepEqual(a.selectedOptionIds,[first]); assert.deepEqual(a.rankedOptionIds,[]);
});
test('rank removal does not remove selection; no automatic rank for new option',()=>{
  let a=answer('tiktok','pinterest','instagram');
  a=toggleRank(q('inspiration'),a,'instagram'); a=toggleRank(q('inspiration'),a,'tiktok');
  a=toggleRank(q('inspiration'),a,'instagram'); assert.deepEqual(a.rankedOptionIds,['tiktok']); assert.equal(a.selectedOptionIds.length,3);
  a=pick('inspiration',a,'friends'); assert.deepEqual(a.rankedOptionIds,['tiktok']);
});
test('changing parent to Never clears hidden children and completion status',()=>{
  let a={sharing:answer('weekly'),'share-friction':answer('lost-items'),'shared-items':skip()};
  assert.equal(visibleFollowups(q('sharing'),a).length,5);
  a=prune(questions,{...a,sharing:answer('never')});
  assert.deepEqual(Object.keys(a),['sharing']);
  assert.equal(visibleFollowups(q('sharing'),a).length,0);
});
test('nested return branch and rank pruning',()=>{
  const a={'returns':answer('i-return-purchases-occasionally'),'return-friction':answer('forgetting-the-deadline','losing-the-receipt'),'missed-deadlines':answer('once')};
  assert.ok(prune(questions,a)['missed-deadlines']);
  assert.ok(!prune(questions,{...a,'return-friction':answer('losing-the-receipt')})['missed-deadlines']);
});
test('photo frequency Never prunes incompatible photo choices; not applicable remains',()=>{
  let a={'photo-frequency':answer('daily-or-almost-daily'),'photo-use':answer('keep-them-in-my-camera-roll'),'photo-organization':answer('probably')};
  a=prune(questions,{...a,'photo-frequency':answer('never')});
  assert.deepEqual(visibleOptions(q('photo-use'),a).map(o=>o.id),['i-don-t-take-outfit-photos']);
  assert.ok(!a['photo-use']&&!a['photo-organization']);
  a=prune(questions,{...a,'photo-use':answer('i-don-t-take-outfit-photos')}); assert.ok(a['photo-use']);
});
test('no wear logging and no closet setup suppress related followups',()=>{
  const a=prune(questions,{'wear-motivation':answer('nothing-i-wouldn-t-want-to-log-outfits'),'wear-frequency':answer('daily'),'wardrobe-build':answer('i-wouldn-t-want-to-build-a-digital-wardrobe'),'setup-time':answer('5-10-minutes')});
  assert.ok(!a['wear-frequency']&&!a['setup-time']);
  const b=prune(questions,{'wear-motivation':answer('remembering-outfits-i-loved'),'wear-frequency':answer('never'),'wear-method':answer('take-an-outfit-photo'),'wear-reminder':answer('after-getting-dressed')});
  assert.ok(!b['wear-method']&&!b['wear-reminder']);
});
test('conditional inspiration, explicit skip vs No, text draft preservation',()=>{
  const a=prune(questions,{'inspiration':answer('tiktok'),'inspiration-save':answer('i-don-t-save-it'),'inspiration-recreate':answer('often'),'current-system':answer('digital-closet-or-outfit-app'),'app-feedback':{...blankAnswer(),text:'  My draft  '},events:skip(),'photo-frequency':answer('never')});
  assert.ok(!a['inspiration-recreate']); assert.equal(a['app-feedback'].text,'  My draft  ');
  const out=submissionAnswers(questions,a); assert.equal(out['app-feedback'].text,'My draft'); assert.equal(out['app-feedback'].status,'done'); assert.equal(out.events.status,'skipped'); assert.equal(out['photo-frequency'].status,'done');
});
test('invalid rank duplicates and hidden values are sanitized',()=>{
  const a=prune(questions,{inspiration:{...answer('tiktok','pinterest','pinterest'),rankedOptionIds:['tiktok','tiktok','not-a-choice','pinterest']},'share-friction':answer('lost-items')});
  assert.deepEqual(a.inspiration.selectedOptionIds,['tiktok','pinterest']); assert.deepEqual(a.inspiration.rankedOptionIds,['tiktok','pinterest']); assert.ok(!a['share-friction']);
});
