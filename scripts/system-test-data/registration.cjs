"use strict";
const meta=(ctx,t,p,i)=>({playerId:p.id,competitionRole:ctx.manifest.accounts.find(a=>a.key===p.accountKey).roles.includes("TEAM_CAPTAIN")?"PLAYING_CAPTAIN":"PLAYER",lineupRole:i<t.footballFormat?"STARTER":"SUBSTITUTE",isGoalkeeper:i===0,proposedJerseyNumber:i+1,position:i===0?"GK":i<Math.ceil(t.footballFormat/2)?"DEF":i<t.footballFormat?"MID":p.position});
async function inviteAcceptSubmit(ctx,tournamentKey,teamKey,{submit=true}={}){
 if(!ctx.seedMailBoundaryVerified)throw Error("SMTP seed boundary not verified");
 const td=ctx.manifest.tournaments.find(t=>t.key===tournamentKey),tour=ctx.state.tournaments[tournamentKey],team=ctx.state.teams[teamKey];ctx.state.registrations||={};const key=`${tournamentKey}:${teamKey}`;if(ctx.state.registrations[key])return ctx.state.registrations[key];
 const players=team.players.map((p,i)=>meta(ctx,td,p,i));
 await ctx.api(team.captainKey,"PUT",`/teams/${team.id}/tournaments/${tour.id}/registration-draft`,{roster:players,notes:"Hồ sơ thành viên và xác nhận tham dự đã được đối chiếu."});
 const {invitations}=await ctx.api(team.captainKey,"POST",`/teams/${team.id}/tournaments/${tour.id}/invitations`,{players,message:`Mời tham gia ${td.name}. Tài khoản xác nhận độc lập với xác thực email.`});
 for(const invitation of invitations){const player=team.players.find(p=>p.id===(invitation.player_id||invitation.playerId));if(!player)throw Error("Invitation player not mapped");await ctx.api(player.accountKey,"POST",`/tournament-invitations/${invitation.id}/respond`,{status:"ACCEPTED"});}
 if(!submit)return{invitations};
 const {registration}=await ctx.api(team.captainKey,"POST","/registrations",{teamId:team.id,tournamentId:tour.id,notes:"Danh sách đã được từng cầu thủ xác nhận qua cơ chế ứng dụng hiện hành.",roster:players.map(p=>({...p,evidenceUrl:`https://evidence.invalid/sanco/players/${p.playerId}`}))});
 ctx.state.registrations[key]={...registration,tournamentKey,teamKey,invitationIds:invitations.map(i=>i.id)};ctx.log(`${tournamentKey} / ${teamKey}: 18 xác nhận, hồ sơ ${registration.status}`);await ctx.save();return ctx.state.registrations[key];
}
async function seedRegistrations(ctx,groups){for(const td of ctx.manifest.tournaments.filter(t=>groups.includes(t.group))){for(const teamKey of td.teamKeys)await inviteAcceptSubmit(ctx,td.key,teamKey);}}
async function seedRegistrationScenarios(ctx){
 const td=ctx.manifest.tournaments.find(t=>t.key==="A_OPEN"),tour=ctx.state.tournaments.A_OPEN;
 for(const [teamKey,action]of [["team36","NEEDS_SUPPLEMENT"],["team41","REJECTED"],["team45","WITHDRAWN"]]){
  const r=await inviteAcceptSubmit(ctx,"A_OPEN",teamKey);const team=ctx.state.teams[teamKey];
  if(action==="WITHDRAWN")await ctx.api(team.captainKey,"POST",`/registrations/${r.id}/withdraw`,{reason:"Đội chủ động điều chỉnh kế hoạch học tập và rút hồ sơ trước xét duyệt."});
  else await ctx.api(td.btcKey,"PUT",`/registrations/${r.id}`,{status:action,notes:action==="REJECTED"?"Hồ sơ cần được lập lại sau khi đối chiếu minh chứng học kỳ.":"Bổ sung minh chứng sinh viên học kỳ đang theo học.",...(action==="NEEDS_SUPPLEMENT"?{supplementDeadline:new Date(Date.now()+3*86400000).toISOString()}:{resubmissionAllowed:true})});
  await ctx.poll(async()=>{const row=(await ctx.sql("sfl_team","SELECT status FROM team_registrations WHERE id=$1",[r.id])).rows[0];return row.status===action;},{label:`A scenario ${action}`});ctx.state.scenarios[`registration_${action}`]={registrationId:r.id,teamKey,action};
 }
 const team=ctx.state.teams.team32,players=team.players.slice(0,4).map((p,i)=>meta(ctx,td,p,i));
 await ctx.api(team.captainKey,"PUT",`/teams/${team.id}/tournaments/${tour.id}/registration-draft`,{roster:players,notes:"Bản nháp dành cho người dùng tiếp tục chọn cầu thủ và gửi lời mời."});
 const {invitations}=await ctx.api(team.captainKey,"POST",`/teams/${team.id}/tournaments/${tour.id}/invitations`,{players,message:"Lời mời chuẩn bị cho các tình huống phản hồi độc lập."});
 for(let i=0;i<invitations.length;i++){const inv=invitations[i],player=team.players.find(p=>p.id===(inv.player_id||inv.playerId));if(i===0){await ctx.api(player.accountKey,"POST",`/tournament-invitations/${inv.id}/respond`,{status:"ACCEPTED"});const {withdrawalRequest}=await ctx.api(player.accountKey,"POST",`/tournament-invitations/${inv.id}/withdrawal-requests`,{reason:"Cần điều chỉnh lịch học trước khi xác nhận danh sách cuối cùng."});ctx.state.scenarios.player_withdrawal_pending={id:withdrawalRequest.id,invitationId:inv.id,accountKey:player.accountKey};}else if(i===1){await ctx.api(player.accountKey,"POST",`/tournament-invitations/${inv.id}/respond`,{status:"DECLINED"});}else if(i===2){await ctx.api(team.captainKey,"POST",`/teams/${team.id}/tournaments/${tour.id}/invitations/${inv.id}/cancel`,{});}}
 ctx.state.scenarios.partial_draft={teamKey:"team32",tournamentKey:"A_OPEN",invitationIds:invitations.map(x=>x.id)};ctx.state.scenarios.untouched_team={teamKey:"team37",reason:"Chưa có hồ sơ hoặc lời mời giải, dành cho thao tác đăng ký mới."};await ctx.save();
}
module.exports={seedRegistrations,seedRegistrationScenarios,inviteAcceptSubmit};
