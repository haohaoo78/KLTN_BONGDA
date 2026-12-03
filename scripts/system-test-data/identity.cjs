"use strict";
function account(ctx,key){return ctx.manifest.accounts.find(a=>a.key===key);}
function joinBody(a,teamId){return{teamId,fullName:a.fullName,birthDate:a.profileData.birthDate,studentId:a.studentId,profileData:a.profileData,message:"Đăng ký sinh hoạt câu lạc bộ và tham gia tập luyện cùng đội."};}
async function seedIdentities(ctx){
 for(const s of ctx.manifest.institutions){await ctx.sql("sfl_team",`INSERT INTO institutions(id,name,code,institution_type,address,short_name,official_website,data_source_url,city,status,is_active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'TP. Hồ Chí Minh','DRAFT',false)`,[s.id,s.name,s.code,s.institutionType,s.address,s.shortName,s.officialWebsite,s.dataSourceUrl]);ctx.state.institutions[s.key]={...s};}
 for(const a of ctx.manifest.accounts){await ctx.sql("sfl_user",`INSERT INTO users(id,email,password_hash,full_name,student_id,is_active,email_verified,institution_id,account_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[a.id,a.email,ctx.passwordHash,a.fullName,a.studentId,a.isActive,a.emailVerified,a.institutionKey?ctx.state.institutions[a.institutionKey].id:null,a.accountStatus]);
  await ctx.sql("sfl_user","INSERT INTO user_roles(user_id,role) SELECT $1,unnest($2::text[])",[a.id,a.roles]);await ctx.sql("sfl_user","INSERT INTO account_profiles(user_id,profile_data) VALUES($1,$2::jsonb)",[a.id,JSON.stringify({...a.profileData,institutionId:a.institutionKey?ctx.state.institutions[a.institutionKey].id:null})]);await ctx.sql("sfl_user","INSERT INTO demo_account_registry(user_id,seed_key,email) VALUES($1,$2,$3)",[a.id,`${ctx.manifest.namespace}:${a.key}`,a.email]);ctx.state.accounts[a.key]={...a};
 }
 ctx.log(`Đã tạo ${ctx.manifest.accounts.length} tài khoản độc lập; 900 PLAYER, chưa tạo token hay thư.`);await ctx.save();
}
async function ensureJoined(ctx,t,a,jersey,{historical=false}={}){
 ctx.state.memberships ||= {};
 if(ctx.state.memberships[a.key])return ctx.state.memberships[a.key];
 let player;
 if(a.key===t.captainKey){
  ({player}=await ctx.api(t.captainKey,"POST","/players",{teamId:t.id,userId:a.id,fullName:a.fullName,birthDate:a.profileData.birthDate,studentId:a.studentId,contactEmail:a.email,evidenceUrl:a.profileData.evidenceUrl,jerseyNumber:jersey,position:jersey===1?"GK":jersey<=7?"DEF":jersey<=13?"MID":"FWD",isCaptain:true}));
 }else{
  let {request}=await ctx.api(a.key,"POST","/player-requests",joinBody(a,t.id));
  await ctx.api(t.captainKey,"PUT",`/player-requests/${request.id}`,{status:"APPROVED",decisionReason:"Đã đối chiếu hồ sơ thành viên câu lạc bộ."});
  const row=(await ctx.sql("sfl_team","SELECT id FROM players WHERE user_id=$1 AND team_id=$2 AND left_at IS NULL",[a.id,t.id])).rows[0];if(!row)throw Error(`No player after approved membership ${a.key}`);
  ({player}=await ctx.api(t.captainKey,"PUT",`/players/${row.id}`,{fullName:a.fullName,birthDate:a.profileData.birthDate,studentId:a.studentId,contactEmail:a.email,evidenceUrl:a.profileData.evidenceUrl,jerseyNumber:jersey,position:jersey===1?"GK":jersey<=7?"DEF":jersey<=13?"MID":"FWD",isCaptain:false}));
 }
 const member={...player,id:player.id,userId:a.id,accountKey:a.key,jerseyNumber:jersey,position:player.position|| (jersey===1?"GK":jersey<=7?"DEF":jersey<=13?"MID":"FWD"),isGoalkeeper:jersey===1,historical};
 if(historical){const {request}=await ctx.api(a.key,"POST","/player-leave-requests",{reason:"Kết thúc đợt sinh hoạt câu lạc bộ, chuẩn bị tham gia hoạt động mới."});await ctx.api(t.captainKey,"PATCH",`/player-leave-requests/${request.id}`,{decision:"APPROVED",decisionReason:"Đã hoàn tất bàn giao; không có hồ sơ giải đang tham gia."});member.leaveRequestId=request.id;}
 ctx.state.memberships[a.key]=member;await ctx.save();return member;
}
async function seedOrganizations(ctx){
 for(const s of ctx.manifest.institutions){await ctx.api("admin01","PATCH",`/institutions/${s.id}/status`,{status:"ACTIVE"});}
 for(const def of ctx.manifest.teams){let t=ctx.state.teams[def.key];if(!t){const a=account(ctx,def.captainKey);const {request}=await ctx.api(def.captainKey,"POST","/club-requests",{name:def.name,shortName:def.shortName,unitName:def.unitName,description:`Câu lạc bộ bóng đá sinh viên ${def.unitName}, sinh hoạt và thi đấu tại TP.HCM.`,contactEmail:a.email,contactPhone:a.profileData.phone,initialMembers:[]});const {request:approved}=await ctx.api(ctx.state.institutions[def.institutionKey].btcKeys[0],"PATCH",`/club-requests/${request.id}`,{decision:"APPROVED",decisionNote:"Hồ sơ thành lập câu lạc bộ đầy đủ và đúng phạm vi trường."});if(!approved.approvedTeamId)throw Error(`Club approval did not create team ${def.key}`);t=ctx.state.teams[def.key]={...def,id:approved.approvedTeamId,clubRequestId:request.id,players:[],alumni:[]};await ctx.api(def.captainKey,"PUT",`/teams/${t.id}`,{maxPlayers:25,kitColor:def.kitColor,representativeName:a.fullName});await ctx.save();}
  for(let i=0;i<def.alumniKeys.length;i++){const m=await ensureJoined(ctx,t,account(ctx,def.alumniKeys[i]),21+i,{historical:true});if(!t.alumni.some(x=>x.id===m.id))t.alumni.push(m);}
  for(let i=0;i<def.memberKeys.length;i++){const m=await ensureJoined(ctx,t,account(ctx,def.memberKeys[i]),i+1);if(!t.players.some(x=>x.id===m.id))t.players.push(m);}
  ctx.log(`CLB ${def.number}/45: 18 thành viên hoạt động, 2 lịch sử rời đội.`);await ctx.save();
 }
}
async function seedIdentityScenarios(ctx){
 ctx.state.scenarios ||= {};
 const roleCases=[["viewer01","PLAYER"],["viewer02","TEAM_CAPTAIN"],["player811","TEAM_CAPTAIN"],["player827","TEAM_CAPTAIN"]];
 for(const [key,requestedRole]of roleCases){const a=account(ctx,key);const {application}=await ctx.api(key,"POST","/users/me/role-applications",{requestedRole,institutionId:ctx.state.institutions[a.institutionKey].id,applicationData:{...a.profileData,studentId:a.studentId||`SCNEW${key}`,commitment:"true"},message:"Đề nghị xét quyền tham gia hoạt động bóng đá sinh viên theo hồ sơ đính kèm."});ctx.state.scenarios[`role_${key}`]=application;}
 for(const [key,name]of [["captain32","Cao Thắng Sức trẻ"],["captain36","HITC Tiếp bước"]]){const a=account(ctx,key);const {request}=await ctx.api(key,"POST","/club-requests",{name,shortName:key==="captain32"?"CT-SUCTRE":"HITC-TB",unitName:"Câu lạc bộ liên chi đoàn",contactEmail:a.email,contactPhone:a.profileData.phone,description:"Hồ sơ chờ BTC xem xét; để người dùng tự thực hiện quyết định.",initialMembers:[]});ctx.state.scenarios[`club_${key}`]=request;}
 for(const def of [{key:"join_pending",player:"player873",team:"team32",action:"PENDING"},{key:"join_rejected",player:"player874",team:"team32",action:"REJECTED"},{key:"join_withdrawn",player:"player881",team:"team36",action:"WITHDRAWN"}]){const a=account(ctx,def.player),t=ctx.state.teams[def.team];const {request}=await ctx.api(a.key,"POST","/player-requests",joinBody(a,t.id));if(def.action==="REJECTED")await ctx.api(t.captainKey,"PUT",`/player-requests/${request.id}`,{status:"REJECTED",decisionReason:"Cần bổ sung thông tin học kỳ trước khi tham gia đội."});if(def.action==="WITHDRAWN")await ctx.api(a.key,"POST",`/player-requests/${request.id}/withdraw`,{});ctx.state.scenarios[def.key]={...def,id:request.id};}
 const t=ctx.state.teams.team32,a=account(ctx,t.memberKeys[1]);const {request}=await ctx.api(a.key,"POST","/player-leave-requests",{reason:"Điều chỉnh lịch học, đề nghị được rời câu lạc bộ sau khi bàn giao."});ctx.state.scenarios.leave_pending={id:request.id,accountKey:a.key,teamKey:t.key};await ctx.save();
}
module.exports={seedIdentities,seedOrganizations,seedIdentityScenarios};
