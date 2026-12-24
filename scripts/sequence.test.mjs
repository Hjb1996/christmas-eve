import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sequence,stops,timing} from '../src/sequence.mjs'

test('All nine photos wait for a full flight and burst, then hold for two seconds',()=>{
  const seq=new Sequence()
  const pictures=[]
  let u=0
  const stages=stops.map(()=>({guide:0,flight:0,burst:0,open:0,hold:0}))
  for(let i=0;i<6000&&!seq.done;i++){
    const frame=seq.frame
    stages[seq.index][frame.phase]++
    assert.ok(frame.u>=u-1e-8)
    u=frame.u
    if(frame.phase==='flight'||frame.phase==='burst')assert.notEqual(seq.shown,seq.index)
    if(frame.phase==='hold')assert.equal(frame.open,1)
    const previous=seq.shown
    seq.advance(1/60)
    if(seq.shown!==previous){
      assert.equal(seq.frame.phase,'open')
      assert.equal(seq.frame.flight,1)
      assert.ok(seq.frame.burstAge>=.85)
      assert.ok(Math.abs(stops[seq.shown]-seq.frame.u)<1e-8)
      pictures.push(seq.shown)
    }
  }
  assert.equal(seq.done,true)
  assert.deepEqual(pictures,[0,1,2,3,4,5,6,7,8])
  assert.equal(timing.hold,2)
  assert.ok(timing.flight>=1.8)
  for(const stagesForPhoto of stages){
    for(const [phase,frames] of Object.entries(stagesForPhoto)){
      assert.ok(Math.abs(frames-timing[phase]*60)<=1.01,phase+' '+frames)
    }
  }
})

test('Tapping a tree thumbnail replays the launch and pauses on the selected photo',()=>{
  const seq=new Sequence()
  seq.select(6,true)
  assert.equal(seq.frame.phase,'flight')
  for(let i=0;i<10;i++)seq.advance(.1)
  seq.paused=true
  const midway=seq.frame
  seq.advance(2)
  assert.deepEqual(seq.frame,midway)
  seq.paused=false
  for(let i=0;i<40;i++)seq.advance(.1)
  assert.equal(seq.paused,true)
  assert.equal(seq.shown,6)
  assert.equal(seq.frame.phase,'hold')
  seq.paused=false
  for(let i=0;i<21;i++)seq.advance(.1)
  assert.equal(seq.index,7)
  assert.equal(seq.frame.phase,'guide')
})

test('Arrows jump directly and large frame gaps never skip a photo',()=>{
 const seq=new Sequence()
 seq.advance(10)
 assert.equal(seq.shown,-1)
 seq.select(-1)
 assert.equal(seq.shown,8)
 seq.select(9)
 assert.equal(seq.shown,0)
 assert.equal(seq.paused,true)
 assert.equal(seq.frame.phase,'hold')
})
test('Reduced motion mode shows the photos without waiting for hidden animation',()=>{
 const seq=new Sequence(true)
 seq.advance(.02)
 assert.equal(seq.shown,0)
 for(let i=0;i<20;i++)seq.advance(.1)
 assert.equal(seq.shown,1)
 seq.select(2,true)
 assert.equal(seq.shown,2)
 assert.equal(seq.frame.phase,'hold')
})
