/** Additive DEV/TEST metadata. No tournament dates, rules or workflow states are rewritten. */
export const tournamentDemoTimeSql = `
  CREATE TABLE tournament_demo_times (
    tournament_id UUID PRIMARY KEY REFERENCES tournaments(id),
    offset_milliseconds BIGINT NOT NULL CHECK (offset_milliseconds >= 0),
    revision INTEGER NOT NULL CHECK (revision > 0),
    updated_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE tournament_demo_time_history (
    id BIGSERIAL PRIMARY KEY,
    tournament_id UUID NOT NULL REFERENCES tournaments(id),
    revision INTEGER NOT NULL,
    action TEXT NOT NULL,
    actor_id UUID NOT NULL,
    real_time TIMESTAMPTZ NOT NULL,
    effective_time TIMESTAMPTZ NOT NULL,
    UNIQUE (tournament_id, revision)
  );
  CREATE FUNCTION protect_tournament_demo_time_history() RETURNS trigger AS $$
  BEGIN RAISE EXCEPTION 'Demo time history is append-only'; END; $$ LANGUAGE plpgsql;
  CREATE TRIGGER protect_tournament_demo_time_history BEFORE UPDATE OR DELETE ON tournament_demo_time_history
    FOR EACH ROW EXECUTE FUNCTION protect_tournament_demo_time_history();
`;
