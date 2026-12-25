import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/problems-model';export * from './worker/problems';export * from './worker/ai';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
test('Recurrence uses actual problem evidence from distinct sources and validation rejects invalid cases',()=>{
 const c=m.newProblem();c.title='Test';const first={id:crypto.randomUUID(),name:'Test 1',points:[{id:crypto.randomUUID(),kind:'Problem',source:'Reported',text:'Issue',tags:[]}]};const second={id:crypto.randomUUID(),name:'Test 2',points:[{id:crypto.randomUUID(),kind:'Personal observation',source:'Observed',text:'Note',tags:[]}]};
 c.businessIds=[first.id,second.id];c.pointIds=[first.points[0].id,second.points[0].id];assert.equal(m.recurring(c,[first,second]),false);second.points[0].kind='Problem';assert.equal(m.recurring(c,[first,second]),true);
 assert.equal(m.recurring(c,[first]),false);assert.deepEqual(m.validateProblem(c).pointIds,c.pointIds);
 assert.throws(()=>m.validateProblem({...c,title:''}),/title/);
 const r=m.summaryInput({records:[first,second],ideas:[],problems:[c]},'problems',[]);
 assert.deepEqual(r.sourceIds,[c.id]);assert.match(r.input,/Test 1/);
 assert.throws(()=>m.summaryInput({records:[first],ideas:[],problems:[c]},'problems',[]),/at least two/);
});
test('Fixed endpoints and provider errors are isolated from credentials',async()=>{
 const req=new Request('http://localhost/api/ai/test');
 assert.equal(m.providerBase('nara',{},req),'https://router.bynara.id/v1');
 assert.equal(m.providerBase('free',{LOCAL_PROFILES:'true'},req),'http://127.0.0.1:3001/v1');
 assert.throws(()=>m.providerBase('free',{LOCAL_PROFILES:'true'},new Request('https://fieldwork.example/api/ai/test')),/HTTPS/);
 assert.throws(()=>m.providerBase('openai',{},req),/Select NaraRouter/);
 assert.throws(()=>m.providerBase('free',{FREELLM_BASE_URL:'http://example.com/v1'},req),/approved HTTPS/);
 await assert.rejects(()=>m.providerRequest('https://router.bynara.id/v1','test-secret','/models',undefined,async()=>Response.json({error:'test-secret'},{status:401})),e=>/authentication/.test(e.message)&&!e.message.includes('test-secret'));
 await assert.rejects(()=>m.providerRequest('https://router.bynara.id/v1','test-secret','/models',undefined,async()=>Response.json({error:'test-secret'},{status:429})),/quota/);
});

test('Fictional import includes two valid records and a linked recurring case', async () => {
  const {readFile} = await import('node:fs/promises');
  const data = JSON.parse(await readFile('examples/fictional-workspace.json','utf8'));
  assert.equal(data.format, 'fieldwork-v1');
  const validation = await build({entryPoints:['worker/validation.ts'],bundle:true,format:'esm',write:false});
  const {validateRecord} = await import('data:text/javascript;base64,'+Buffer.from(validation.outputFiles[0].text).toString('base64'));
  const records = data.records.map(validateRecord);
  const problem = m.validateProblem(data.problems[0]);
  assert.equal(records.length,2);
  assert.equal(m.recurring(problem,records),true);
  assert.equal(m.recurring(problem,records.slice(0,1)),false);
});
