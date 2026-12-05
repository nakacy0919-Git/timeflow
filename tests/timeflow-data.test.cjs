'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function runtime(){
  const sandbox={Intl,Date,console,localStorage:{getItem:()=>null,setItem:()=>{}},document:{querySelector:()=>null}};
  vm.createContext(sandbox);
  vm.runInContext(source.slice(0,source.indexOf('$("#file").onchange=')),sandbox);
  return code=>vm.runInContext(code,sandbox);
}
test('unverified candidates remain separate from confirmed free slots',()=>{
  const run=runtime();
  run('data=normalize({teachers:[{id:"a",name:"Example",slots:{"0-1":{guess:"free"},"5-3":{guess:"free"}}},{id:"b",name:"Example 2",slots:{"0-1":{guess:"busy"}}}],state:{verified:{b:true},status:{b:{"0-1":"busy"}}}})');
  assert.equal(run('counts("0-1").free'),0);
  assert.equal(run('counts("0-1").candidate'),1);
  assert.equal(run('counts("0-1").busy'),1);
  assert.equal(run('initialFilter()'),'candidate');
  assert.equal(run('validKey("5-3")'),false);
  run('data.state.verified.a=true;data.state.status.a={"0-1":"free"}');
  assert.equal(run('counts("0-1").free'),1);
  assert.equal(run('initialFilter()'),'free');
});
test('excluded teachers and invalid links are not included',()=>{
  const run=runtime();
  run('data=normalize({teachers:[{id:"a",name:"Example",slots:{"0-1":{guess:"free"}}}],state:{excluded:{a:true}},lessons:[{classId:"1-1",day:0,period:1,subject:"Math",teacherId:"missing",teacherName:"Example"}]})');
  assert.equal(run('counts("0-1").candidate'),0);
  assert.equal(run('data.lessons[0].teacherId'),'');
  assert.equal(run('data.lessons[0].subjectStatus'),'candidate');
  assert.equal(run('allSlotKeys().length'),32);
});
test('teacher weekly schedule distinguishes candidates, confirmation and linked lessons',()=>{
  const run=runtime();
  run('data=normalize({teachers:[{id:"a",name:"Example",slots:{"0-1":{guess:"free"},"0-2":{guess:"busy"}}},{id:"b",name:"Example",slots:{}}],lessons:[{classId:"1-1",day:0,period:2,subject:"English",teacherName:"Example",teacherId:"a"},{classId:"2-1",day:0,period:1,subject:"Math",teacherName:"Example",teacherId:"a"},{classId:"3-1",day:0,period:2,subject:"History",teacherName:"Example",teacherId:"b"}]})');
  assert.equal(run('teacherWeek(data.teachers[0]).length'),32);
  assert.equal(run('teacherWeek(data.teachers[0])[0].conflict'),true);
  assert.equal(run('teacherWeek(data.teachers[0])[1].lessons.length'),1);
  assert.equal(run('teacherWeek(data.teachers[0])[1].lessons[0].subject'),'English');
  assert.equal(run('teacherWeek(data.teachers[0])[1].state'),'unknown');
  assert.equal(run('teacherWeek(data.teachers[0])[2].candidate'),'unknown');
  run('data.state.verified.a=true;data.state.status.a={"0-2":"busy"}');
  assert.equal(run('teacherWeek(data.teachers[0])[1].state'),'busy');
});
