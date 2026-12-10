import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/gatewayUser";
import { advanceTournamentDemoTime, tournamentDemoWorkspace } from "../services/tournamentDemoTimeService";
import { tournamentDemoEnabled } from "../services/tournamentTime";
import { AppError } from "../lib/errors";

export const tournamentDemoTimeController = {
  async get(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!await tournamentDemoEnabled()) throw new AppError(403, "Demo thời gian đang tắt.", "DEMO_TIME_DISABLED");
      res.json(await tournamentDemoWorkspace(req.params.tournamentId));
    } catch (error) { next(error); }
  },
  async change(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (req.body?.action === "REGISTRATION_CLOSE") throw new AppError(400, "Dùng API registration-control hiện có với TEST_CLOSE.", "DEMO_TIME_USE_REGISTRATION_CONTROL");
      res.json(await advanceTournamentDemoTime(req.params.tournamentId, req.userId!, req.body?.action, req.body?.expectedRevision));
    } catch (error) { next(error); }
  },
};
