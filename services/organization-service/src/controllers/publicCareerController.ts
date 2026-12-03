import type { Request,Response,NextFunction } from 'express';
import {playerCareerSource,teamCareerSource,sportingIdentities,findOwnSportProfile} from '../repositories/publicCareerRepository';
import {AppError} from '../lib/errors';
import type {AuthenticatedRequest} from '../middleware/gatewayUser';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function ownSportProfile(req:Request,res:Response,next:NextFunction){
 try{const userId=(req as AuthenticatedRequest).userId;if(!userId)throw new AppError(401,'Vui lòng đăng nhập.','UNAUTHENTICATED');
  res.json(await findOwnSportProfile(userId));
 }catch(error){next(error)}
}
export async function publicCareerSource(req:Request,res:Response,next:NextFunction){
 try{if(!uuid.test(req.params.id))throw new AppError(400,'Mã hồ sơ không hợp lệ.','VALIDATION_ERROR');
  res.json(req.params.kind==='players'?await playerCareerSource(req.params.id):await teamCareerSource(req.params.id));
 }catch(error){next(error)}
}
export async function getSportingIdentities(req:Request,res:Response,next:NextFunction){
 try{const {playerIds=[],teamIds=[]}=req.body??{};
  if(!Array.isArray(playerIds)||!Array.isArray(teamIds)||playerIds.length>2000||teamIds.length>1000||[...playerIds,...teamIds].some(id=>typeof id!=='string'||!uuid.test(id)))throw new AppError(400,'Danh sách hồ sơ không hợp lệ.','VALIDATION_ERROR');
  res.json(await sportingIdentities(playerIds,teamIds));
 }catch(error){next(error)}
}
