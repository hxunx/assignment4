"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildPlan, validSong } = require("../script.js");

const songs = [
  {id:"r",title:"Ready tune",readiness:"ready",minutes:10},
  {id:"n",title:"Needs rehearsal",readiness:"needs",minutes:25},
  {id:"p",title:"Practicing tune",readiness:"practicing",minutes:20},
  {id:"n2",title:"Second unfinished tune",readiness:"needs",minutes:5}
];

test("priority and equal-readiness ordering", () => {
  const plan = buildPlan(songs,60);
  assert.deepEqual(plan.slots.map(s => s.title), ["Needs rehearsal","Second unfinished tune","Practicing tune","Ready tune"]);
  assert.deepEqual(plan.slots.map(s=>[s.start,s.end]),[[0,25],[25,30],[30,50],[50,60]]);
  assert.equal(plan.used,60);
  assert.equal(plan.spare,0);
});

test("partial and excluded songs are reported under a short budget", () => {
  const plan = buildPlan(songs,32);
  assert.equal(plan.used,32);
  assert.equal(plan.spare,0);
  assert.deepEqual(plan.slots.map(s=>s.minutes),[25,5,2]);
  assert.deepEqual(plan.unallocated,[{title:"Practicing tune",minutes:18},{title:"Ready tune",minutes:10}]);
});

test("extra time is reported as spare", () => {
  const plan = buildPlan(songs,90);
  assert.equal(plan.used,60);
  assert.equal(plan.spare,30);
  assert.deepEqual(plan.unallocated,[]);
});

test("empty setlist",()=>{
  assert.deepEqual(buildPlan([],45),{slots:[],unallocated:[],used:0,spare:45});
});
test("input boundary validation",()=>{
  for(const value of [0,361,-1,2.5,NaN,"20"]) assert.throws(()=>buildPlan(songs,value),RangeError);
  assert.equal(buildPlan(songs,1).used,1);
  assert.equal(buildPlan(songs,360).spare,300);
});
test("source songs are not modified",()=>{
  const before=JSON.stringify(songs);
  buildPlan(songs,37);
  assert.equal(JSON.stringify(songs),before);
});
test("saved data validation rejects invalid entries",()=>{
  assert.equal(validSong(songs[0]),true);
  for(const row of [{...songs[0],title:" "},{...songs[0],minutes:0},{...songs[0],minutes:181},{...songs[0],minutes:3.5},{...songs[0],readiness:"invalid"}]) assert.equal(validSong(row),false);
});
