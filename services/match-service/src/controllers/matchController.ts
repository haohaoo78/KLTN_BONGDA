import {getMatchShootout} from '../repositories/matchShootoutRepository';
import {matchStageScores,projectShootout,type ShootoutData} from '@sfl/shared';
import { Request, Response, NextFunction } from "express";
import { AppError } from "../lib/errors";
import { confirmPreparedMatch } from "../services/matchSquadService";
import type { AuthenticatedRequest } from "../middleware/gatewayUser";
import { config } from "../config";
import {
  assertCanManageMatch,
  assertCanManageTournament,
} from "../scheduling/authorization";
import {
  getMatch,
  getMatches,
  createNewMatch,
  updateMatchInfo,
  removeMatch,
  getMatchResult,
  recordMatchResult,
  getStandings,
  getStanding,
  requestMatchResultCorrection,
  getMatchResultCorrectionRequest,
  getTournamentResultCorrectionRequests,
  decideMatchResultCorrectionRequest,
  decideMatchForfeit,
} from "../services/matchService";
import { findMatchResultByMatchId, getGroupStageFixtures, getRosterAdditionEligibility, isFixtureMatchPublic, listKnockoutBracket, listManagedKnockoutBracket, listManagedTournamentFixtures, listTournamentForfeitDecisions } from "../repositories/matchRepository";
import { listLiveMatchSummaries, listResultCorrectionRequests } from "../repositories/matchRepository";
import { applyMatchClockAction, getMatchClock,getPublicMatchClockTimeline } from "../repositories/matchClockRepository";
import { getMatchOperationReadiness, withRefereeOperation } from "../services/matchOperationReadinessService";
import { getLineups, getMatchEvents,getPublicMatchEvents,getPublicMatchLineups } from "../services/lineupService";
import { getMatchReport } from "../services/lineupService";
import { getMatchClock as getStoredMatchClock } from "../repositories/matchClockRepository";
import { teamDetail } from "../services/refereePortalService";
import { sportingIdentities } from "../services/officialStatisticsService";
import { getMatchRealtimeCursor,subscribeToMatch } from "../realtime/matchRealtime";
import type { MatchClockAction } from "../models/match";
import { getFixtureGroupStandings, generateHybridKnockoutStage, generateTournamentFixtures, getHybridLotDrawHistory, getPublishedDraw, publishGeneratedFixtureStructure } from "../services/fixtureGenerationService";
import {
  createMatchPauseRequest,
  findMatchPauseRequest,
  listMatchPauseRequests,
  reviewMatchPauseRequest,
} from "../repositories/matchPauseRequestRepository";
import { createAdministrativeCase, administrativeContext, decideAdministrativeCase } from "../repositories/matchAdministrationRepository";
import { tournamentOperationsWorkspace,tournamentOperationSummary,prepareTournamentCompletion,settleTournamentCompletion } from "../services/tournamentOperationsService";
import { listMatchEvents } from "../repositories/lineupRepository";
import { matchCaseRecords,supplementMatchCase } from "../services/matchCaseWorkflow";

