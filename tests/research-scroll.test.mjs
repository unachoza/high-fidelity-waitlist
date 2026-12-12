import test from 'node:test';
import assert from 'node:assert/strict';
import {scrollTargetTop,newlyRevealed,scrollElementToTop,prefersReducedMotion,SCROLL_TOP_GAP} from '../src/research/scroll.ts';
function fakeWindow(reduced,scrollY=500){const calls=[];globalThis.window={scrollY,scrollTo:o=>calls.push(o),matchMedia:()=>({matches:reduced})};return calls}
test('scroll target is element document position minus a small gap, never negative',()=>{
  assert.equal(scrollTargetTop(300,500),800-SCROLL_TOP_GAP);
  assert.equal(scrollTargetTop(-200,100),0);
  assert.equal(scrollTargetTop(0,0,0),0);
});
test('same progress position regardless of current scroll (long to short, short to long)',()=>{
  // viewport-relative top = docTop - scrollY, so result depends only on docTop
  for(const y of [0,40,900,3000])assert.equal(scrollTargetTop(220-y,y),220-SCROLL_TOP_GAP);
});
test('newlyRevealed returns only new ids, in order; unchanged or removed ids trigger nothing',()=>{
  assert.deepEqual(newlyRevealed([],['a','b']),['a','b']);
  assert.deepEqual(newlyRevealed(['a'],['a','b','c']),['b','c']);
  assert.deepEqual(newlyRevealed(['a','b'],['a','b']),[]);
  assert.deepEqual(newlyRevealed(['a','b'],['a']),[]);
});
test('scrollElementToTop is instant by default, smooth only when allowed, instant under reduced motion',()=>{
  const el={getBoundingClientRect:()=>({top:100})};
  let calls=fakeWindow(false);scrollElementToTop(el);assert.deepEqual(calls[0],{top:600-SCROLL_TOP_GAP,behavior:'instant'});
  calls=fakeWindow(false);scrollElementToTop(el,'smooth');assert.equal(calls[0].behavior,'smooth');
  calls=fakeWindow(true);scrollElementToTop(el,'smooth');assert.equal(calls[0].behavior,'instant');
  assert.equal(prefersReducedMotion(),true);
  delete globalThis.window;
});
test('short pages are padded so the target can reach the top; never negative',async()=>{
  const {minHeightForTop}=await import('../src/research/scroll.ts');
  assert.equal(minHeightForTop(174,0,812),986);
  assert.equal(minHeightForTop(174,100,812),886);
  assert.equal(minHeightForTop(-5000,0,0),0);
});
