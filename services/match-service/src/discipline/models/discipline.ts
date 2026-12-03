export type CardType = "YELLOW" | "RED";

export interface Card {
  eventKind?: string | null;
  phase?: string | null;
  id: string;
  playerId: string;
  matchId: string;
  tournamentId: string;
  teamId: string;
  cardType: CardType;
  minute: number | null;
  reason: string | null;
  issuedBy: string;
  issuedAt: string;
}

export interface CardCreateInput {
  playerId: string;
  matchId: string;
  tournamentId: string;
  teamId: string;
  cardType: CardType;
  minute?: number;
  reason?: string;
  sourceEventId?: string;
}

export type SuspensionType = "YELLOW_CARDS" | "RED_CARD" | "DISCIPLINARY";

export interface Suspension {
  projectionKey?: string | null;
  scopeStage?: string | null;
  statusReason?: string | null;
  servedMatchIds?: string[];
  id: string;
  playerId: string;
  tournamentId: string;
  teamId: string;
  type: SuspensionType;
  startDate: string;
  endDate: string | null;
  reason: string | null;
  matchId: string | null;
  issuedBy: string;
  issuedAt: string;
  isActive: boolean;
  matchesSuspended: number | null;
}

export interface SuspensionCreateInput {
  scopeStage?:string|null;
  ruleSnapshot?:unknown;
  playerId: string;
  tournamentId: string;
  teamId: string;
  type: SuspensionType;
  startDate: string;
  endDate?: string;
  reason?: string;
  matchId?: string;
  sourceCardId?: string;
  matchesSuspended?: number | null;
}

export type ComplaintStatus = "PENDING" | "UNDER_REVIEW" | "NEEDS_SUPPLEMENT" | "APPROVED" | "REJECTED" | "CLOSED";

export interface Complaint {
  version: number;
  reviewHistory: Array<{id:string;actorId:string;createdAt:string;before:Record<string,unknown>;after:Record<string,unknown>}>;
  id: string;
  matchId: string;
  tournamentId: string;
  teamId: string;
  submittedBy: string;
  complaintType: string;
  description: string;
  evidence: string | null;
  status: ComplaintStatus;
  submittedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  decision: string | null;
  decisionReason: string | null;
}

export interface ComplaintCreateInput {
  deadlineSnapshot?: unknown;
  matchId: string;
  tournamentId: string;
  teamId: string;
  submittedBy: string;
  complaintType: string;
  description: string;
  evidence?: string;
}

export interface ComplaintUpdateInput {
  expectedVersion?: number;
  effect?:ComplaintDecisionEffect;
  status?: ComplaintStatus;
  decision?: string;
  decisionReason?: string;
}
export type ComplaintDecisionEffect={type:'NONE'|'LIFT_SUSPENSION'|'REPLACE_SUSPENSION';suspensionId?:string;remainingMatches?:number;startDate?:string;endDate?:string};

export type ComplaintAppealStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ComplaintAppeal {
  finalDecision?:Record<string,unknown>|null;
  id: string;
  complaintId: string;
  submittedBy: string;
  description: string;
  evidence: string | null;
  status: ComplaintAppealStatus;
  submittedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  decisionReason: string | null;
  originalDecision: {
    status: ComplaintStatus;
    reviewedBy: string | null;
    reviewedAt: string | null;
    decision: string | null;
    decisionReason: string | null;
  } | null;
}

export interface ComplaintAppealCreateInput {
  deadlineSnapshot?: unknown;
  complaintId: string;
  submittedBy: string;
  description: string;
  evidence?: string;
}

export interface ComplaintAppealReviewInput {
  status: Exclude<ComplaintAppealStatus, "PENDING">;
  decisionReason: string;
}

export interface DisciplinaryDecision {
  matchId?:string|null;
  teamId?:string|null;
  administrativeCaseId?:string|null;
  id: string;
  complaintId: string | null;
  playerId: string | null;
  action: string;
  additionalMatchesSuspended: number | null;
  startDate: string | null;
  endDate: string | null;
  issuedBy: string;
  issuedAt: string;
  notes: string | null;
  suspensionId: string | null;
}

export interface DisciplinaryDecisionCreateInput {
  complaintId?: string;
  administrativeCaseId?:string;
  expectedCaseVersion?:number;
  teamId?:string;
  playerId?: string;
  action: string;
  additionalMatchesSuspended?: number;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export type AdministrativeDisciplineBasis={caseId:string;version:number;resolvedAt:unknown;tournamentId:string;matchId:string;teamId:string;submittedBy:string;snapshot:unknown;rules:unknown};