export const matchController = {
  async listMatchResultCorrectionRequests(req:Request,res:Response,next:NextFunction){
    try{
      const actor=req as AuthenticatedRequest;
      await assertCanManageMatch(actor,req.params.matchId,'READ');
      const match=await getMatch(req.params.matchId);
      // Referees follow their own dossiers; organizer access still requires ownership.
      const requestedBy=actor.userRoles?.includes('BTC')?undefined:actor.userId;
      if(!requestedBy&&!actor.userRoles?.includes('BTC'))throw new AppError(401,'Missing user authentication','UNAUTHENTICATED');
      res.json({requests:await listResultCorrectionRequests(match.tournamentId,undefined,match.id,requestedBy)});
    }catch(error){next(error);}
  },
  async listAdministrativeIncidents(req:Request,res:Response,next:NextFunction){try{await assertCanManageMatch(req as AuthenticatedRequest,req.params.matchId,'READ');res.json(await matchCaseRecords(req.params.matchId));}catch(error){next(error);}},
  async supplementAdministrativeIncident(req:Request,res:Response,next:NextFunction){try{const actor=req as AuthenticatedRequest;await assertCanManageMatch(actor,req.params.matchId,'RECORD_EVENT');if(!actor.userId)throw new AppError(401,'Thiếu tài khoản.','UNAUTHENTICATED');res.json({supplement:await supplementMatchCase(req.params.matchId,req.params.caseId,actor.userId,req.body)});}catch(error){next(error);}},
  async getTournamentOperationsWorkspace(req: Request,res: Response,next: NextFunction){try{await assertCanManageTournament(req as AuthenticatedRequest,req.params.tournamentId);res.json(await tournamentOperationsWorkspace(req.params.tournamentId));}catch(e){next(e);}},
  async getTournamentOperationsSummary(req: Request,res: Response,next: NextFunction){try{await assertCanManageTournament(req as AuthenticatedRequest,req.params.tournamentId);res.json(await tournamentOperationSummary(req.params.tournamentId));}catch(e){next(e);}},
  async getTournamentOperationsReadiness(req: Request,res: Response,next: NextFunction){try{res.json(await tournamentOperationSummary(req.params.tournamentId));}catch(e){next(e);}},
  async getMatchAdministration(req: Request,res: Response,next: NextFunction){try{const match=await getMatch(req.params.matchId);await assertCanManageTournament(req as AuthenticatedRequest,match.tournamentId);
    const [administration,lineups,events,result,report,clock,schedule,home,away]=await Promise.all([
      administrativeContext(match.id),getLineups(match.id),listMatchEvents(match.id,undefined,true),findMatchResultByMatchId(match.id),
      getMatchReport(match.id).catch((e:unknown)=>{if(e instanceof AppError&&e.code==='REPORT_NOT_FOUND')return null;throw e;}),
      getStoredMatchClock(match.id),(await import('../scheduling/repositories/matchOperationReadinessRepository')).readOperationSchedule(match.id),
      match.homeTeamId?teamDetail(match.homeTeamId):Promise.resolve(null),match.awayTeamId?teamDetail(match.awayTeamId):Promise.resolve(null),
    ]);
    const names=new Map([...(home?.players??[]),...(away?.players??[])].map(p=>[p.id,p.fullName??'Chưa cập nhật tên cầu thủ']));
    res.json({match,administration,lineups:lineups.map(l=>({...l,fullName:names.get(l.playerId)??'Cầu thủ chưa có tên'})),events:events.map(e=>({...e,playerName:e.playerId?names.get(e.playerId)??'Cầu thủ chưa có tên':null})),result,report,clock,schedule:schedule?{schedule:schedule.schedule,crew:schedule.crew,publication:schedule.publication}:null,teams:{home:home?.team??null,away:away?.team??null}});
  }catch(e){next(e);}},
  async createAdministrativeIncident(req: Request,res: Response,next: NextFunction){try{const match=await getMatch(req.params.matchId),actor=req as AuthenticatedRequest;if(actor.userRoles?.includes('BTC'))await assertCanManageTournament(actor,match.tournamentId);else if(actor.userRoles?.includes('REFEREE'))await assertCanManageMatch(actor,match.id,'RECORD_EVENT');else throw new AppError(403,'Chỉ BTC quản lý giải hoặc trọng tài được phân công mới có thể ghi nhận sự cố.','FORBIDDEN');if(!actor.userId)throw new AppError(401,'Thiếu tài khoản thao tác.','UNAUTHENTICATED');res.status(201).json({case:await createAdministrativeCase(match.id,actor.userId,req.body)});}catch(e){next(e);}},
  async decideAdministrativeIncident(req: Request,res: Response,next: NextFunction){try{const match=await getMatch(req.params.matchId),actor=req as AuthenticatedRequest;await assertCanManageTournament(actor,match.tournamentId);if(!actor.userId)throw new AppError(401,'Thiếu tài khoản thao tác.','UNAUTHENTICATED');res.json(await decideAdministrativeCase(match.id,req.params.caseId,actor.userId,req.body));}catch(e){next(e);}},
  async prepareTournamentCompletion(req: Request,res: Response,next: NextFunction){try{if(typeof req.body?.requestId!=='string')throw new AppError(400,'Thiếu mã yêu cầu kết thúc.','VALIDATION_ERROR');res.json(await prepareTournamentCompletion(req.params.tournamentId,req.body.requestId));}catch(e){next(e);}},
  async settleTournamentCompletion(req: Request,res: Response,next: NextFunction){try{if(typeof req.body?.requestId!=='string'||typeof req.body?.commit!=='boolean')throw new AppError(400,'Thiếu trạng thái và mã đối soát.','VALIDATION_ERROR');res.json(await settleTournamentCompletion(req.params.tournamentId,req.body.requestId,req.body.commit));}catch(e){next(e);}},
  async recordRankingLot(req:Request,res:Response,next:NextFunction){
    try{await assertCanManageTournament(req as AuthenticatedRequest,req.params.tournamentId);
      const {recordRankingLot}=await import('../repositories/competitionProjectionRepository');res.json(await recordRankingLot(req.params.tournamentId,(req as AuthenticatedRequest).userId!,req.body));
    }catch(error){next(error);}
  },
  async getOfficialStatistics(req:Request,res:Response,next:NextFunction){
    try{if(!await isPublicTournament(req.params.tournamentId))throw new AppError(404,'Không tìm thấy giải.','TOURNAMENT_NOT_FOUND');
      const {getOfficialTournamentStatistics}=await import('../services/officialStatisticsService');res.json({statistics:await getOfficialTournamentStatistics(req.params.tournamentId)});
    }catch(error){next(error);}
  },
  async getRosterAdditionEligibility(req: Request, res: Response, next: NextFunction) {
    try {
      const playerIds = req.body?.playerIds;
      if (!Array.isArray(playerIds) || playerIds.length > 30 || playerIds.some((id: unknown) => typeof id !== "string")) {
        throw new AppError(400, "playerIds must be an array of at most 30 IDs", "VALIDATION_ERROR");
      }
      res.json(await getRosterAdditionEligibility(req.params.tournamentId, playerIds));
    } catch (err) { next(err); }
  },
  async listPublicLiveMatches(_req: Request, res: Response, next: NextFunction) {
    try {
      const items = await listLiveMatchSummaries();
      const visibility = await Promise.all([...new Set(items.map((item) => item.tournamentId))].map(async (tournamentId) => [tournamentId, await isPublicTournament(tournamentId)] as const));
      const publicTournaments = new Set(visibility.filter(([, visible]) => visible).map(([id]) => id));
      const fixtureVisibility = await Promise.all(items.filter((item) => publicTournaments.has(item.tournamentId)).map(async (item) => [item.id, await isFixtureMatchPublic(item.id)] as const));
      const publicMatches = new Set(fixtureVisibility.filter(([, visible]) => visible).map(([id]) => id));
      res.json({ items: items.filter((item) => publicMatches.has(item.id)) });
    } catch (err) { next(err); }
  },
  async getPublicLiveState(req: Request, res: Response, next: NextFunction) {
    try {
      const match = await getMatch(req.params.matchId);
      if (!await isPublicTournament(match.tournamentId) || !await isFixtureMatchPublic(match.id)) throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
      // Capture the event-log barrier before reading projections. The client subscribes after
      // this cursor; every later commit is replayed or triggers a snapshot refresh.
      const realtimeCursor=await getMatchRealtimeCursor();
      const [events,lineups,result,clock,shootout,clockTimeline]=await Promise.all([
        getPublicMatchEvents(match.id),getPublicMatchLineups(match.id),findMatchResultByMatchId(match.id),
        getStoredMatchClock(match.id),getMatchShootout(match.id),getPublicMatchClockTimeline(match.id),
      ]);
      const visibleEvents=events.filter(e=>e.teamId===match.homeTeamId||e.teamId===match.awayTeamId);
      const stage=matchStageScores(visibleEvents,match.homeTeamId,match.awayTeamId);
      const shootoutProjection=shootout?projectShootout(shootout as ShootoutData):null;
      const shootoutView=shootout&&shootoutProjection?{homeId:shootout.homeId,awayId:shootout.awayId,firstTeamId:shootout.firstTeamId,initialKicks:shootout.initialKicks,
        attempts:shootout.attempts.filter(a=>a.outcome==='SCORED'||a.outcome==='MISSED').map(a=>({id:a.id,turn:a.turn,attempt:a.attempt,teamId:a.teamId,playerId:a.playerId,scored:a.outcome==='SCORED'})),
        score:shootoutProjection.score,taken:shootoutProjection.taken,winnerTeamId:shootoutProjection.winnerTeamId,
        nextTeamId:shootoutProjection.nextTeamId,nextTurn:shootoutProjection.nextTurn,suddenDeath:shootoutProjection.suddenDeath}:null;
      const publicResult=result?.status==='APPROVED'?{id:result.id,matchId:result.matchId,homeScore:result.homeScore,awayScore:result.awayScore,
        homeExtraTimeScore:result.homeExtraTimeScore,awayExtraTimeScore:result.awayExtraTimeScore,homePenaltyScore:result.homePenaltyScore,
        awayPenaltyScore:result.awayPenaltyScore,recordedAt:result.recordedAt,status:'APPROVED'}:null;
      const playerIds = new Set<string>();
      for (const event of visibleEvents) {
        if (event.playerId) playerIds.add(event.playerId);
        if (event.relatedPlayerId) playerIds.add(event.relatedPlayerId);
      }
      for (const lineup of lineups) playerIds.add(lineup.playerId);
      for (const attempt of shootoutView?.attempts ?? []) playerIds.add(attempt.playerId);
      const teamIds = [match.homeTeamId, match.awayTeamId].filter((id): id is string => Boolean(id));
      // Names only, restricted to the teams and players in the public projection above.
      const identities = await sportingIdentities([...playerIds], teamIds).catch(() => null);
      const publicClock=clock?{phase:clock.phase,elapsedSeconds:clock.elapsedSeconds,elapsedMilliseconds:clock.elapsedMilliseconds,
        totalElapsedSeconds:clock.totalElapsedSeconds,totalElapsedMilliseconds:clock.totalElapsedMilliseconds,isRunning:clock.isRunning,
        startedAt:clock.startedAt,serverNow:clock.serverNow,phaseStartedAt:clock.phaseStartedAt,actualStartedAt:clock.actualStartedAt,
        actualEndedAt:clock.actualEndedAt,addedTimeSeconds:clock.addedTimeSeconds,interruption:clock.interruption,reviewRequired:clock.reviewRequired,periodBaseSeconds:clock.periodBaseSeconds,nominalPeriodSeconds:clock.nominalPeriodSeconds,displayElapsedSeconds:clock.displayElapsedSeconds,addedTimeDeclaredAt:clock.addedTimeDeclaredAt,breakEndsAt:clock.breakEndsAt,breakDurationSeconds:clock.breakDurationSeconds,serverRealNow:clock.serverRealNow,interruptionReason:clock.interruption?clock.interruptionReason:null,interruptionDurationMilliseconds:clock.interruptionDurationMilliseconds,interruptionStartedAtReal:clock.interruptionStartedAtReal,interruptionSummary:clock.interruptionSummary,interruptions:clock.interruptions?.map(({id,phase,reason,countsTowardsAddedTime,startedAt,endedAt,durationMilliseconds})=>({id,phase,reason,countsTowardsAddedTime,startedAt,endedAt,durationMilliseconds})),periods:clock.periods}:null;
      res.json({
        match,
        realtimeCursor,
        identities: identities ? { teams: identities.teams, players: identities.players.map(({ id, fullName }) => ({ id, fullName })) } : null,
        events:visibleEvents,
        lineups:lineups.map(({id,matchId,teamId,playerId,position,jerseyNumber,isStarting})=>({id,matchId,teamId,playerId,position,jerseyNumber,isStarting})),
        result:publicResult,
        provisionalResult: result?.status === "PENDING" ? { waitingForRecognition: true } : null,
        resultNeedsCorrection: result?.status === "REJECTED",
        stageScores:stage,shootout:shootoutView,clock:publicClock,clockTimeline,
      });
    } catch (err) { next(err); }
  },
  async streamPublicMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const match = await getMatch(req.params.matchId);
      if (!await isPublicTournament(match.tournamentId) || !await isFixtureMatchPublic(match.id)) throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
      const authorize=async()=>{try{const current=await getMatch(match.id);return current.tournamentId===match.tournamentId&&await isPublicTournament(current.tournamentId)&&await isFixtureMatchPublic(current.id);}catch{return false;}};
      await subscribeToMatch(match.id, res, req.get("Last-Event-ID"),typeof req.query.after==='string'?req.query.after:undefined,authorize);
    } catch (err) { next(err); }
  },
  async streamPublicLiveFeed(req: Request, res: Response, next: NextFunction) {
    try { await subscribeToMatch("*", res, req.get("Last-Event-ID")); }
    catch (err) { next(err); }
  },
  async getMatchClock(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageMatch(authenticatedReq, req.params.matchId, "READ");
      res.json({ clock: await getMatchClock(req.params.matchId) });
    } catch (err) { next(err); }
  },
  async applyMatchClockAction(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageMatch(authenticatedReq, req.params.matchId, "FINALIZE");
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
        const actions: MatchClockAction[] = ["START_MATCH", "PAUSE", "SUSPEND_PLAY", "RESUME", "DECLARE_ADDED_TIME", "END_PERIOD", "START_NEXT_PERIOD", "START_EXTRA_TIME", "START_PENALTIES", "END_MATCH"];
      if (!actions.includes(req.body?.action) || !Number.isInteger(req.body?.expectedVersion) || req.body.expectedVersion < 0) {
        throw new AppError(400, "action and a non-negative expectedVersion are required", "VALIDATION_ERROR");
      }
        if(req.body.reason!=null&&(typeof req.body.reason!=="string"||req.body.reason.length>2000))throw new AppError(400,"Lý do không hợp lệ.","CLOCK_REASON_REQUIRED");
        const clock = await applyMatchClockAction(req.params.matchId, req.body.action, req.body.expectedVersion, authenticatedReq.userId,{reason:req.body.reason,reasonCode:req.body.reasonCode,note:req.body.note,countsTowardsAddedTime:req.body.countsTowardsAddedTime,addedTimeSeconds:req.body.addedTimeSeconds});
      res.json({ clock });
    } catch (err) { next(err); }
  },
  async getTournamentBracket(req: Request, res: Response, next: NextFunction) {
    try {
      if (!await isPublicTournament(req.params.tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      res.json({ slots: await listKnockoutBracket(req.params.tournamentId) });
    } catch (err) { next(err); }
  },
  async getPublicTournamentFixtures(req: Request, res: Response, next: NextFunction) {
    try {
      const tournamentId = req.params.tournamentId;
      if (!await isPublicTournament(tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      let draw: Awaited<ReturnType<typeof getPublishedDraw>> | null = null;
      try { draw = await getPublishedDraw(tournamentId); }
      catch (error) {
        if (error instanceof AppError && error.code === "PUBLISHED_DRAW_REQUIRED") {
          res.json({ stages: [], bracket: [] });
          return;
        }
        throw error;
      }
      const { stages } = await listManagedTournamentFixtures(tournamentId);
      const publishedStages = stages
        .filter((stage) => stage.drawVersionId === draw.id && stage.status === "PUBLISHED")
        .map(({ drawVersionId, stage, legs, regulationVersion, status, createdAt, publishedAt, matches }) => ({
          drawVersionId, stage, legs, regulationVersion, status, createdAt, publishedAt, matches,
        }));
      const bracket = publishedStages.some((stage) => stage.stage === "KNOCKOUT")
        ? await listKnockoutBracket(tournamentId, draw.id)
        : [];
      res.json({ stages: publishedStages, bracket });
    } catch (err) { next(err); }
  },
  async getManagedTournamentFixtures(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      const [fixtures, bracket] = await Promise.all([
        listManagedTournamentFixtures(req.params.tournamentId),
        listManagedKnockoutBracket(req.params.tournamentId),
      ]);
      res.json({ ...fixtures, bracket });
    } catch (err) { next(err); }
  },
  async getTournamentGroupFairPlay(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      const draw = await getPublishedDraw(req.params.tournamentId);
      const fairPlayPoints: Record<string, number> = {};
      for (const group of draw.groups) {
        try {
          const stage = await getGroupStageFixtures(req.params.tournamentId, draw.id, group.id);
          Object.assign(fairPlayPoints, stage.fairPlayPoints);
        } catch (error) {
          if (!(error instanceof AppError) || error.code !== "GROUP_FIXTURES_REQUIRED") throw error;
        }
      }
      res.json({ drawVersionId: draw.id, fairPlayPoints });
    } catch (err) { next(err); }
  },
  async getInternalFixturePublicationReadiness(req: Request, res: Response, next: NextFunction) {
    try {
      const { stages } = await listManagedTournamentFixtures(req.params.tournamentId);
      res.json({ stages: stages.map(({ drawVersionId, stage, regulationVersion, status, matches }) => ({
        drawVersionId,
        stage,
        regulationVersion,
        status,
        matchCount: matches.length,
      })) });
    } catch (err) { next(err); }
  },
  async getFixtureGroupStandings(req: Request, res: Response, next: NextFunction) {
    try {
      await assertCanManageTournament(req as AuthenticatedRequest, req.params.tournamentId);
      res.json(await getFixtureGroupStandings(req.params.tournamentId));
    } catch (err) { next(err); }
  },
  async getPublicFixtureGroupStandings(req: Request, res: Response, next: NextFunction) {
    try {
      if (!await isPublicTournament(req.params.tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      res.json(await getFixtureGroupStandings(req.params.tournamentId));
    } catch (err) { next(err); }
  },
  async validateFixtureStructure(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      await publishGeneratedFixtureStructure(req.params.tournamentId, authenticatedReq.userId, true);
      res.json({ valid: true, message: "Cấu trúc sơ đồ và các liên kết trận nguồn hợp lệ." });
    } catch (err) { next(err); }
  },
  async publishFixtureStage(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      const publications = await publishGeneratedFixtureStructure(req.params.tournamentId, authenticatedReq.userId);
      res.json({ publications });
    } catch (err) { next(err); }
  },
  async listHybridLotDraws(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      res.json({ lotDraws: await getHybridLotDrawHistory(req.params.tournamentId) });
    } catch (err) { next(err); }
  },
  async listPauseRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const match = await getMatch(req.params.matchId);
      if ((authenticatedReq.userRoles ?? []).includes("BTC")) {
        await assertCanManageTournament(authenticatedReq, match.tournamentId);
      }
      res.json({ requests: await listMatchPauseRequests(match.id) });
    } catch (err) {
      next(err);
    }
  },

  async createPauseRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const requestedBy = authenticatedReq.userId;
      if (!requestedBy) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (!reason || reason.length > 2000) {
        throw new AppError(400, "A reason of 1–2000 characters is required", "VALIDATION_ERROR");
      }
      const match = await getMatch(req.params.matchId);
      if (!["SCHEDULED", "LINEUP_CONFIRMED", "IN_PROGRESS"].includes(match.status)) {
        throw new AppError(409, "This match cannot accept a pause request in its current state", "MATCH_NOT_PAUSABLE");
      }
      const request = await createMatchPauseRequest(match.id, requestedBy, reason);
      res.status(201).json({ request });
    } catch (err) {
      next(err);
    }
  },

  async reviewPauseRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const reviewerId = authenticatedReq.userId;
      if (!reviewerId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const decision = req.body?.decision;
      if (decision !== "APPROVED" && decision !== "REJECTED") {
        throw new AppError(400, "Decision must be APPROVED or REJECTED", "VALIDATION_ERROR");
      }
      const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote.trim() : "";
      if (decision === "REJECTED" && !reviewNote) {
        throw new AppError(400, "A reason is required when rejecting a pause request", "VALIDATION_ERROR");
      }
      if (reviewNote.length > 2000) {
        throw new AppError(400, "Review note must be at most 2000 characters", "VALIDATION_ERROR");
      }
      const existing = await findMatchPauseRequest(req.params.id);
      if (!existing) {
        throw new AppError(404, "Pause request not found", "PAUSE_REQUEST_NOT_FOUND");
      }
      await assertCanManageMatch(authenticatedReq, existing.matchId);
      const request = await reviewMatchPauseRequest(
        existing.id,
        decision,
        reviewerId,
        reviewNote || null,
      );
      res.json({ request });
    } catch (err) {
      next(err);
    }
  },

  async generateFixtures(req: Request, res: Response, next: NextFunction) {
    try {
      const tournamentId = req.params.tournamentId;
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, tournamentId);
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const legs = req.body.legs === 2 ? 2 : req.body.legs === undefined || req.body.legs === 1 ? 1 : null;
      if (legs === null) {
        throw new AppError(400, "legs must be 1 or 2", "VALIDATION_ERROR");
      }
      const result = await generateTournamentFixtures(tournamentId, legs, authenticatedReq.userId);
      res.status(result.alreadyGenerated ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async generateHybridPlayoffs(req: Request, res: Response, next: NextFunction) {
    try {
      const tournamentId = req.params.tournamentId;
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, tournamentId);
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
        const rawResolutions = req.body?.lotDrawResolutions;
        if (rawResolutions !== undefined && (!Array.isArray(rawResolutions) || rawResolutions.length > 32)) {
          throw new AppError(400, "lotDrawResolutions must be an array of at most 32 witnessed draws", "VALIDATION_ERROR");
        }
        const lotDrawResolutions = (rawResolutions ?? []).map((value: unknown) => {
          if (!value || typeof value !== "object") throw new AppError(400, "Invalid lot draw record", "VALIDATION_ERROR");
          const entry = value as Record<string, unknown>;
          if (typeof entry.groupId !== "string"
            || !Array.isArray(entry.tiedTeamIds) || entry.tiedTeamIds.length < 2
            || !entry.tiedTeamIds.every((id) => typeof id === "string")
            || !Array.isArray(entry.drawnOrder) || !entry.drawnOrder.every((id) => typeof id === "string")
            || typeof entry.witnessName !== "string"
            || typeof entry.reason !== "string") {
            throw new AppError(400, "Each lot draw record needs a group, tied teams, drawn order, witness and minutes/reason", "VALIDATION_ERROR");
          }
          return {
            groupId: entry.groupId,
            tiedTeamIds: entry.tiedTeamIds as string[],
            drawnOrder: entry.drawnOrder as string[],
            witnessName: entry.witnessName,
            reason: entry.reason,
          };
        });
        const result = await generateHybridKnockoutStage(tournamentId, authenticatedReq.userId, lotDrawResolutions);
      res.status(result.alreadyGenerated ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  },

  // Matches
  async getMatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const match = await getMatch(id);
      if (!await isPublicTournament(match.tournamentId) || !await isFixtureMatchPublic(match.id)) {
        throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
      }
      res.json({ match });
    } catch (err) {
      next(err);
    }
  },

  async decideForfeit(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const match = await getMatch(req.params.matchId);
      await assertCanManageTournament(authenticatedReq, match.tournamentId);
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      if (typeof req.body?.forfeitingTeamId !== "string" || typeof req.body?.reason !== "string") {
        throw new AppError(400, "forfeitingTeamId and reason are required", "VALIDATION_ERROR");
      }
      const outcome = await decideMatchForfeit(
        match.id,
        req.body.forfeitingTeamId,
        req.body.reason,
        authenticatedReq.userId,
      );
      res.status(200).json(outcome);
    } catch (err) {
      next(err);
    }
  },

  async listForfeitDecisions(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const { tournamentId } = req.params;
      await assertCanManageTournament(authenticatedReq, tournamentId);
      const decisions = await listTournamentForfeitDecisions(tournamentId);
      res.json({ decisions });
    } catch (err) { next(err); }
  },

  async listMatches(req: Request, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      if (!await isPublicTournament(tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      const limit = Number(req.query.limit) || 20;
      const offset = Number(req.query.offset) || 0;
      const status = req.query.status as string | undefined;

      const result = await getMatches(tournamentId, limit, offset, status);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async createMatch(req: Request, res: Response, next: NextFunction) {
    try {
      await assertCanManageTournament(
        req as AuthenticatedRequest,
        req.body.tournamentId,
      );
      const input = {
        tournamentId: req.body.tournamentId,
        homeTeamId: req.body.homeTeamId,
        awayTeamId: req.body.awayTeamId,
        matchDate: req.body.matchDate,
        venue: req.body.venue,
        round: req.body.round,
      };

      const match = await createNewMatch(input);
      res.status(201).json({ match });
    } catch (err) {
      next(err);
    }
  },

  async updateMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await assertCanManageMatch(req as AuthenticatedRequest, id);
      const input = {
        matchDate: req.body.matchDate,
        venue: req.body.venue,
        round: req.body.round,
        status: req.body.status,
      };

        const match = await updateMatchInfo(id, input,(req as AuthenticatedRequest).userId);
      res.json({ match });
    } catch (err) {
      next(err);
    }
  },

  async updateRefereeMatchStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageMatch(authenticatedReq, id, "FINALIZE");
      const status = req.body?.status;
      if (status !== "LINEUP_CONFIRMED") {
        throw new AppError(409, "Bắt đầu/kết thúc trận phải dùng API đồng hồ để lưu trạng thái thời gian.", "MATCH_CLOCK_ACTION_REQUIRED");
      }
      const match = await withRefereeOperation(authenticatedReq, id, "FINALIZE", async context => {
        const readiness = await getMatchOperationReadiness(id, context);
        if (!readiness.canConfirmLineup) throw new AppError(409, "Hai đội phải có đội hình hợp lệ đã xác nhận và phân công chính thức còn hiệu lực.", "MATCH_LINEUPS_NOT_READY", { issues: readiness.issues });
        await confirmPreparedMatch(id,authenticatedReq.userId!);
        return getMatch(id);
      });
      res.json({ match });
    } catch (err) {
      next(err);
    }
  },

  async deleteMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await assertCanManageMatch(req as AuthenticatedRequest, id);
      await removeMatch(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  // Match Results
  async getMatchResultByMatchId(req: Request, res: Response, next: NextFunction) {
    try {
      const { matchId } = req.params;
      const match = await getMatch(matchId);
      if (!await isPublicTournament(match.tournamentId) || !await isFixtureMatchPublic(matchId)) throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
      const result = await findMatchResultByMatchId(matchId);
      if (result?.status !== "APPROVED") {
        const pitchScore=match.status==='FINISHED'?matchStageScores((await getPublicMatchEvents(matchId)).filter(event=>event.teamId===match.homeTeamId||event.teamId===match.awayTeamId),match.homeTeamId,match.awayTeamId).total:null;
        res.json({ result: null, pitchScore });
        return;
      }
      res.json({ result:{id:result.id,matchId:result.matchId,homeScore:result.homeScore,awayScore:result.awayScore,homeExtraTimeScore:result.homeExtraTimeScore,awayExtraTimeScore:result.awayExtraTimeScore,homePenaltyScore:result.homePenaltyScore,awayPenaltyScore:result.awayPenaltyScore,recordedAt:result.recordedAt,status:'APPROVED'},pitchScore:null });
    } catch (err) {
      next(err);
    }
  },

  async getManagedMatchResultByMatchId(req: Request, res: Response, next: NextFunction) {
    try {
      const { matchId } = req.params;
      await assertCanManageMatch(req as AuthenticatedRequest, matchId);
      const result = await findMatchResultByMatchId(matchId);
      res.json({ result });
    } catch (err) {
      next(err);
    }
  },

  async recordMatchResult(req: Request, res: Response, next: NextFunction) {
    try {
      if (typeof req.body.matchId !== "string") {
        throw new AppError(400, "matchId is required", "VALIDATION_ERROR");
      }
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageMatch(authenticatedReq, req.body.matchId, "FINALIZE");
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        matchId: req.body.matchId,
        homeScore: req.body.homeScore,
        awayScore: req.body.awayScore,
        homeExtraTimeScore: req.body.homeExtraTimeScore,
        awayExtraTimeScore: req.body.awayExtraTimeScore,
        homePenaltyScore: req.body.homePenaltyScore,
        awayPenaltyScore: req.body.awayPenaltyScore,
        notes: req.body.notes,
      };
      const recordedBy = authenticatedReq.userId;

      const result = await withRefereeOperation(authenticatedReq, input.matchId, "FINALIZE", () => recordMatchResult(input, recordedBy));
      res.status(201).json({ result });
    } catch (err) {
      next(err);
    }
  },

  async requestResultCorrection(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const matchId = req.params.matchId;
      const requestedBy = authenticatedReq.userId;
      if (!requestedBy) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      await assertCanManageMatch(authenticatedReq, matchId, "FINALIZE");
      const request = await requestMatchResultCorrection(matchId, {
        homeScore: req.body.homeScore,
        awayScore: req.body.awayScore,
        homeExtraTimeScore: req.body.homeExtraTimeScore,
        awayExtraTimeScore: req.body.awayExtraTimeScore,
        homePenaltyScore: req.body.homePenaltyScore,
        awayPenaltyScore: req.body.awayPenaltyScore,
        notes: typeof req.body.notes === "string" ? req.body.notes.trim() : undefined,
        eventChanges:req.body.eventChanges,lineupChanges:req.body.lineupChanges,reportChanges:req.body.reportChanges,
      }, typeof req.body.reason === "string" ? req.body.reason : "", requestedBy);
      res.status(201).json({ request });
    } catch (err) { next(err); }
  },

  async listResultCorrectionRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      await assertCanManageTournament(authenticatedReq, req.params.tournamentId);
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      res.json({ requests: await getTournamentResultCorrectionRequests(req.params.tournamentId, status) });
    } catch (err) { next(err); }
  },

  async reviewResultCorrectionRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const reviewerId = authenticatedReq.userId;
      if (!reviewerId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      const existing = await getMatchResultCorrectionRequest(req.params.id);
      await assertCanManageTournament(authenticatedReq, existing.tournamentId);
      const decision = req.body.decision;
      if (decision !== "APPROVED" && decision !== "REJECTED") throw new AppError(400, "Decision must be APPROVED or REJECTED", "VALIDATION_ERROR");
      const reviewReason = typeof req.body.reviewReason === "string" ? req.body.reviewReason.trim() : "";
      if (decision === "REJECTED" && reviewReason.length < 5) throw new AppError(400, "A rejection reason is required", "DECISION_REASON_REQUIRED");
      const request = await decideMatchResultCorrectionRequest(req.params.id, decision, reviewerId, reviewReason);
      res.json({ request });
    } catch (err) { next(err); }
  },

  // Standings
  async listStandings(req: Request, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      if (!await isPublicTournament(tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      const standings = await getStandings(tournamentId);
      res.json({ standings });
    } catch (err) {
      next(err);
    }
  },

  async getStandingByTeam(req: Request, res: Response, next: NextFunction) {
    try {
      const { tournamentId, teamId } = req.params;
      if (!await isPublicTournament(tournamentId)) throw new AppError(404, "Tournament not found", "TOURNAMENT_NOT_FOUND");
      const standing = await getStanding(tournamentId, teamId);
      res.json({ standing });
    } catch (err) {
      next(err);
    }
  },
};

async function isPublicTournament(tournamentId: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
      const response = await fetch(`${config.tournamentServiceUrl}/tournaments/${encodeURIComponent(tournamentId)}`, {
        headers: config.internalApiKey ? { "x-gateway-internal-key": config.internalApiKey } : {},
        signal: controller.signal,
      });
    if (response.status === 404) return false;
    if (!response.ok) throw new AppError(503, "Không xác minh được trạng thái công khai của giải đấu.", "TOURNAMENT_VISIBILITY_UNAVAILABLE");
    const body = await response.json() as { tournament?: { status?: string } };
    return Boolean(body.tournament && body.tournament.status !== "DRAFT");
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(503, "Không xác minh được trạng thái công khai của giải đấu.", "TOURNAMENT_VISIBILITY_UNAVAILABLE");
  } finally { clearTimeout(timeout); }
}
