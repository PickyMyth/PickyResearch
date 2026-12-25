import type {RecordData} from './model';
export const problemStatuses=['New','Investigating','Evidence gathered','Needs follow-up','Closed'] as const;
export const priorities=['Unassigned','Low','Medium','High'] as const;
export type ProblemCase={
 id:string;title:string;description:string;affected:string;frequency:string;workarounds:string;notes:string;
 tags:string[];status:typeof problemStatuses[number];priority:typeof priorities[number];businessIds:string[];pointIds:string[];ideaIds:string[];
 createdBy:string;updatedBy:string;createdAt:string;updatedAt:string;version:number
};
export function newProblem():ProblemCase{return {id:crypto.randomUUID(),title:'',description:'',affected:'',frequency:'',workarounds:'',notes:'',tags:[],status:'New',priority:'Unassigned',businessIds:[],pointIds:[],ideaIds:[],createdBy:'',updatedBy:'',createdAt:'',updatedAt:'',version:0};}
export function evidenceFor(p:ProblemCase,records:RecordData[]){
 return records.flatMap(r=>r.points.filter(x=>p.pointIds.includes(x.id)).map(x=>({record:r,point:x})));
}
export function sourceIds(p:ProblemCase,records:RecordData[]){return [...new Set([...p.businessIds.filter(id=>records.some(r=>r.id===id)),...evidenceFor(p,records).map(x=>x.record.id)])];}
// Only linked problem points support recurrence; business links and general observations alone do not.
export function recurring(p:ProblemCase,records:RecordData[]){return new Set(evidenceFor(p,records).filter(x=>x.point.kind==='Problem').map(x=>x.record.id)).size>=2;}
export function problemText(p:ProblemCase,records:RecordData[]){return [p.title,'Status: '+p.status,'Priority: '+p.priority,'Description: '+p.description,'Affected: '+p.affected,'Frequency: '+p.frequency,'Workarounds: '+p.workarounds,'Notes: '+p.notes,'Tags: '+p.tags.join(', '),'Evidence:',...evidenceFor(p,records).map(({record,point})=>'- '+record.name+': '+point.text+' ('+point.source+')')].join('\n')}
