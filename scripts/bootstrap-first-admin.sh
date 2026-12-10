#!/usr/bin/env bash
set -euo pipefail

die() { printf 'Admin bootstrap: %s\n' "$*" >&2; exit 1; }
[[ "$(uname -s)" == Linux && $EUID -eq 0 && -S /var/run/docker.sock && -t 0 ]] ||
  die 'run interactively as root on the Linux VPS'
root=/root/sanco
[[ -f "$root/.deploy/current" ]] || die 'no verified VPS release'
exec 9>"$root/.local-legacy-config/system-test-data/ubuntu-seed.lock"
flock -n 9 || die 'another deployment or seed operation is in progress'
docker_local() { env -i PATH=/usr/bin:/bin HOME=/root docker --host unix:///var/run/docker.sock "$@"; }
container_for() {
  docker_local ps -q --filter label=com.docker.compose.project=student-football-league --filter "label=com.docker.compose.project.working_dir=$root" --filter "label=com.docker.compose.service=$1"
}
auth=$(container_for auth-service)
pg=$(container_for postgres)
[[ "$auth" =~ ^[a-f0-9]{12,64}$ && "$pg" =~ ^[a-f0-9]{12,64}$ ]] || die 'expected exactly one Auth and PostgreSQL container in the verified VPS project'
docker_local exec "$auth" node -e 'const e=process.env; if(e.NODE_ENV!=="production" || !/^https:\/\//.test(e.APP_PUBLIC_URL??"") || new URL(e.ACCOUNT_DATABASE_URL).hostname!=="postgres" || new URL(e.ACCOUNT_DATABASE_URL).pathname!=="/sfl_user") process.exit(1)' ||
  die 'the running Auth is not connected to the production account database'

read -r -p 'Verified account UUID from /api/users/me: ' user_id
[[ "$user_id" =~ ^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$ ]] || die 'invalid UUID'
read -r -p 'Verified account email: ' user_email
[[ "$user_email" =~ ^[^[:space:]@]+@[^[:space:]@]+$ ]] || die 'invalid email'
read -r -p "Type GRANT FIRST ADMIN to confirm $user_email ($user_id): " confirmation
[[ "$confirmation" == 'GRANT FIRST ADMIN' ]] || die 'not confirmed'

docker_local exec -i "$pg" sh -ec 'exec psql -X -v ON_ERROR_STOP=1 -v user_id="$1" -v user_email="$2" -U "$POSTGRES_USER" -d sfl_user' sh "$user_id" "$user_email" <<'SQL'
BEGIN;
SET LOCAL lock_timeout = '3s';
LOCK TABLE users, user_roles IN SHARE ROW EXCLUSIVE MODE;
SELECT NOT EXISTS(SELECT 1 FROM user_roles WHERE role = 'ADMIN')
  AND EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = :'user_id'::uuid AND lower(u.email) = lower(:'user_email')
      AND u.is_active AND u.email_verified AND u.account_status = 'ACTIVE'
      AND lower(u.email) NOT LIKE 'sancodemo.%@gmail.com'
      AND NOT EXISTS (SELECT 1 FROM demo_account_registry r WHERE r.user_id = u.id)
      AND EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role = 'VIEWER')
      AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role <> 'VIEWER')
  ) AS eligible \gset
\if :eligible
  INSERT INTO user_roles(user_id, role) VALUES (:'user_id'::uuid, 'ADMIN');
  INSERT INTO account_profile_history(user_id, changes)
  VALUES (:'user_id'::uuid, '{"action":"VPS_FIRST_ADMIN_BOOTSTRAP","source":"VPS_ROOT_OPERATOR","role":"ADMIN"}'::jsonb);
  COMMIT;
\else
  \echo Refused: already has an Admin or selected account is not an eligible verified Viewer.
  SELECT 1/0;
\endif
SQL
printf '%s\n' 'First Admin granted. Sign out and sign in again; no password or email verification was changed.'
