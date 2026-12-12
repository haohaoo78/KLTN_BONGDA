#!/usr/bin/env bash
set -euo pipefail
umask 077

die() { printf 'Deploy: %s\n' "$*" >&2; exit 1; }
resolve_node() {
  local candidate major
  candidate=$(command -v node 2>/dev/null || true)
  for candidate in "$candidate" /usr/bin/node /usr/local/bin/node /root/.nvm/versions/node/v22.24.0/bin/node; do
    [[ -n "$candidate" && -x "$candidate" ]] || continue
    major=$("$candidate" -p 'process.versions.node.split(".")[0]' 2>/dev/null) || continue
    if [[ "$major" =~ ^[0-9]+$ ]] && (( major >= 20 )); then
      printf '%s\n' "$(realpath -e -- "$candidate")"
      return 0
    fi
  done
  return 1
}
mode=${1:-}
[[ "$mode" =~ ^(deploy|resume|rollback|health)$ && -n "${2:-}" ]] || die 'usage: deploy-vps.sh deploy ROOT SHA BUNDLE | resume ROOT SHA | rollback ROOT | health ROOT'
[[ "$(uname -s)" == Linux && -S /var/run/docker.sock ]] || die 'run on the Linux Docker host, not via a remote Docker context'
root=$(realpath -e -- "$2")
[[ -f "$root/.env" ]] || die 'the server .env must already exist'
state="$root/.deploy"
mkdir -p -- "$state/releases" "$root/.local-legacy-config/system-test-data"
# Also serialize against the operator's Ubuntu seed/reset command.
lock_file="$root/.local-legacy-config/system-test-data/ubuntu-seed.lock"
[[ ! -L "$lock_file" ]] || die 'operation lock cannot be a symbolic link'
exec 9>>"$lock_file"
flock -n 9 || die 'a deployment or seed is already in progress'

mode_dir="$root/.local-legacy-config/data-mode"
pending="$state/operation.pending"
managed=false
if [[ "$mode" != health ]]; then
  journal="$mode_dir/state.json"
  [[ ! -e "$mode_dir/operation.lock" && ! -L "$mode_dir/operation.lock" &&
     ! -e "$mode_dir/ui/public/maintenance" && ! -L "$mode_dir/ui/public/maintenance" ]] ||
    die 'data-mode maintenance or legacy lock is present; recover the journal first'
  if [[ -e "$journal" || -L "$journal" ]]; then
    [[ ! -L "$journal" && -f "$journal" ]] || die 'invalid data-mode journal'
    if jq -e '.phase == "unmanaged" and .activeMode == null and .requestedMode == null and
             .snapshotResetPending != true and .pendingSeedRun == null' "$journal" >/dev/null; then
      [[ ! -e "$mode_dir/baseline.private.json" && ! -L "$mode_dir/baseline.private.json" ]] ||
        die 'unmanaged state with an existing baseline: inspect the journal first'
    else
      [[ "$mode" == deploy && ! -e "$pending" && ! -L "$pending" &&
         -f "$mode_dir/baseline.private.json" && ! -L "$mode_dir/baseline.private.json" ]] ||
        die 'only a new signed deploy can update a healthy managed runtime; inspect interrupted operations first'
      jq -e '.phase == "active" and .activeMode == "real" and .requestedMode == "real" and
             .snapshotResetPending != true and .pendingSeedRun == null and .privateVerifier != true and .recoveryFailure == null' \
        "$journal" >/dev/null || die 'switch to Real and resolve any unfinished Demo operation before updating'
      managed=true
    fi
  else
    [[ ! -e "$mode_dir/baseline.private.json" && ! -L "$mode_dir/baseline.private.json" ]] ||
      die 'baseline without a data-mode journal: inspect the host before updating'
  fi
fi

