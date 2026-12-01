import type { Response,NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/gatewayUser";
import { assertCanManageMatch, assertCanManageTournament } from "../scheduling/authorization";
import { getMatch } from "../services/matchService";
import { demoTimeWorkspace,changeDemoTime } from "../services/matchDemoTimeService";
import { config } from "../config";
import { AppError } from "../lib/errors";
const validId=(id:string)=>{if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new AppError(400,"Mã trận không hợp lệ.","VALIDATION_ERROR");};

export const matchDemoTimeController={
 async get(req:AuthenticatedRequest,res:Response,next:NextFunction){try{
  if(!["development","test"].includes(config.nodeEnv)||!config.matchDemoModeEnabled)throw new AppError(403,"Demo thời gian đang tắt.","DEMO_TIME_DISABLED");
  validId(req.params.matchId);
  const complaintId=typeof req.query.complaintId==="string"?req.query.complaintId:undefined;
  if(complaintId)validId(complaintId);
  await assertCanManageMatch(req,req.params.matchId,"READ");res.json(await demoTimeWorkspace(req.params.matchId,complaintId));
 }catch(error){next(error);}},
 async change(req:AuthenticatedRequest,res:Response,next:NextFunction){try{
  validId(req.params.matchId);
  if(!["development","test"].includes(config.nodeEnv)||!config.matchDemoModeEnabled)throw new AppError(403,"Demo Mode bị vô hiệu hóa ở môi trường này.","DEMO_TIME_DISABLED");
  const deadlineAction=["COMPLAINT_END","APPEAL_END"].includes(req.body?.action);
  const organizerDeadline=deadlineAction&&Boolean(req.userRoles?.includes("BTC"));
  if(req.body?.complaintId)validId(req.body.complaintId);
  if(req.body?.teamId)validId(req.body.teamId);
  if(organizerDeadline)await assertCanManageTournament(req,(await getMatch(req.params.matchId)).tournamentId);
  else await assertCanManageMatch(req,req.params.matchId,"FINALIZE");
  res.json(await changeDemoTime(req.params.matchId,req.userId!,req.body,organizerDeadline));
 }catch(error){next(error);}}
};
