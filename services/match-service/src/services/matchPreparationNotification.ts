import { config } from "../config";
import { readOperationSchedule } from "../scheduling/repositories/matchOperationReadinessRepository";

/** Send in-app preparation updates to the captains of the affected teams. */
export async function notifyMatchCaptains(teamIds: string[], matchId: string, tournamentId: string, title: string, body: string, eventKey: string): Promise<string[]> {
  const failures: string[] = [];
  for (const teamId of [...new Set(teamIds.filter(Boolean))]) {
    try {
      const recipient = await fetch(new URL(`/internal/teams/${encodeURIComponent(teamId)}/captain-notification-recipient`, config.organizationServiceUrl), {
        headers: { "x-gateway-internal-key": config.internalApiKey }, signal: AbortSignal.timeout(5000),
      });
      if (!recipient.ok) throw new Error("Recipient lookup failed");
      const { userId } = await recipient.json() as { userId?: string | null };
      if (!userId) throw new Error("Captain not found");
      const response = await fetch(new URL("/internal/notifications", config.notificationServiceUrl), {
        method: "POST", headers: { "content-type": "application/json", "x-internal-api-key": config.internalApiKey },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ userId, type: "SYSTEM", title, body,
          data: { category: "MATCH_PREPARATION", matchId, tournamentId, teamId },
          idempotencyKey: `match-preparation:${eventKey}:${teamId}` }),
      });
      if (!response.ok) throw new Error("Notification delivery failed");
    } catch { failures.push(teamId); }
  }
  return failures;
}
export async function notifyMatchReferees(matchId:string,tournamentId:string,title:string,body:string,eventKey:string):Promise<string[]>{
 const operation=await readOperationSchedule(matchId);
 const failures:string[]=[];
 for(const userId of [...new Set(operation?.crew.map(member=>member.refereeId)??[])]){
  try{
   const response=await fetch(new URL("/internal/notifications",config.notificationServiceUrl),{
    method:"POST",headers:{"content-type":"application/json","x-internal-api-key":config.internalApiKey},signal:AbortSignal.timeout(5000),
    body:JSON.stringify({userId,type:"SYSTEM",title,body,data:{category:"MATCH_PREPARATION",matchId,tournamentId},idempotencyKey:`match-preparation:${eventKey}:${userId}`})
   });
   if(!response.ok)throw new Error("Notification delivery failed");
  }catch{failures.push(userId);}
 }
 return failures;
}