project=student-football-league
docker_local() { env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock "$@"; }
services=(auth-service organization-service tournament-service match-service notification-service api-gateway web-client)
jobs=(auth-migrate organization-migrate tournament-migrate match-migrate notification-migrate)
image_keys=(SFL_AUTH_IMAGE SFL_ORGANIZATION_IMAGE SFL_TOURNAMENT_IMAGE SFL_MATCH_IMAGE SFL_NOTIFICATION_IMAGE SFL_GATEWAY_IMAGE SFL_WEB_IMAGE)
valid_sha() { [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
read_pointer() {
  local result
  result=$(cat -- "$1") || return 1
  valid_sha "$result" || return 1
  printf '%s\n' "$result"
}
set_pointer() { printf '%s\n' "$2" > "$state/$1.tmp"; mv -f -- "$state/$1.tmp" "$state/$1"; }

prepare_postgres_init() {
  local directory="$state/releases/$1/infrastructure/postgres/init"
  local sql="$directory/01-create-databases.sql"
  [[ -d "$directory" && "$(realpath -e -- "$directory")" == "$directory" && -f "$sql" && ! -L "$sql" ]] ||
    die 'missing or unsafe PostgreSQL init assets in the release'
  # The signed archive is extracted with umask 077. Only expose these public
  # init assets to the postgres user through its read-only bind mount.
  chmod 0755 -- "$directory"
  chmod 0644 -- "$sql"
}

release_compose() {
  local revision=$1 directory key image index
  shift
  valid_sha "$revision" || return 1
  directory="$state/releases/$revision"
  local -a image_environment=()
  for index in "${!services[@]}"; do
    key=${services[index]}
    image=$(awk -v service="$key" '$1==service {print $2}' "$directory/images.lock") || return 1
    [[ "$image" =~ ^ghcr\.io/[a-z0-9._-]+/[a-z0-9._-]+/$key@sha256:[0-9a-f]{64}$ ]] || return 1
    image_environment+=("${image_keys[index]}=$image")
  done
  env -i PATH="$PATH" HOME="$HOME" "SFL_RELEASE_DIR=$directory" "${image_environment[@]}" \
    docker --host unix:///var/run/docker.sock compose --project-directory "$root" --project-name "$project" \
    --env-file "$root/.env" -f "$directory/docker-compose.yml" -f "$directory/docker-compose.vps.yml" --profile apps "$@"
}

check_model() {
  # Never print rendered Compose: it contains production secrets.
  release_compose "$1" config --format json | jq -er '
    def nondefault: type == "string" and length >= 24 and (test("^(dev-|replace-with-|sfl_dev_password)") | not);
    .services as $s | $s["auth-service"].environment as $auth
    | $auth.APP_PUBLIC_URL as $url
    | select($url | test("^https://[a-zA-Z0-9.-]+(:[0-9]+)?$|^http://localhost:5173$"))
    | select($auth.NODE_ENV == "production" or $auth.NODE_ENV == "development" or $auth.NODE_ENV == "test")
    | select(if $auth.NODE_ENV == "production" then
        ($url | startswith("https://")) and $auth.COOKIE_SECURE == "true"
        and ($auth.SESSION_SECRET | nondefault) and ($auth.INTERNAL_API_KEY | nondefault)
        and ($s.postgres.environment.POSTGRES_PASSWORD | nondefault)
      else $url == "http://localhost:5173" end)
    | select(all($s[] | (.ports // [])[]; .host_ip == "127.0.0.1" or .host_ip == "::1"))
    | select(all(["auth-service","notification-service","tournament-service","match-service","api-gateway"][];
        $s[.].environment.APP_PUBLIC_URL == $url))
    | select($s["auth-service"].environment.CLIENT_URL == $url and $s["notification-service"].environment.CLIENT_URL == $url)
    | select(($auth.SEED_DEMO_USERS // "false") == "false")
    | $url'
}

infra_healthy() {
  local service container
  for service in postgres redis; do
    container=$(release_compose "$1" ps -q "$service") || return 1
    [[ -n "$container" && "$(docker_local inspect --format '{{.State.Health.Status}}' "$container")" == healthy ]] || return 1
  done
}

check_initial_databases() {
  local query count
  query="SELECT count(*) FROM pg_database WHERE datallowconn AND datname IN ('sfl_auth','sfl_user','sfl_team','sfl_tournament','sfl_match','sfl_scheduling','sfl_discipline','sfl_notification')"
  count=$(release_compose "$1" exec -T postgres sh -ec 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "$1"' sh "$query") ||
    die 'cannot verify the eight initial databases'
  [[ "$count" == 8 ]] || die 'one or more initial databases are missing; investigate without deleting any volume'
}

health() {
  local revision=$1 origin=$2 service directory code stream_origin=$2
  infra_healthy "$revision" || return 1
  for service in "${services[@]}"; do
    local container
    container=$(release_compose "$revision" ps -q "$service") || return 1
    [[ -n "$container" ]] || return 1
    [[ "$(docker_local inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container")" =~ ^(healthy|running)$ ]] || return 1
  done
  for service in auth-service tournament-service match-service notification-service api-gateway; do
    release_compose "$revision" exec -T "$service" node -e 'const e=process.env,[origin,service]=process.argv.slice(1); const aliasRequired=["auth-service","notification-service"].includes(service); if(e.APP_PUBLIC_URL!==origin || ((aliasRequired || e.CLIENT_URL!==undefined) && e.CLIENT_URL!==origin))process.exit(1)' "$origin" "$service" || return 1
  done
  curl --fail --silent --show-error --max-time 10 http://127.0.0.1:5173/health >/dev/null || return 1
  [[ "$origin" != https://* ]] || curl --fail --silent --show-error --max-time 12 "$origin/health" >/dev/null || return 1
  [[ "$origin" != http://localhost:5173 ]] || stream_origin=http://127.0.0.1:5173
  directory=$(mktemp -d) || return 1
  code=0
  curl --silent --show-error --no-buffer --max-time 5 -D "$directory/headers" -o "$directory/body" "$stream_origin/api/matches/live/stream" 2>/dev/null || code=$?
  if [[ "$code" != 0 && "$code" != 28 ]] || ! grep -Eq '^HTTP/[^ ]+ 200([[:space:]]|$)' "$directory/headers" ||
     ! grep -qi '^content-type: text/event-stream' "$directory/headers" || [[ ! -s "$directory/body" ]]; then
    rm -f -- "$directory/headers" "$directory/body"; rmdir -- "$directory"; return 1
  fi
  rm -f -- "$directory/headers" "$directory/body"; rmdir -- "$directory"
}

activate() {
  local revision=$1 origin=$2
  release_compose "$revision" up -d --no-deps --no-build --pull never --wait --wait-timeout 180 "${services[@]}" &&
    health "$revision" "$origin"
}

pull_release() {
  local revision=$1 attempt
  shift
  for attempt in 1 2 3 4 5; do
    if release_compose "$revision" pull "$@"; then return 0; fi
    [[ "$attempt" == 5 ]] || sleep $((attempt * 5))
  done
  return 1
}

refresh_demo_dispatcher() {
  local revision=$1 unit=/etc/systemd/system/sanco-demo-watch.service tmp
  [[ -f "$unit" && ! -L "$unit" ]] || return 0
  grep -Fqx 'Description=San Co Demo operation dispatcher' "$unit" || return 0
  tmp=$(mktemp)
  awk -v command="ExecStart=$node_bin $state/releases/$revision/scripts/demo-ui.cjs watch" '
    /^ExecStart=.*demo-ui\.cjs watch$/ { print command; next }
    { print }
  ' "$unit" > "$tmp"
  if ! cmp -s "$tmp" "$unit"; then
    chown --reference="$unit" "$tmp"
    chmod --reference="$unit" "$tmp"
    mv -- "$tmp" "$unit"
    systemctl daemon-reload
  else
    rm -f -- "$tmp"
  fi
  systemctl restart sanco-demo-watch.service
}

active=''
if [[ -e "$state/current" ]]; then active=$(read_pointer "$state/current") || die 'invalid current pointer'; fi
if [[ "$managed" == true ]]; then
  [[ -n "$active" && -f "$state/verified/$active" ]] || die 'managed runtime has no verified current release'
  node_bin=$(resolve_node) || die 'managed deploy needs Node 20+; checked PATH, /usr/bin, /usr/local/bin and root NVM Node v22.24.0'
fi
if [[ "$mode" == resume ]]; then
  wanted=${3:-}
  valid_sha "$wanted" || die 'invalid resume SHA'
  [[ -z "$active" && -f "$state/initial" && "$(read_pointer "$state/initial")" == "$wanted" ]] ||
    die 'resume only accepts the original incomplete first-install SHA; it cannot switch versions'
  [[ "$(realpath -e -- "$state/releases/$wanted")" == "$state/releases/$wanted" &&
     -f "$state/releases/$wanted/release-commit" && "$(cat "$state/releases/$wanted/release-commit")" == "$wanted" ]] ||
    die 'the original verified release bundle is missing or does not match the requested SHA'
elif [[ "$mode" != deploy ]]; then
  [[ -n "$active" ]] || die 'no verified release'
  if [[ "$mode" == health ]]; then
    origin=$(check_model "$active") || die 'invalid runtime configuration'
    health "$active" "$origin" || die 'health verification failed'
    printf 'Healthy release %s\n' "$active"
    exit 0
  fi
  wanted=$(read_pointer "$state/previous") || die 'no previous verified release'
else
  wanted=${3:-}
  valid_sha "$wanted" || die 'invalid commit SHA'
  [[ "$wanted" == "$active" || ! -e "$state/verified/$wanted" ]] ||
    die 'this release was already replaced; use the local rollback command'
  incoming=$(realpath -e -- "${4:?missing bundle}")
  [[ "$incoming" == "$state"/incoming.* && ! -L "$state/releases/$wanted" ]] || die 'invalid release path'
  [[ -f "$incoming/migrations.sha256" && -f "$incoming/images.lock" ]] || die 'incomplete release'
  if [[ -d "$state/releases/$wanted" ]]; then
    diff -qr -- "$incoming" "$state/releases/$wanted" >/dev/null || die 'this SHA already has a different immutable release bundle'
  else
    mv -- "$incoming" "$state/releases/$wanted"
  fi
fi

if [[ -e "$pending" || -L "$pending" ]]; then
  [[ -f "$pending" && ! -L "$pending" ]] || die 'invalid release operation journal'
  interrupted=$(read_pointer "$pending") || die 'invalid release operation journal'
  [[ "$mode" == rollback || "$wanted" == "$interrupted" ]] ||
    die 'a different release is incomplete; retry that release or explicitly roll back'
fi
prepare_postgres_init "$wanted"
origin=$(check_model "$wanted") || die 'Compose configuration invalid: check origin, secrets, ports and seed flags'
fingerprint="$state/releases/$wanted/migrations.sha256"
grep -Eq '^[0-9a-f]{64}$' "$fingerprint" || die 'invalid migration fingerprint'
if [[ -n "$active" ]]; then
  if ! cmp -s "$state/releases/$active/migrations.sha256" "$fingerprint"; then
    plan="$state/releases/$wanted/migration-plan.json"
    [[ -f "$plan" && ! -L "$plan" ]] ||
      die 'database files changed; take a backup and use a reviewed migration/recovery plan before deploying'
    jq -e --arg from "$(cat "$state/releases/$active/migrations.sha256")" \
      --arg to "$(cat "$fingerprint")" \
      '.kind == "transactional-additive" and .service == "organization-service" and
       .version == 36 and .name == "club-request-withdrawal" and
       .fromFingerprint == $from and .toFingerprint == $to' "$plan" >/dev/null ||
      die 'migration plan is not the reviewed organization migration 36 transition'
  fi
  infra_healthy "$active" || die 'the current database or Redis is not healthy'
  recovery_origin=$(check_model "$active") || die 'cannot resolve current release for recovery'
  # A fallback must be locally available before replacing any running application.
  while read -r _ image; do docker_local image inspect --format '{{.Id}}' "$image" >/dev/null || die 'download current images before updating'; done < "$state/releases/$active/images.lock"
else
  if [[ -e "$state/initial" ]]; then
    [[ "$(read_pointer "$state/initial")" == "$wanted" ]] || die 'an earlier first install is incomplete; inspect it before changing releases'
  else
    [[ -z "$(docker_local ps -aq --filter "label=com.docker.compose.project=$project")" ]] || die 'refusing to adopt an existing Compose project without a verified release'
    [[ -z "$(docker_local volume ls -q --filter "label=com.docker.compose.project=$project")" ]] || die 'refusing automatic migrations on existing volumes'
    set_pointer initial "$wanted"
  fi
  if [[ "$mode" != resume ]]; then release_compose "$wanted" pull postgres redis; fi
fi

if [[ "$mode" == resume ]]; then
  infra_healthy "$wanted" || die 'resume needs the existing PostgreSQL and Redis containers to be healthy'
  check_initial_databases "$wanted"
  while read -r _ image; do
    docker_local image inspect --format '{{.Id}}' "$image" >/dev/null ||
      die 'an original image is not cached; retrieve that exact digest before resuming'
  done < "$state/releases/$wanted/images.lock"
elif [[ "$mode" == rollback ]]; then
  while read -r service image; do
    docker_local image inspect --format '{{.Id}}' "$image" >/dev/null 2>&1 ||
      release_compose "$wanted" pull "$service"
  done < "$state/releases/$wanted/images.lock"
else
  pull_release "$wanted" "${services[@]}"
fi
if [[ "$managed" == false ]]; then set_pointer operation.pending "$wanted"; fi
if [[ -z "$active" ]]; then
  if [[ "$mode" != resume ]]; then
    release_compose "$wanted" up -d --no-recreate --no-build --pull never --wait --wait-timeout 120 postgres redis
    check_initial_databases "$wanted"
  fi
  for job in "${jobs[@]}"; do
    release_compose "$wanted" run --rm --no-deps --pull never "$job"
  done
fi

if [[ "$origin" == https://* ]]; then
  demo_ids="$state/releases/$wanted/demo-account-ids.txt"
  [[ -s "$demo_ids" ]] && ! grep -qvE '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' "$demo_ids" ||
    die 'official Demo account manifest is absent or invalid'
  sql_ids=$(awk '{if(NR>1)printf ","; printf "\047%s\047",$0}' "$demo_ids")
  demo_query="SELECT count(*) FROM users WHERE id IN ($sql_ids) OR lower(email) LIKE 'sancodemo.%@gmail.com' OR EXISTS(SELECT 1 FROM demo_account_registry r WHERE r.user_id=users.id)"
  demo_accounts=$(release_compose "$wanted" exec -T postgres sh -ec 'psql -X -U "$POSTGRES_USER" -d sfl_user -Atc "$1"' sh "$demo_query") ||
    die 'could not verify that the public database has no shared-password Demo accounts'
  [[ "$demo_accounts" == 0 ]] || die 'public deploy blocked: official Demo fixture accounts are still in the database'
fi

if [[ "$managed" == true ]]; then
  helper="$state/releases/$wanted/scripts/data-mode.cjs"
  [[ -f "$helper" ]] || die 'signed release is missing the managed runtime updater'
  if [[ "$wanted" == "$active" ]]; then
    health "$active" "$origin" || die 'current managed release failed verification'
    refresh_demo_dispatcher "$active"
    printf 'Verified release %s (already active)\n' "$active"
    exit 0
  fi
  set_pointer operation.pending "$wanted"
  env -i PATH="$PATH" HOME="$HOME" "$node_bin" "$helper" deploy-managed "$active" "$origin" "$recovery_origin"
  refresh_demo_dispatcher "$wanted"
  exit 0
fi

if activate "$wanted" "$origin"; then
  mkdir -p -- "$state/verified"
  touch -- "$state/verified/$wanted"
  if [[ -n "$active" && "$active" != "$wanted" ]]; then set_pointer previous "$active"; fi
  set_pointer current "$wanted"
  rm -- "$pending"
  printf 'Verified release %s\n' "$wanted"
elif [[ -n "$active" ]] && activate "$active" "$recovery_origin"; then
  rm -- "$pending"
  die "release $wanted failed; previous verified release $active restored without database rollback"
else
  # Do not leave an unverified mix of applications serving traffic.
  release_compose "${active:-$wanted}" stop "${services[@]}" || true
  die "release $wanted failed and no healthy rollback was verified; inspect the VPS without deleting volumes"
fi
