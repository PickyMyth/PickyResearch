import { HttpError } from './validation';
import {problemStatuses,priorities,type ProblemCase} from '../src/problems-model';
const uid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function validateProblem(b:any):ProblemCase {
 if(!b||!uid(b.id)||!Number.isSafeInteger(b.version)||b.version<0||!problemStatuses.includes(b.status)||!priorities.includes(b.priority))throw new HttpError(400,'Invalid problem record.');
 const text=(x:unknown,max=20000)=>{if(typeof x!=='string'||x.length>max)throw new HttpError(400,'Invalid problem text.');return x.trim()};
 const list=(x:unknown,ids=false)=>{if(!Array.isArray(x)||x.length>1000||x.some(v=>ids?!uid(v):typeof v!=='string'||v.length>100))throw new HttpError(400,'Invalid problem links or tags.');return [...new Set(x as string[])];};
 const title=text(b.title,240);if(!title)throw new HttpError(400,'Problem title is required.');
 return {id:b.id,version:b.version,title,status:b.status,priority:b.priority,description:text(b.description),affected:text(b.affected),frequency:text(b.frequency),workarounds:text(b.workarounds),notes:text(b.notes),tags:list(b.tags),businessIds:list(b.businessIds,true),pointIds:list(b.pointIds,true),ideaIds:list(b.ideaIds,true),createdBy:'',updatedBy:'',createdAt:'',updatedAt:''};
}
type Row={id:string;title:string;status:ProblemCase['status'];priority:ProblemCase['priority'];content:string;created_by:string;updated_by:string;created_at:string;updated_at:string;version:number};
export const mapProblem=(r:Row):ProblemCase=>({...JSON.parse(r.content),id:r.id,title:r.title,status:r.status,priority:r.priority,createdBy:r.created_by,updatedBy:r.updated_by,createdAt:r.created_at,updatedAt:r.updated_at,version:r.version});
export async function problemRoutes(req:Request,db:D1Database,user:string,read:()=>Promise<any>){
 const url=new URL(req.url),m=url.pathname.match(/^\/api\/problem-cases\/([a-f0-9-]{36})$/i);
 if(url.pathname==='/api/problem-cases'&&req.method==='GET')return Response.json((await db.prepare('SELECT * FROM problem_cases ORDER BY updated_at DESC').all<Row>()).results.map(mapProblem));
 if(!m)throw new HttpError(404,'Not found.');
 if(req.method==='PUT'){
  const p=validateProblem(await read());if(p.id!==m[1])throw new HttpError(400,'Mismatched ID.');
  const {id,title,status,priority,version,createdAt,updatedAt,createdBy,updatedBy,...content}=p;
  const now=new Date().toISOString();
  const result=version===0?await db.prepare('INSERT INTO problem_cases VALUES(?,?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING').bind(id,title,status,priority,JSON.stringify(content),user,user,now,now).run():await db.prepare('UPDATE problem_cases SET title=?,status=?,priority=?,content=?,updated_by=?,updated_at=?,version=version+1 WHERE id=? AND version=?').bind(title,status,priority,JSON.stringify(content),user,now,id,version).run();
  if(!result.meta.changes)throw new HttpError(409,'This problem changed. Your edits have not overwritten it.');
  return Response.json({id,version:version+1});
 }
 if(req.method==='DELETE'){
  const version=Number(url.searchParams.get('version'));if(!Number.isSafeInteger(version)||version<1)throw new HttpError(400,'Invalid version.');
  const result=await db.prepare('DELETE FROM problem_cases WHERE id=? AND version=?').bind(m[1],version).run();
  if(!result.meta.changes)throw new HttpError(409,'Problem changed or deleted. Refresh and retry.');
  return Response.json({ok:true});
 }
 throw new HttpError(404,'Not found.');
}
