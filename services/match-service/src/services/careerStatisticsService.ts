import {config} from '../config';
import {AppError} from '../lib/errors';
import {getPool} from '../lib/db';
import {aggregateOfficialStatistics,readOfficialStatisticsSource,sportingIdentities} from './officialStatisticsService';
import {computeCompetitionStandings} from '../repositories/competitionProjectionRepository';
type Row=Record<string,any>;
type CareerSource={profile:Row;playerIds:string[];teamIds:string[];registrations:Array<{tournamentId:string;teamId:string}>};

async function readJson(url:URL){
 let r:Response;try{r=await fetch(url,{headers:{'x-gateway-internal-key':config.internalApiKey},signal:AbortSignal.timeout(8000)})}catch{throw new AppError(503,'Không tải được nguồn thành tích.','CAREER_SOURCE_UNAVAILABLE')}
 if(r.status===404)throw new AppError(404,'Không tìm thấy hồ sơ hoặc giải.','CAREER_NOT_FOUND');
 if(!r.ok)throw new AppError(503,'Không đối chiếu được nguồn thành tích.','CAREER_SOURCE_UNAVAILABLE');return r.json();
}

export function officialPodium(tournament:Row,matches:Row[],rankings:Row[]=[]):Array<{teamId:string;rank:number}>{
 if(tournament.status!=='COMPLETED')return [];
 if(tournament.competitionFormat==='ROUND_ROBIN')return rankings.filter(r=>r.groupRank>0&&r.groupRank<=3).map(r=>({teamId:r.teamId,rank:r.groupRank}));
 const official=matches.filter(m=>m.result_status==='APPROVED'&&['VERIFIED','LOCKED'].includes(m.status));
 const bracket=matches.filter(m=>m.stage==='KNOCKOUT'&&m.slot_type!=='THIRD_PLACE');
 const maximum=Math.max(...bracket.map(m=>Number(m.bracket_round??m.round_number??0)));
 const finals=bracket.filter(m=>Number(m.bracket_round??m.round_number??0)===maximum);
 const podium:Array<{teamId:string;rank:number}>=[];
 if(finals.length===1&&finals[0].winner_team_id&&official.some(m=>m.id===finals[0].id)){const f=finals[0];podium.push({teamId:f.winner_team_id,rank:1},{teamId:f.winner_team_id===f.home_team_id?f.away_team_id:f.home_team_id,rank:2})}
 const third=official.find(m=>m.slot_type==='THIRD_PLACE'&&m.winner_team_id);if(third)podium.push({teamId:third.winner_team_id,rank:3});
 return podium.filter(r=>Boolean(r.teamId));
}

