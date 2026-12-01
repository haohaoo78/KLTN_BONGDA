import { apiFetch } from "./client";
export type DemoTimeAction="ENABLE"|"DISABLE"|"LINEUP"|"PREMATCH"|"KICKOFF"|"ADVANCE_MINUTE"|"PERIOD_END"|"HALF_TIME_END"|"COMPLAINT_END"|"APPEAL_END";
export type DemoTimeWorkspace={available:boolean;enabled?:boolean;used?:boolean;revision?:number;effectiveNow?:string;realNow?:string;actions?:Record<string,string>;deadlines?:Record<string,{allowed:boolean;reason?:string}>;notificationFailures?:string[]};
export const getDemoTime=(matchId:string,complaintId?:string)=>apiFetch<DemoTimeWorkspace>(`/matches/${matchId}/demo-time${complaintId?`?complaintId=${encodeURIComponent(complaintId)}`:""}`);
export const changeDemoTime=(matchId:string,action:DemoTimeAction,expectedRevision:number,expectedClockVersion:number,complaintId?:string)=>apiFetch<DemoTimeWorkspace>(`/matches/${matchId}/demo-time`,{method:"POST",body:JSON.stringify({action,expectedRevision,expectedClockVersion,complaintId})});
