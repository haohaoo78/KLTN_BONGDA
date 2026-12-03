/** Recover only from immutable, officially published bases captured before the draw. */
export const liveDrawRegulationSnapshotSql = `
  WITH candidates AS (
    SELECT d.id AS draw_id, s.id AS supplement_id, s.base_snapshot
    FROM tournament_draw_versions d
    JOIN regulation_operation_rules s ON s.tournament_id=d.tournament_id
    WHERE d.published_at IS NOT NULL
      AND (d.config->'fixtureRegulationSnapshot' IS NULL OR d.config->'fixtureRegulationSnapshot'='null'::jsonb)
      AND s.status='PUBLISHED' AND s.published_at<=d.published_at
      AND s.base_snapshot->>'regulationVersion'=s.base_regulation_version::text
      AND jsonb_typeof(s.base_snapshot->'rules')='object'
      AND jsonb_typeof(s.base_snapshot->'rankingCriteria')='array'
      AND s.base_snapshot->>'competitionFormat' IN ('ROUND_ROBIN','GROUP_AND_KNOCKOUT','KNOCKOUT')
  ), unambiguous AS (
    SELECT draw_id FROM candidates GROUP BY draw_id HAVING COUNT(DISTINCT base_snapshot)=1
  ), recovery AS (
    SELECT DISTINCT ON (c.draw_id) c.* FROM candidates c JOIN unambiguous u USING(draw_id)
    ORDER BY c.draw_id,c.supplement_id
  )
  UPDATE tournament_draw_versions d SET config=d.config||jsonb_build_object(
    'fixtureRegulationSnapshot',r.base_snapshot-'source'-'footballFormat',
    'fixtureRegulationRecovery',jsonb_build_object('migration',29,'sourceSupplementId',r.supplement_id,'recoveredAt',NOW()))
  FROM recovery r WHERE d.id=r.draw_id;
`;