export async function getCareerStatistics(kind:'players'|'teams',id:string,tournamentFilter?:string){
 const source=await readJson(new URL(`/internal/${kind}/${encodeURIComponent(id)}/career`,config.organizationServiceUrl)) as CareerSource;
 const candidates=(await getPool().query(`SELECT DISTINCT m.tournament_id FROM matches m WHERE
  ($1::boolean AND (m.home_team_id=ANY($2::uuid[]) OR m.away_team_id=ANY($2::uuid[]))) OR
  (NOT $1::boolean AND EXISTS(SELECT 1 FROM lineups l WHERE l.match_id=m.id AND l.player_id=ANY($3::uuid[])))`,[kind==='teams',source.teamIds,source.playerIds])).rows;
 const ids=[...new Set([...source.registrations.map(r=>r.tournamentId),...candidates.map(r=>r.tournament_id)])];
 // Visibility is checked server-side; a private/draft registration never leaks.
 const tournaments:Row[]=[];
 for(const tournamentId of ids){
  let tournament:Row;try{tournament=(await readJson(new URL(`/tournaments/${encodeURIComponent(tournamentId)}`,config.tournamentServiceUrl)) as {tournament:Row}).tournament}catch(error){if(error instanceof AppError&&error.status===404)continue;throw error}
  if(!tournament||tournament.status==='DRAFT')continue;
  tournaments.push({id:tournament.id,name:tournament.name,status:tournament.status,startDate:tournament.startDate,endDate:tournament.endDate,competitionFormat:tournament.competitionFormat});
 }
 const history:Row[]=[],matchHistory:Row[]=[];
 for(const tournament of tournaments.filter(t=>!tournamentFilter||t.id===tournamentFilter)){
  let data:Awaited<ReturnType<typeof readOfficialStatisticsSource>>|null=null;
  try{data=await readOfficialStatisticsSource(tournament.id)}catch(error){if(!(error instanceof AppError&&error.code==='PUBLISHED_DRAW_REQUIRED'))throw error}
  const stats=aggregateOfficialStatistics(data?.matches??[],data?.events??[],data?.lineups??[],data?.periods??[]);
  const matches=data?.matches??[],own=kind==='teams'?stats.teams.filter(t=>t.teamId===id):stats.players.filter(p=>source.playerIds.includes(p.playerId));
  const playerRows=stats.playerMatches.filter(p=>source.playerIds.includes(p.playerId));
  let rankings:Row[]=[];
  if(tournament.status==='COMPLETED'&&tournament.competitionFormat==='ROUND_ROBIN'&&data){const table=await computeCompetitionStandings(tournament.id);if(table.groups.length===1&&table.groups[0].complete)rankings=table.groups[0].standings;}
  const podium=officialPodium(tournament,matches,rankings);
  const teamIds=kind==='teams'?[id]:[...new Set([...source.registrations.filter(r=>r.tournamentId===tournament.id).map(r=>r.teamId),...playerRows.map(p=>p.teamId)])];
  const perTeam=teamIds.map(teamId=>({teamId,rank:podium.find(p=>p.teamId===teamId)?.rank??null}));
  history.push({tournament,teams:perTeam,officialMatches:kind==='teams'?own.reduce((sum,t)=>sum+t.played,0):playerRows.filter(p=>p.played).length,
   stats:sumStats(own,kind),goalsPendingReconciliation:stats.goalReconciliationMatchIds.length>0,appearanceUnknown:stats.appearanceUnknownMatchIds.length>0});
  for(const match of matches){
   const official=stats.officialMatchIds.includes(match.id);
   const base={matchId:match.id,tournamentId:tournament.id,tournamentName:tournament.name,homeTeamId:match.home_team_id,awayTeamId:match.away_team_id,
    matchDate:match.match_date,round:match.round,status:match.status,official,homeScore:official?Number(match.home_score??0)+Number(match.home_extra_time_score??0):null,awayScore:official?Number(match.away_score??0)+Number(match.away_extra_time_score??0):null,
    winnerTeamId: official ? match.winner_team_id ?? null : null,
    homePenaltyScore: official ? match.home_penalty_score ?? null : null,
    awayPenaltyScore: official ? match.away_penalty_score ?? null : null,
   };
   if(kind==='teams'&&(match.home_team_id===id||match.away_team_id===id))matchHistory.push(base);
   else for(const p of playerRows.filter(p=>p.matchId===match.id))matchHistory.push({...base,...p});
  }
 }
 const identities=await sportingIdentities([], [...new Set([...history.flatMap(h=>h.teams.map((t:Row)=>t.teamId)),...matchHistory.flatMap(m=>[m.homeTeamId,m.awayTeamId])].filter(Boolean))]);
 const teamMap=new Map(identities.teams.map(t=>[t.id,t]));
 const totals=sumStats(history.map(h=>h.stats),kind);
 const medals={champion:0,runnerUp:0,thirdPlace:0};
 for(const h of history)for(const t of h.teams){if(t.rank===1)medals.champion++;if(t.rank===2)medals.runnerUp++;if(t.rank===3)medals.thirdPlace++;}
 return {profile:source.profile,kind,tournaments,totals:{...totals,tournaments:history.length},medals:kind==='teams'?medals:null,
  history:history.map(h=>({...h,teams:h.teams.map((t:Row)=>({...t,...teamMap.get(t.teamId)}))})),
  matches:matchHistory.map(m=>({...m,teamName:teamMap.get(m.teamId)?.name??null,homeTeam:teamMap.get(m.homeTeamId)?.name??null,awayTeam:teamMap.get(m.awayTeamId)?.name??null})),
  awards:[],awardsStatus:'Chưa có danh hiệu cá nhân được ban hành trong hệ thống.',assistsCollected:false,source:'APPROVED_RESULTS',
  limitations:{minutes:'Chỉ cộng phút khi có đầy đủ thời gian từng hiệp và mốc sự kiện đáng tin cậy.',awards:'Thành tích tập thể chỉ ghi nhận từ giải đã tổng kết chính thức.'}};
}

export function sumStats(rows:Row[],kind:'players'|'teams'):Row{
 const fields=kind==='teams'?['played','won','drawn','lost','goalsFor','goalsAgainst']:['appearances','starts','substituteAppearances','goals','yellowCards','secondYellowCards','directRedCards'];
 const out:Row=Object.fromEntries(fields.map(field=>[field,rows.reduce((sum,row)=>sum+Number(row[field]??0),0)]));
 if(kind==='players'){out.minutesPlayed=rows.some(r=>r.minutesPlayed==null&&(r.appearances??0)>0)?null:Math.round(rows.reduce((sum,row)=>sum+Number(row.minutesPlayed??0),0)*10)/10;out.assists=null;out.redCards=out.secondYellowCards+out.directRedCards;}
 else{out.goalDifference=out.goalsFor-out.goalsAgainst;out.winRate=out.played?Math.round(out.won/out.played*1000)/10:0;}
 return out;
}
