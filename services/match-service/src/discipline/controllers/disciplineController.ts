import {addMatchEvent} from '../../services/lineupService';
import { Request, Response, NextFunction } from "express";
import { withRefereeOperation } from "../../services/matchOperationReadinessService";
import { AppError } from "../../lib/errors";
import type { AuthenticatedRequest } from "../../middleware/gatewayUser";
import {
  assertCanManageMatch,
  assertCanManageTournament,
  assertCanSubmitComplaintForTeam,
} from "../../scheduling/authorization";
import { getMatch } from "../../services/matchService";
import { getMatchReport } from "../../services/lineupService";
import { config as matchConfig } from "../../config";
import { isFixtureMatchPublic } from "../../repositories/matchRepository";
import { administrativeDisciplineSource } from "../services/administrativeDisciplineService";
import {
  getCards,
  getSuspensions,
  getSuspension,
  issueSuspension,
  liftSuspension,
  checkPlayerSuspension,
  getComplaints,
  getComplaint,
  submitComplaint,
  reviewComplaint,
  issueDisciplinaryDecision,
  getDisciplinaryDecisions,
  getComplaintAppeal,
  getComplaintAppealByComplaintId,
  getComplaintAppealAvailability,
  getComplaintAppeals,
  submitComplaintAppeal,
  reviewComplaintAppeal,
  submitComplaintSupplement,
} from "../services/disciplineService";

