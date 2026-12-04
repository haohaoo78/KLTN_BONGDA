import type { PoolClient } from 'pg';
import { AppError } from '../lib/errors';

/** Called inside the draw publication transaction, after locking the tournament. */
export async function readDrawRegulationSnapshot(client: Pick<PoolClient, 'query'>, tournamentId: string) {
  const result = await client.query(`SELECT t.competition_format, to_jsonb(r) AS rules,
    (SELECT jsonb_build_object('id',o.id,'baseRegulationVersion',o.base_regulation_version,
      'revision',o.revision,'rules',o.rules)
      FROM regulation_operation_rules o WHERE o.tournament_id=t.id AND o.status='PUBLISHED'
        AND o.base_regulation_version=r.published_version ORDER BY o.revision DESC LIMIT 1) AS operation_rules,
    ARRAY(SELECT criterion FROM tournament_ranking_criteria WHERE tournament_id=t.id ORDER BY priority) AS ranking_criteria
    FROM tournaments t JOIN tournament_rules r ON r.tournament_id=t.id
    WHERE t.id=$1 AND r.published_version>0 AND r.published_at IS NOT NULL
      AND EXISTS (SELECT 1 FROM regulation_versions v WHERE v.tournament_id=t.id AND v.version=r.published_version)
    FOR SHARE OF t,r`, [tournamentId]);
  const row = result.rows[0];
  if (!row) throw new AppError(409, 'Cần có phiên bản điều lệ chính thức trước khi công bố kết quả bốc thăm.', 'DRAW_REGULATION_REQUIRED');
  const rules = Object.fromEntries(Object.entries(row.rules as Record<string, unknown>)
    .filter(([key]) => !['tournament_id', 'updated_at', 'published_by'].includes(key))
    .map(([key, value]) => [key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()), value]));
  return { regulationVersion: row.rules.published_version as number, competitionFormat: row.competition_format,
    rankingCriteria: row.ranking_criteria, rules, operationRulesSnapshot: row.operation_rules ?? null };
}
