"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { restoreSQL } = require("../data-mode/snapshot.cjs");

test("isolated PostgreSQL: restore preserves sequence, constraints, trigger and ledger",
  { skip: !process.env.SFL_SNAPSHOT_TEST_DOCKER }, () => {
    const target = {
      database: "sfl_demo_match",
      tables: ["parent", "child", "audit"],
      constraints: [["child", "child_parent_fk", "f", "FOREIGN KEY (parent_id) REFERENCES public.parent(id)"]],
      triggers: [["child", "child_audit", "O"]],
    };
    const payload = [
      "COPY public.child (id,parent_id) FROM stdin;",
      "7\t4", "\\.",
      "COPY public.parent (id) FROM stdin;",
      "4", "\\.",
      "SELECT pg_catalog.setval('public.parent_id_seq', 4, true);",
      "SELECT pg_catalog.setval('public.child_id_seq', 7, true);",
    ].join("\n");
    const restore = restoreSQL(target,payload,"2026-12-11",0);
    const script = `
set -eu
scratch=$(mktemp -d)
chown postgres:postgres "$scratch"
gosu postgres initdb -D "$scratch/data" -A trust >/dev/null
gosu postgres pg_ctl -D "$scratch/data" -l "$scratch/log" -o "-k $scratch -c listen_addresses=''" -w start >/dev/null
trap 'gosu postgres pg_ctl -D "$scratch/data" -m immediate -w stop >/dev/null' EXIT
export PGHOST="$scratch"
psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
CREATE ROLE sfl_demo_migrator LOGIN NOSUPERUSER;
CREATE ROLE sfl_demo_reset LOGIN NOSUPERUSER IN ROLE sfl_demo_migrator;
CREATE DATABASE sfl_demo_match OWNER sfl_demo_migrator;
COMMENT ON DATABASE sfl_demo_match IS 'sanco-data-mode:demo:v1';
SQL
psql -X -U sfl_demo_migrator -d sfl_demo_match -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE parent(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY);
CREATE TABLE child(id bigserial PRIMARY KEY, parent_id int NOT NULL,
  CONSTRAINT child_parent_fk FOREIGN KEY(parent_id) REFERENCES parent(id));
CREATE TABLE audit(child_id bigint);
CREATE FUNCTION log_child() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN INSERT INTO audit VALUES(NEW.id); RETURN NEW; END;
$f$;
CREATE TRIGGER child_audit AFTER INSERT ON child FOR EACH ROW EXECUTE FUNCTION log_child();
CREATE TABLE sfl_schema_migrations(version int PRIMARY KEY);
INSERT INTO sfl_schema_migrations VALUES(1);
INSERT INTO parent DEFAULT VALUES;
INSERT INTO child(parent_id) VALUES(1);
SQL
psql -X -U sfl_demo_reset -d sfl_demo_match -v ON_ERROR_STOP=1 <<'SQL'
${restore}
DO $f$
DECLARE p int; c bigint;
BEGIN
  IF (SELECT count(*) FROM audit) <> 0 THEN RAISE EXCEPTION 'trigger fired during copy'; END IF;
  INSERT INTO parent DEFAULT VALUES RETURNING id INTO p;
  INSERT INTO child(parent_id) VALUES(p) RETURNING id INTO c;
  IF p <> 5 OR c <> 8 OR (SELECT count(*) FROM audit WHERE child_id=8) <> 1
    OR (SELECT count(*) FROM sfl_schema_migrations WHERE version=1) <> 1
  THEN RAISE EXCEPTION 'sequence, trigger or ledger not preserved'; END IF;
  BEGIN
    INSERT INTO child(parent_id) VALUES(-1);
    RAISE EXCEPTION 'missing foreign key';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$f$;
SQL
`;
    const result = spawnSync(process.env.SFL_SNAPSHOT_TEST_DOCKER, [
      "run", "--rm", "--pull", "never", "--network", "none", "-i",
      "--tmpfs", "/var/lib/postgresql/data", "--entrypoint", "sh", "postgres:16-alpine", "-s",
    ], { encoding: "utf8", input: script, timeout: 90_000 });
    assert.equal(result.status, 0, result.error?.message ?? result.stderr);
  });
