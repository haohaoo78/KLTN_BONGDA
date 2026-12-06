export const MAX_SUPPLEMENT_SUBMISSIONS = 3;
export const SUPPLEMENT_SUBMISSION_NOTE = "Đội nộp bổ sung theo yêu cầu của BTC.";

// New submissions are explicitly marked. The preceding version's review event
// identifies older supplement submissions; ordinary captain edits do not count.
export function supplementSubmissionCountSql(registrationId: string): string {
  return `(SELECT COUNT(DISTINCT sent.version)::integer
    FROM team_registration_versions sent
    WHERE sent.registration_id = ${registrationId} AND sent.action = 'RESUBMITTED'
      AND (sent.note = '${SUPPLEMENT_SUBMISSION_NOTE}' OR EXISTS (
        SELECT 1 FROM team_registration_versions requested
        WHERE requested.registration_id = sent.registration_id
          AND requested.version = sent.version - 1
          AND requested.action IN ('NEEDS_SUPPLEMENT', 'REVISION_REQUIRED')
          AND NOT EXISTS (
            SELECT 1 FROM team_registration_versions rejected
            WHERE rejected.registration_id = requested.registration_id
              AND rejected.version = requested.version AND rejected.action = 'REJECTED'
              AND rejected.created_at >= requested.created_at
          )
      )))`;
}
