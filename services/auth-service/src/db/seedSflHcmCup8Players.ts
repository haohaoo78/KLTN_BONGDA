import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { Pool } from "pg";

const seedNamespace = "sfl-hcm-cup8-demo-v1";
const schoolCodes = [
  "SFL-HCM-IUH",
  "SFL-HCM-HUTECH",
  "SFL-HCM-UEF",
  "SFL-HCM-UEH",
] as const;
const playersPerTeam = 7;
const teamsPerSchool = 2;
const totalPlayers = schoolCodes.length * teamsPerSchool * playersPerTeam;
const positions = ["GK", "DEF", "DEF", "MID", "MID", "FWD", "FWD"] as const;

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
  const studentId = `CUP8-2026-${String(number).padStart(4, "0")}`;
  const name = `Cầu thủ demo ${String(number).padStart(3, "0")}`;
  const birthDate = `200${1 + (number % 6)}-${String(((number - 1) % 12) + 1).padStart(2, "0")}-${String(((number - 1) % 27) + 1).padStart(2, "0")}`;
  return {
    key,
    id: idFor(key),
    email: `sflcup8.player${String(number).padStart(3, "0")}@football.local`,
    name,
    studentId,
    schoolCode: schoolCodes[schoolIndex]!,
    position: positions[memberNumber - 1]!,
  };
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
    throw new Error("SFL HCMC Cup 8 demo seeding is restricted to development/test");
  }
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("DEMO_ACCOUNT_PASSWORD (8+ characters) is required");
  }
  const databaseUrl = process.env.ACCOUNT_DATABASE_URL;
  if (!databaseUrl) throw new Error("ACCOUNT_DATABASE_URL is required");
  const organizationUrl = process.env.ORGANIZATION_SERVICE_URL ?? "http://organization-service:3004";
  const internalApiKey = process.env.INTERNAL_API_KEY;
  if (!internalApiKey) throw new Error("INTERNAL_API_KEY is required");

  const catalogResponse = await fetch(`${organizationUrl}/internal/institution-catalog`, {
    headers: { "x-gateway-internal-key": internalApiKey },
  });
  if (!catalogResponse.ok) {
    throw new Error(`Institution catalog request failed: ${catalogResponse.status}`);
  }
  const catalog = await catalogResponse.json() as {
    institutions: Array<{ id: string; code: string; status: string; isActive: boolean }>;
  };
  const institutions = new Map(
    catalog.institutions
      .filter((item) => item.status === "ACTIVE" && item.isActive)
      .map((item) => [item.code, item.id]),
  );
  const missingSchools = schoolCodes.filter((code) => !institutions.has(code));
  if (missingSchools.length) {
    throw new Error(`Required schools are missing from the catalog: ${missingSchools.join(", ")}`);
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const passwordHash = await bcrypt.hash(password, 10);
  let created = 0;
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('sfl-hcm-cup8-demo-v1-auth')::bigint)",
      );

      for (let number = 1; number <= totalPlayers; number += 1) {
        const player = playerSeed(number);
        const institutionId = institutions.get(player.schoolCode)!;
        const existing = await client.query<{
          id: string;
          seed_key: string | null;
          institution_id: string | null;
          student_id: string | null;
          is_active: boolean;
          email_verified: boolean;
        }>(
          `SELECT u.id,u.institution_id::text,u.student_id,u.is_active,u.email_verified,
                  registry.seed_key
           FROM users u
           LEFT JOIN demo_account_registry registry ON registry.user_id=u.id
           WHERE LOWER(u.email)=LOWER($1)`,
          [player.email],
        );

        if (existing.rowCount) {
          const row = existing.rows[0]!;
          if (
            row.id !== player.id ||
            row.seed_key !== `${seedNamespace}:${player.key}` ||
            row.institution_id !== institutionId ||
            row.student_id !== player.studentId ||
            !row.is_active ||
            !row.email_verified
          ) {
            throw new Error(`Refusing to modify unrelated or inconsistent account ${player.email}`);
          }
          const role = await client.query(
            "SELECT 1 FROM user_roles WHERE user_id=$1 AND role='PLAYER'",
            [player.id],
          );
          if (!role.rowCount) {
            throw new Error(`Seeded account is missing the PLAYER role: ${player.email}`);
          }
          continue;
        }

        const studentIdCollision = await client.query(
          "SELECT 1 FROM users WHERE student_id=$1",
          [player.studentId],
        );
        if (studentIdCollision.rowCount) {
          throw new Error(`Student ID is already assigned: ${player.studentId}`);
        }
        const idCollision = await client.query("SELECT 1 FROM users WHERE id=$1", [player.id]);
        if (idCollision.rowCount) {
          throw new Error(`Seed account ID is already assigned to another user: ${player.id}`);
        }

        await client.query(
          `INSERT INTO users
             (id,email,password_hash,full_name,student_id,is_active,email_verified,institution_id)
           VALUES($1,$2,$3,$4,$5,TRUE,TRUE,$6)`,
          [player.id, player.email, passwordHash, player.name, player.studentId, institutionId],
        );
        await client.query(
          "INSERT INTO demo_account_registry(user_id,seed_key,email) VALUES($1,$2,$3)",
          [player.id, `${seedNamespace}:${player.key}`, player.email],
        );
        await client.query(
          `INSERT INTO user_roles(user_id,role) VALUES($1,'PLAYER'),($1,'VIEWER')`,
          [player.id],
        );
        await client.query(
          `INSERT INTO account_profiles(user_id,profile_data)
           VALUES($1,$2::jsonb)`,
          [
            player.id,
            JSON.stringify({
              demoData: true,
              institutionId,
              studentId: player.studentId,
              playingPosition: player.position,
              major: "Ngành học mẫu (DEMO)",
              academicYear: "2022-2026",
            }),
          ],
        );
        created += 1;
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    console.log(JSON.stringify({
      seed: seedNamespace,
      playersRequested: totalPlayers,
      playerAccountsCreated: created,
      schools: schoolCodes,
    }, null, 2));
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error("[sfl-hcm-cup8-demo-players] failed", error);
    process.exitCode = 1;
  });
}
