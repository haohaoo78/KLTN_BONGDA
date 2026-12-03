import type {Request,Response,NextFunction} from 'express';
import {getCareerStatistics} from '../services/careerStatisticsService';
import {AppError} from '../lib/errors';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function careerStatistics(req:Request,res:Response,next:NextFunction){
 try{const filter=req.query.tournamentId;if(!uuid.test(req.params.id)||filter!==undefined&&(typeof filter!=='string'||!uuid.test(filter)))throw new AppError(400,'Mã hồ sơ hoặc giải không hợp lệ.','VALIDATION_ERROR');
  res.setHeader('Cache-Control','no-store');res.json(await getCareerStatistics(req.params.kind as 'players'|'teams',req.params.id,filter as string|undefined));
 }catch(error){next(error)}
}
