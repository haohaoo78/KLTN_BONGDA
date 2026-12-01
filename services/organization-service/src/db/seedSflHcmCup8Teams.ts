import { createHash } from "node:crypto";
import { Pool } from "pg";

const seedNamespace = "sfl-hcm-cup8-demo-v1";
const playersPerTeam = 7;
const teamsPerSchool = 2;
const schools = [
  { code: "SFL-HCM-IUH", shortName: "IUH", sourceTeam: "16T IUH Eagles" },
  { code: "SFL-HCM-HUTECH", shortName: "HUTECH", sourceTeam: "16T HUTECH Tigers" },
  { code: "SFL-HCM-UEF", shortName: "UEF", sourceTeam: "16T UEF United" },
  { code: "SFL-HCM-UEH", shortName: "UEH", sourceTeam: "16T UEH FC" },
] as const;
const positions = ["GK", "DEF", "DEF", "MID", "MID", "FWD", "FWD"] as const;

type InstitutionRow = {
  id: string;
  code: string;
};

type AuthAccessResponse = {
  userId: string;
  roles: string[];
  institutionId: string | null;
  isActive: boolean;
  emailVerified: boolean;
};

function idFor(key: string): string {
  const bytes = createHash("sha256")
    .update(`${seedNamespace}:${key}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function playerSeed(number: number) {
  const teamIndex = Math.floor((number - 1) / playersPerTeam);
  const schoolIndex = Math.floor(teamIndex / teamsPerSchool);
  const memberNumber = ((number - 1) % playersPerTeam) + 1;
  const key = `player-${String(number).padStart(3, "0")}`;
  return {
    key,
    id: idFor(key),
    playerId: idFor(`${key}-membership`),
    email: `sflcup8.player${String(number).padStart(3, "0")}@football.local`,
    studentId: `CUP8-2026-${String(number).padStart(4, "0")}`,
    school: schools[schoolIndex]!,
    memberNumber,
    position: positions[memberNumber - 1]!,
    fullName: `Cầu thủ demo ${String(number).padStart(3, "0")}`,
    birthDate: `200${1 + (number % 6)}-${String(((number - 1) % 12) + 1).padStart(2, "0")}-${String(((number - 1) % 27) + 1).padStart(2, "0")}`,
  };
}

async function getAccountAccess(
  authServiceUrl: string,
  internalApiKey: string,
  userId: string,
): Promise<AuthAccessResponse> {
  const response = await fetch(
    `${authServiceUrl}/internal/users/${encodeURIComponent(userId)}/organizational-access`,
    { headers: { "x-gateway-internal-key": internalApiKey } },
  );
  if (!response.ok) {
    throw new Error(`Could not verify account ${userId}: Auth Service returned ${response.status}`);
  }
  return await response.json() as AuthAccessResponse;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
    throw new Error("SFL HCMC Cup 8 demo seeding is restricted to development/test");
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  const authServiceUrl = process.env.AUTH_SERVICE_URL ?? "http://auth-service:3001";
  const internalApiKey = process.env.INTERNAL_API_KEY;
  if (!internalApiKey) throw new Error("INTERNAL_API_KEY is required");

  const pool = new Pool({ connectionString: databaseUrl });
  try {
    const schoolRows = await pool.query<InstitutionRow>(
      `SELECT id,code FROM institutions
       WHERE code=ANY($1::text[]) AND is_active=TRUE AND status='ACTIVE'`,
      [schools.map((school) => school.code)],
    );
    const schoolByCode = new Map(schoolRows.rows.map((school) => [school.code, school]));
    const missingSchools = schools
      .filter((school) => !schoolByCode.has(school.code))
      .map((school) => school.code);
    if (missingSchools.length) {
      throw new Error(`Required active schools are missing: ${missingSchools.join(", ")}`);
    }

    const captainIds = new Map<string, string>();
    for (const school of schools) {
      const institution = schoolByCode.get(school.code)!;
      const sourceTeam = await pool.query<{ captain_id: string }>(
        `SELECT captain_id FROM teams
         WHERE institution_id=$1 AND name=$2 AND is_active=TRUE`,
        [institution.id, school.sourceTeam],
      );
      if (sourceTeam.rowCount !== 1) {
        throw new Error(`Expected one active source team for ${school.code}: ${school.sourceTeam}`);
      }
      const captainId = sourceTeam.rows[0]!.captain_id;
      const account = await getAccountAccess(authServiceUrl, internalApiKey, captainId);
      if (
        account.userId !== captainId ||
        !account.roles.includes("TEAM_CAPTAIN") ||
        !account.isActive ||
        !account.emailVerified ||
        account.institutionId !== institution.id
      ) {
        throw new Error(`Source team captain is not an active verified captain for ${school.code}`);
      }
      captainIds.set(school.code, captainId);
    }

    for (let number = 1; number <= schools.length * teamsPerSchool * playersPerTeam; number += 1) {
      const player = playerSeed(number);
      const account = await getAccountAccess(authServiceUrl, internalApiKey, player.id);
      const institution = schoolByCode.get(player.school.code)!;
      if (
        account.userId !== player.id ||
        !account.roles.includes("PLAYER") ||
        !account.isActive ||
        !account.emailVerified ||
        account.institutionId !== institution.id
      ) {
        throw new Error(`Seeded player account is not ready for ${player.email}`);
      }
    }

    const client = await pool.connect();
    let insertedTeams = 0;
    let insertedPlayers = 0;
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('sfl-hcm-cup8-demo-v1-organization')::bigint)",
      );

      for (const [schoolIndex, school] of schools.entries()) {
        const institution = schoolByCode.get(school.code)!;
        const captainId = captainIds.get(school.code)!;
        for (let slot = 1; slot <= teamsPerSchool; slot += 1) {
          const teamNumber = schoolIndex * teamsPerSchool + slot;
          const teamKey = `team-${school.shortName.toLowerCase()}-${slot}`;
          const teamId = idFor(teamKey);
          const teamName = `SFL HCMC 8-Team Cup ${school.shortName} Team ${slot}`;

          const existingTeam = await client.query<{
            captain_id: string;
            institution_id: string;
            name: string;
            max_players: number;
          }>(
            "SELECT captain_id,institution_id,name,max_players FROM teams WHERE id=$1",
            [teamId],
          );
          if (existingTeam.rowCount) {
            const row = existingTeam.rows[0]!;
            if (
              row.captain_id !== captainId ||
              row.institution_id !== institution.id ||
              row.name !== teamName ||
              row.max_players !== playersPerTeam
            ) {
              throw new Error(`Stable team ID collision for ${teamName}`);
            }
          } else {
            const nameCollision = await client.query(
              "SELECT 1 FROM teams WHERE institution_id=$1 AND LOWER(name)=LOWER($2)",
              [institution.id, teamName],
            );
            if (nameCollision.rowCount) {
              throw new Error(`Team name already belongs to unrelated data: ${teamName}`);
            }
            await client.query(
              `INSERT INTO teams
                 (id,name,description,institution_id,captain_id,max_players,is_active,
                  unit_name,representative_name,kit_color)
               VALUES($1,$2,$3,$4,$5,$6,TRUE,$7,$8,$9)`,
              [
                teamId,
                teamName,
                "Development-only demo team for SFL HCMC 8-Team Cup.",
                institution.id,
                captainId,
                playersPerTeam,
                "Demo club",
                `${school.shortName} Demo Captain`,
                ["Green", "Blue", "Red", "White"][teamNumber % 4],
              ],
            );
            insertedTeams += 1;
          }

          for (let member = 1; member <= playersPerTeam; member += 1) {
            const number = (teamNumber - 1) * playersPerTeam + member;
            const player = playerSeed(number);
            const existingPlayer = await client.query<{
              team_id: string;
              user_id: string | null;
              student_id: string | null;
              jersey_number: number | null;
              position: string | null;
            }>(
              `SELECT team_id,user_id,student_id,jersey_number,position
               FROM players WHERE id=$1`,
              [player.playerId],
            );
            if (existingPlayer.rowCount) {
              const row = existingPlayer.rows[0]!;
              if (
                row.team_id !== teamId ||
                row.user_id !== player.id ||
                row.student_id !== player.studentId ||
                row.jersey_number !== member ||
                row.position !== player.position
              ) {
                throw new Error(`Stable player membership collision for ${player.email}`);
              }
              continue;
            }

            const existingMembership = await client.query<{ team_id: string }>(
              `SELECT team_id FROM players
               WHERE user_id=$1 AND left_at IS NULL`,
              [player.id],
            );
            if (existingMembership.rowCount) {
              throw new Error(`Player already belongs to an active team: ${player.email}`);
            }
            await client.query(
              `INSERT INTO players
                 (id,team_id,user_id,full_name,birth_date,student_id,contact_email,evidence_url,
                  jersey_number,position,is_captain)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE)`,
              [
                player.playerId,
                teamId,
                player.id,
                player.fullName,
                player.birthDate,
                player.studentId,
                player.email,
                `https://demo.invalid/evidence/${player.key}`,
                member,
                player.position,
              ],
            );
            insertedPlayers += 1;
          }
        }
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    const seededTeamIds = schools.flatMap((school) =>
      Array.from({ length: teamsPerSchool }, (_, index) =>
        idFor(`team-${school.shortName.toLowerCase()}-${index + 1}`),
      ),
    );
    const totals = await pool.query<{ teams: number; players: number }>(
      `SELECT COUNT(DISTINCT teams.id)::int AS teams, COUNT(players.id)::int AS players
       FROM teams
       LEFT JOIN players ON players.team_id=teams.id AND players.left_at IS NULL
       WHERE teams.id=ANY($1::uuid[])`,
      [seededTeamIds],
    );
    const result = totals.rows[0]!;
    if (result.teams !== schools.length * teamsPerSchool ||
        result.players !== schools.length * teamsPerSchool * playersPerTeam) {
      throw new Error("Seed verification failed: team or active player totals do not match");
    }
    console.log(JSON.stringify({
      seed: seedNamespace,
      teamsCreated: insertedTeams,
      playersCreated: insertedPlayers,
      totalTeams: result.teams,
      totalPlayers: result.players,
      teamsPerSchool,
      playersPerTeam,
      registrationsCreated: 0,
    }, null, 2));
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error("[sfl-hcm-cup8-demo-teams] failed", error);
    process.exitCode = 1;
  });
}