export const disciplineController = {
  // Cards
  async listCards(req: Request, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const playerId = req.query.playerId as string | undefined;
      const teamId = req.query.teamId as string | undefined;
      const tournamentResponse=await fetch(new URL(`/tournaments/${encodeURIComponent(tournamentId)}`,matchConfig.tournamentServiceUrl),{headers:{'x-gateway-internal-key':matchConfig.internalApiKey},signal:AbortSignal.timeout(5000)});
      if(tournamentResponse.status===404)throw new AppError(404,"Không tìm thấy giải.","TOURNAMENT_NOT_FOUND");
      if(!tournamentResponse.ok)throw new AppError(503,"Không xác minh được phạm vi công khai.","TOURNAMENT_VISIBILITY_UNAVAILABLE");
      const tournament=await tournamentResponse.json() as {tournament?:{status:string}};
      if(!tournament.tournament||tournament.tournament.status==='DRAFT')throw new AppError(404,"Không tìm thấy giải.","TOURNAMENT_NOT_FOUND");
      const cards = await getCards(tournamentId, playerId, teamId);
      const visibility=new Map(await Promise.all([...new Set(cards.map(c=>c.matchId))].map(async id=>[id,await isFixtureMatchPublic(id)] as const)));
      res.json({ cards:cards.filter(card=>visibility.get(card.matchId)).map(({issuedBy,...card})=>card) });
    } catch (err) {
      next(err);
    }
  },

  async createCard(req: Request, res: Response, next: NextFunction) {
    try {
      if (typeof req.body.matchId !== "string") {
        throw new AppError(400, "matchId is required", "VALIDATION_ERROR");
      }
      const authenticatedReq = req as AuthenticatedRequest;
      if (typeof req.body.tournamentId !== "string") {
        throw new AppError(400, "tournamentId is required", "VALIDATION_ERROR");
      }
      const match = await getMatch(req.body.matchId);
      if (match.tournamentId !== req.body.tournamentId) {
        throw new AppError(400, "tournamentId does not match the selected match", "MATCH_TOURNAMENT_MISMATCH");
      }
      await assertCanManageMatch(authenticatedReq, req.body.matchId, "RECORD_EVENT");
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        playerId: req.body.playerId,
        matchId: req.body.matchId,
        tournamentId: req.body.tournamentId,
        teamId: req.body.teamId,
        cardType: req.body.cardType,
        minute: req.body.minute,
        reason: req.body.reason,
      };
      const issuedBy = authenticatedReq.userId;
      if(!['YELLOW','RED'].includes(input.cardType))throw new AppError(400,'Loại thẻ không hợp lệ.','VALIDATION_ERROR');
      const card = await withRefereeOperation(authenticatedReq, input.matchId, "RECORD_EVENT", () => addMatchEvent({matchId:input.matchId,teamId:input.teamId,playerId:input.playerId,eventType:input.cardType==='RED'?'RED_CARD':req.body.secondYellow===true?'SECOND_YELLOW_CARD':'YELLOW_CARD',minute:input.minute,description:input.reason,operationId:req.body.operationId,phase:req.body.phase,periodElapsedSeconds:req.body.periodElapsedSeconds,expectedClockVersion:req.body.expectedClockVersion},issuedBy));
      res.status(201).json({ event:card,disciplineSync:"PENDING" });
    } catch (err) {
      next(err);
    }
  },

  // Suspensions
  async listSuspensions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const isOrganizer=req.userRoles?.includes('BTC');
      const teamId=typeof req.query.teamId==='string'?req.query.teamId:undefined;
      if(isOrganizer)await assertCanManageTournament(req,tournamentId);
      else{
        if(!teamId)throw new AppError(403,'Chọn đội thuộc quyền quản lý để xem kỷ luật.','TEAM_DISCIPLINE_SCOPE_REQUIRED');
        await assertCanSubmitComplaintForTeam(req,teamId);
      }
      const playerId = req.query.playerId as string | undefined;
      const isActive = req.query.isActive === "true" ? true : req.query.isActive === "false" ? false : undefined;
      const suspensions = await getSuspensions(tournamentId, playerId, isActive);
      const scoped=teamId?suspensions.filter(s=>s.teamId===teamId):suspensions;
      res.json({ suspensions:isOrganizer?scoped:scoped.map(({issuedBy,issuedAt,projectionKey,...s})=>s) });
    } catch (err) {
      next(err);
    }
  },

  async createSuspension(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      if (typeof req.body.tournamentId !== "string") {
        throw new AppError(400, "tournamentId is required", "VALIDATION_ERROR");
      }
      await assertCanManageTournament(authenticatedReq, req.body.tournamentId);
      if (typeof req.body.matchId === "string") {
        const match = await getMatch(req.body.matchId);
        if (match.tournamentId !== req.body.tournamentId) {
          throw new AppError(400, "tournamentId does not match the selected match", "MATCH_TOURNAMENT_MISMATCH");
        }
        await assertCanManageMatch(authenticatedReq, req.body.matchId);
      }
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        playerId: req.body.playerId,
        tournamentId: req.body.tournamentId,
        teamId: req.body.teamId,
        type: req.body.type,
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        reason: req.body.reason,
        matchId: req.body.matchId,
        matchesSuspended: req.body.matchesSuspended,
      };
      throw new AppError(409,"Ban hành án bổ sung qua quyết định kỷ luật có hồ sơ, lý do và căn cứ; không tạo án rời hồ sơ.","DISCIPLINARY_DECISION_REQUIRED");
    } catch (err) {
      next(err);
    }
  },

  async liftSuspension(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const authenticatedReq = req as AuthenticatedRequest;
      const existing = await getSuspension(id);
      await assertCanManageTournament(authenticatedReq, existing.tournamentId);
      const suspension = await liftSuspension(id, authenticatedReq.userId!, req.body.reason);
      res.json({ suspension });
    } catch (err) {
      next(err);
    }
  },

  async checkSuspension(req: Request, res: Response, next: NextFunction) {
    try {
      const { playerId, tournamentId } = req.params;
      const actor = req as AuthenticatedRequest;
      if (!actor.userId || !actor.userRoles?.includes("PLAYER")) throw new AppError(403, "Thông tin treo giò chỉ dành cho chính tài khoản cầu thủ.", "PLAYER_SUSPENSION_FORBIDDEN");
      let ownerResponse: globalThis.Response;
      try {
        ownerResponse = await fetch(new URL(`/internal/players/${encodeURIComponent(playerId)}/ownership`, matchConfig.organizationServiceUrl), {
          headers: { "x-gateway-internal-key": matchConfig.internalApiKey }, signal: AbortSignal.timeout(5000),
        });
      } catch { throw new AppError(503, "Không xác minh được hồ sơ cầu thủ.", "PLAYER_IDENTITY_UNAVAILABLE"); }
      if (!ownerResponse.ok) throw new AppError(503, "Không xác minh được hồ sơ cầu thủ.", "PLAYER_IDENTITY_UNAVAILABLE");
      const owner = await ownerResponse.json() as { playerId?: string; userId?: string | null };
      if (owner.playerId !== playerId || owner.userId !== actor.userId) throw new AppError(403, "Bạn chỉ xem được tư cách thi đấu của chính mình.", "PLAYER_SUSPENSION_FORBIDDEN");
      const matchId = typeof req.query.matchId === "string" ? req.query.matchId : undefined;
      try {
        const isSuspended = await checkPlayerSuspension(playerId, tournamentId, matchId);
        const [sanctions,decisions]=await Promise.all([getSuspensions(tournamentId,playerId),getDisciplinaryDecisions(tournamentId,playerId)]);
        res.json({ isSuspended, status: isSuspended ? 'SUSPENDED' : 'ELIGIBLE',
          // Only the authenticated subject's issued decisions; never expose source dossiers or proofs.
          decisions:decisions.map(d=>({id:d.id,action:d.action,notes:d.notes,issuedAt:d.issuedAt,suspensionId:d.suspensionId})),sanctions:sanctions.map(s=>({
          id:s.id,teamId:s.teamId,matchId:s.matchId,type:s.type,reason:s.reason,startDate:s.startDate,endDate:s.endDate,
          matchesSuspended:s.matchesSuspended,servedMatchIds:s.servedMatchIds??[],statusReason:s.statusReason,isActive:s.isActive,
          origin:s.projectionKey?'AUTOMATIC':'DECISION',remainingMatches:s.matchesSuspended===null?null:s.isActive?Math.max(0,s.matchesSuspended-(s.servedMatchIds?.length??0)):0,
        })) });
      } catch(error) {
        if(error instanceof Error && 'code' in error && String(error.code).startsWith('DISCIPLINE_')) res.json({isSuspended:null,status:'UNDETERMINED',reason:error.message});
        else throw error;
      }
    } catch (err) {
      next(err);
    }
  },

  // Complaints
  async listComplaints(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      const status = req.query.status as string | undefined;
      const teamId = req.query.teamId as string | undefined;
      if ((req.userRoles ?? []).includes("BTC")) {
        await assertCanManageTournament(req, tournamentId);
      } else if ((req.userRoles ?? []).includes("TEAM_CAPTAIN") && teamId) {
        await assertCanSubmitComplaintForTeam(req, teamId);
      } else {
        throw new AppError(403, "Only the tournament organizer or the team's captain may view complaints", "FORBIDDEN");
      }
      const complaints = await getComplaints(tournamentId, status, teamId);
      res.json({ complaints });
    } catch (err) {
      next(err);
    }
  },

  async createComplaint(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      if (typeof req.body.matchId !== "string" || typeof req.body.tournamentId !== "string") {
        throw new AppError(400, "matchId and tournamentId are required", "VALIDATION_ERROR");
      }
      const match = await getMatch(req.body.matchId);
      if (
        match.tournamentId !== req.body.tournamentId ||
        ![match.homeTeamId, match.awayTeamId].includes(req.body.teamId)
      ) {
        throw new AppError(400, "Complaint team and tournament must belong to the selected match", "MATCH_SCOPE_MISMATCH");
      }
      const roles = authenticatedReq.userRoles ?? [];
      if (roles.includes("BTC")) {
        await assertCanManageTournament(authenticatedReq, req.body.tournamentId);
      } else if (roles.includes("TEAM_CAPTAIN")) {
        if (typeof req.body.teamId !== "string") {
          throw new AppError(400, "teamId is required", "VALIDATION_ERROR");
        }
        await assertCanSubmitComplaintForTeam(authenticatedReq, req.body.teamId);
      } else {
        throw new AppError(403, "Only the team's captain or assigned organizer may submit a complaint", "FORBIDDEN");
      }
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        matchId: req.body.matchId,
        tournamentId: req.body.tournamentId,
        teamId: req.body.teamId,
        submittedBy: authenticatedReq.userId,
        complaintType: req.body.complaintType,
        description: req.body.description,
        evidence: req.body.evidence,
      };
      const complaint = await submitComplaint(input);
      res.status(201).json({ complaint });
    } catch (err) {
      next(err);
    }
  },

  async reviewComplaint(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const authenticatedReq = req as AuthenticatedRequest;
      const existing = await getComplaint(id);
      await assertCanManageTournament(authenticatedReq, existing.tournamentId);
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        status: req.body.status,
        decision: req.body.decision,
        decisionReason: req.body.decisionReason,
        expectedVersion:req.body.expectedVersion,
        effect:req.body.effect,
      };
      const complaint = await reviewComplaint(id, input, authenticatedReq.userId);
      res.json({ complaint });
    } catch (err) {
      next(err);
    }
  },

  async listComplaintAppeals(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId } = req.params;
      await assertCanManageTournament(req, tournamentId);
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const appeals = await getComplaintAppeals(tournamentId, status);
      res.json({ appeals });
    } catch (err) { next(err); }
  },

  async supplementComplaint(req:AuthenticatedRequest,res:Response,next:NextFunction){
    try{
      const complaint=await getComplaint(req.params.id);
      await assertCanSubmitComplaintForTeam(req,complaint.teamId);
      if(!req.userId)throw new AppError(401,'Thiếu tài khoản thao tác.','UNAUTHENTICATED');
      const saved=await submitComplaintSupplement(complaint.id,req.userId,{expectedVersion:req.body.expectedVersion,description:req.body.description,evidence:req.body.evidence});
      res.json({complaint:saved});
    }catch(error){next(error);}
  },

  async createComplaintAppeal(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const complaint = await getComplaint(req.params.id);
      if (authenticatedReq.userRoles?.includes("BTC")) {
        await assertCanManageTournament(authenticatedReq, complaint.tournamentId);
      } else if (authenticatedReq.userRoles?.includes("TEAM_CAPTAIN")) {
        await assertCanSubmitComplaintForTeam(authenticatedReq, complaint.teamId);
      } else {
        throw new AppError(403, "Only the original team's captain may appeal this complaint", "FORBIDDEN");
      }
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      const appeal = await submitComplaintAppeal({
        complaintId: complaint.id,
        submittedBy: authenticatedReq.userId,
        description: typeof req.body.description === "string" ? req.body.description : "",
        evidence: typeof req.body.evidence === "string" ? req.body.evidence : undefined,
      });
      res.status(201).json({ appeal });
    } catch (err) { next(err); }
  },

  async getComplaintAppealStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const complaint = await getComplaint(req.params.id);
      if (authenticatedReq.userRoles?.includes("BTC")) {
        await assertCanManageTournament(authenticatedReq, complaint.tournamentId);
      } else if (authenticatedReq.userRoles?.includes("TEAM_CAPTAIN")) {
        await assertCanSubmitComplaintForTeam(authenticatedReq, complaint.teamId);
      } else {
        throw new AppError(403, "Only the team's captain or assigned organizer may view the appeal", "FORBIDDEN");
      }
      const appeal = await getComplaintAppealByComplaintId(complaint.id);
      const availability = authenticatedReq.userId
        ? await getComplaintAppealAvailability(complaint, authenticatedReq.userId, appeal)
        : null;
      res.json({ appeal, availability });
    } catch (err) { next(err); }
  },

  async decideComplaintAppeal(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const appeal = await getComplaintAppeal(req.params.id);
      const complaint = await getComplaint(appeal.complaintId);
      await assertCanManageTournament(authenticatedReq, complaint.tournamentId);
      if (!authenticatedReq.userId) throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      if (!['APPROVED', 'REJECTED'].includes(req.body.status)) {
        throw new AppError(400, "status must be APPROVED or REJECTED", "INVALID_APPEAL_STATUS");
      }
      const decided = await reviewComplaintAppeal(appeal.id, {
        status: req.body.status,
        decisionReason: typeof req.body.decisionReason === "string" ? req.body.decisionReason : "",
      }, authenticatedReq.userId);
      res.json({ appeal: decided, followUpRequired: decided.status === "APPROVED" });
    } catch (err) { next(err); }
  },

  // Disciplinary Decisions
  async listDisciplinaryDecisions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const tournamentId = typeof req.query.tournamentId === "string" ? req.query.tournamentId : "";
      if (!tournamentId) throw new AppError(400, "tournamentId is required", "VALIDATION_ERROR");
      const isOrganizer=req.userRoles?.includes('BTC');
      const teamId=typeof req.query.teamId==='string'?req.query.teamId:undefined;
      if(isOrganizer)await assertCanManageTournament(req,tournamentId);
      else{
        if(!teamId)throw new AppError(403,'Chọn đội thuộc quyền quản lý để xem quyết định.','TEAM_DISCIPLINE_SCOPE_REQUIRED');
        await assertCanSubmitComplaintForTeam(req,teamId);
      }
      const playerId = req.query.playerId as string | undefined;
      const decisions = await getDisciplinaryDecisions(tournamentId, playerId);
      if(isOrganizer){res.json({decisions});return;}
      const {teamDisciplinaryDecisions}=await import('../services/teamDisciplineRead');
      const scoped=await teamDisciplinaryDecisions(decisions,teamId!);
      res.json({decisions:scoped.map(d=>({id:d.id,playerId:d.playerId,matchId:d.matchId,action:d.action,notes:d.notes,issuedAt:d.issuedAt,suspensionId:d.suspensionId}))});
    } catch (err) {
      next(err);
    }
  },

  async createDisciplinaryDecision(req: Request, res: Response, next: NextFunction) {
    try {
      const authenticatedReq = req as AuthenticatedRequest;
      const isBtc = (authenticatedReq.userRoles ?? []).includes("BTC");
      if (isBtc && typeof req.body.complaintId !== "string"&&typeof req.body.administrativeCaseId!=="string") {
        throw new AppError(400, "Cần hồ sơ khiếu nại hoặc báo cáo sự cố thuộc giải được giao.", "COMPLAINT_REQUIRED");
      }
      if(typeof req.body.administrativeCaseId==='string'){const source=await administrativeDisciplineSource(req.body.administrativeCaseId);await assertCanManageTournament(authenticatedReq,source.tournament_id);}
      if (typeof req.body.complaintId === "string") {
        const complaint = await getComplaint(req.body.complaintId);
        await assertCanManageTournament(authenticatedReq, complaint.tournamentId);
      }
      if (!authenticatedReq.userId) {
        throw new AppError(401, "Missing user authentication", "UNAUTHENTICATED");
      }
      const input = {
        complaintId: req.body.complaintId,
        administrativeCaseId:req.body.administrativeCaseId,
        expectedCaseVersion:req.body.expectedCaseVersion,
        teamId:req.body.teamId,
        playerId: req.body.playerId,
        action: req.body.action,
        additionalMatchesSuspended: req.body.additionalMatchesSuspended,
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        notes: req.body.notes,
      };
      const decision = await issueDisciplinaryDecision(input, authenticatedReq.userId);
      res.status(201).json({ decision });
    } catch (err) {
      next(err);
    }
  },
};
