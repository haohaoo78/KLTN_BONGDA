"use strict";
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const NAMESPACE = "sanco-official-demo-v2";
function id(key) {
  const b = createHash("sha256").update(`${NAMESPACE}:${key}`).digest().subarray(0, 16);
  b[6] = (b[6] & 15) | 80; b[8] = (b[8] & 63) | 128;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const families = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Đinh", "Lý", "Trương", "Mai", "Đoàn"];
const middles = ["Minh", "Hoàng", "Đức", "Quốc", "Thanh", "Gia", "Tuấn", "Nhật", "Hữu", "Bảo", "Đình", "Xuân", "Thiên", "Khắc", "Văn"];
const names = ["An", "Bình", "Châu", "Dũng", "Đạt", "Giang", "Hải", "Hiếu", "Huy", "Khang", "Khánh", "Khoa", "Kiên", "Lâm", "Long", "Nam", "Nghĩa", "Phát", "Phong", "Phúc", "Quân", "Sơn", "Tài", "Thành", "Thịnh", "Trí", "Trung", "Tuấn", "Việt", "Vinh"];
function fullName(n) { return `${families[n % 20]} ${middles[Math.floor(n / 20) % 15]} ${names[Math.floor(n / 300) % 30]}`; }
function today() {
  const v = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(p => [p.type, p.value]));
  return `${v.year}-${v.month}-${v.day}`;
}
function offset(day, n) { return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10); }
function position(jersey) { return jersey <= 2 ? "GK" : jersey <= 8 ? "DEF" : jersey <= 15 ? "MID" : "FWD"; }

function buildManifest(root, { baseDate = today() } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baseDate) || Number.isNaN(Date.parse(`${baseDate}T00:00:00Z`))) throw Error("Invalid seed base date");
  const codeRoot = path.resolve(__dirname, "../..");
  const catalogRoot = fs.existsSync(path.join(codeRoot, "release-commit")) ? codeRoot : root;
  const catalog = JSON.parse(fs.readFileSync(path.join(catalogRoot, "services/organization-service/src/db/institution-catalog.json"), "utf8"));
  const additions = [
    { name: "Trường Đại học Công Thương Thành phố Hồ Chí Minh", shortName: "HUIT", code: "SFL-HCM-HUIT", institutionType: "UNIVERSITY", address: null, officialWebsite: "https://huit.edu.vn", dataSourceUrl: "https://huit.edu.vn" },
    { name: "Trường Đại học Công nghệ Kỹ thuật Thành phố Hồ Chí Minh", shortName: "HCMUTE", code: "SFL-HCM-HCMUTE", institutionType: "UNIVERSITY", address: null, officialWebsite: "https://hcmute.edu.vn", dataSourceUrl: "https://hcmute.edu.vn" },
  ];
  const selected = ["IUH", "HUTECH", "UEF", "HUIT", "HCMUTE"];
  const btcNames = ["Nguyễn Minh Thành", "Trần Minh Quân", "Lê Hoàng Nam", "Phạm Đức Huy", "Võ Quốc Anh"];
  const btcKey = school => school === "IUH" ? "btc" : `btc.${school.toLowerCase()}`;
  const foundationInstitutions = [...catalog, ...additions.filter(a => !catalog.some(s => s.code === a.code))].map(s => {
    const key = selected.find(k => s.code === `SFL-HCM-${k}`);
    return { ...s, key: key || s.code, id: id(`institution:${s.code}`), city: "TP. Hồ Chí Minh", usedInDataset: Boolean(key), btcKeys: key ? [btcKey(key)] : [] };
  });
  const institutions = selected.map(key => foundationInstitutions.find(s => s.key === key));
  if (institutions.some(s => !s)) throw Error("A required institution is missing");
  const accounts = [];
  const add = (key, n, role, institutionKey = null, extra = {}) => {
    const account = { key, id: id(`account:${key}`), email: `sancodemo.${key}@gmail.com`, fullName: fullName(n), roles: [...new Set([role, "VIEWER"])], institutionKey,
      isActive: true, emailVerified: true, accountStatus: "ACTIVE", studentId: null,
      profileData: { birthDate: `200${1 + n % 5}-${String(1 + n % 12).padStart(2, "0")}-${String(1 + n % 27).padStart(2, "0")}`, gender: "MALE",
        phone: `0280${String(accounts.length + 1).padStart(6, "0")}`, address: "Thông tin cá nhân giả lập phục vụ kiểm thử Sân Cỏ", faculty: "Hoạt động bóng đá sinh viên", major: "Hoạt động thể thao sinh viên", academicYear: "2024-2028",
        playingPosition: "MID", dominantFoot: ["RIGHT", "LEFT", "BOTH"][n % 3], heightCm: String(163 + n % 25), weightKg: String(55 + n % 25),
        evidenceUrl: `https://evidence.invalid/sanco/${key}`, representativeType: "STUDENT", teamPosition: "Đội trưởng", reason: "Đại diện câu lạc bộ bóng đá sinh viên", commitment: "true" }, ...extra };
    accounts.push(account); return account;
  };
  add("admin", 900, "ADMIN", null, { fullName: "Nguyễn Minh Quản" });
  institutions.forEach((s, i) => add(s.btcKeys[0], 1000 + i, "BTC", s.key, { fullName: btcNames[i] }));
  const definitions = [
    ["IUH", "Cơ khí"], ["IUH", "Công nghệ thông tin"], ["IUH", "Điện – Điện tử"], ["IUH", "Kinh tế"], ["IUH", "Ngoại ngữ"], ["IUH", "Xây dựng"], ["IUH", "Công nghệ hóa học"], ["IUH", "Tình nguyện"],
    ["HUTECH", "Công nghệ thông tin"], ["HUTECH", "Kỹ thuật"], ["HUTECH", "Kinh tế"], ["HUTECH", "Ngoại ngữ"],
    ["UEF", "Kinh tế"], ["UEF", "Ngoại ngữ"], ["UEF", "Công nghệ thông tin"], ["UEF", "Quản trị kinh doanh"],
    ["HUIT", "Công nghệ thực phẩm"], ["HUIT", "Công nghệ thông tin"], ["HUIT", "Kỹ thuật"], ["HUIT", "Kinh tế"],
    ["HCMUTE", "Cơ khí"], ["HCMUTE", "Công nghệ thông tin"], ["HCMUTE", "Điện – Điện tử"], ["HCMUTE", "Kinh tế"],
  ];
  const teams = definitions.map(([institutionKey, unit], index) => {
    const number = index + 1, key = `T${String(number).padStart(2, "0")}`, prefix = key.toLowerCase();
    const captain = add(`${prefix}.captain`, 500 + number, "TEAM_CAPTAIN", institutionKey, { teamKey: key });
    captain.profileData.faculty = unit;
    const memberKeys = Array.from({ length: 20 }, (_, j) => {
      const jerseyNumber = j + 1, memberKey = `${prefix}.player${String(jerseyNumber).padStart(2, "0")}`;
      const player = add(memberKey, index * 20 + j, "PLAYER", institutionKey, { teamKey: key, studentId: `SC26${key}${String(jerseyNumber).padStart(2, "0")}`, jerseyNumber, position: position(jerseyNumber) });
      player.profileData = { ...player.profileData, faculty: unit, major: unit, playingPosition: player.position, studentId: player.studentId };
      return memberKey;
    });
    return { key, id: id(`team:${key}`), number, institutionKey, name: `${institutionKey} ${unit}`, shortName: key, unitName: unit, captainKey: captain.key,
      memberKeys, rosterKeys: memberKeys.filter((_, j) => ![7, 15].includes(j + 1)), alumniKeys: [], maxPlayers: 20, logoUrl: null, defaultImage: "SYSTEM_DEFAULT",
      kitColor: ["Cam", "Xanh dương", "Đỏ", "Trắng", "Xanh lá", "Vàng"][index % 6] };
  });
  const refereeKeys = Array.from({ length: 12 }, (_, i) => { const key = `referee${String(i + 1).padStart(2, "0")}`; add(key, 1100 + i, "REFEREE"); return key; });
  [1, 2].forEach(n => add(`viewer${String(n).padStart(2, "0")}`, 1200 + n, "VIEWER"));
  const tk = n => `T${String(n).padStart(2, "0")}`;
  const common = { btcKey: "btc", institutionKey: "IUH", footballFormat: 7, minPlayers: 14, maxPlayers: 20, maxPlayersPerTeam: 20, registeredPlayers: 18,
    halfDurationMinutes: 25, numberOfHalves: 2, halftimeBreakMinutes: 10, preparationMinutes: 15, readinessWaitMinutes: 15, transitionMinutes: 15,
    minimumRestHours: 24, maxMatchesPerTeamPerDay: 1, venueCount: 4, dailyStart: "07:00", dailyEnd: "18:00", minPlayersToStart: 4, hasExtraTime: false };
  const tournaments = [
    { ...common, key: "TEST01", name: "TEST 01 – Liên trường IUH: Loại trực tiếp, BYE và luân lưu", format: "KNOCKOUT", scope: "INTER_SCHOOL", minTeams: 12, maxTeams: 16, maxTeamsPerInstitution: 4,
      teamKeys: [1, 2, 3, 4, 9, 10, 11, 13, 14, 15, 17, 18, 21, 22].map(tk), startDate: offset(baseDate, 5), endDate: offset(baseDate, 15), hasPenaltyShootout: true, thirdPlaceMatch: true, expectedMatches: 14, initialStatus: "OPEN_REGISTRATION" },
    { ...common, key: "TEST02", name: "TEST 02 – Nội bộ IUH: Vòng tròn hai lượt, xếp hạng và treo giò", format: "ROUND_ROBIN", scope: "SINGLE_INSTITUTION", minTeams: 5, maxTeams: 8, maxTeamsPerInstitution: 8,
      teamKeys: [1, 2, 3, 4, 5, 6, 7].map(tk), startDate: offset(baseDate, 19), endDate: offset(baseDate, 38), hasPenaltyShootout: false, thirdPlaceMatch: false, roundRobinLegs: 2, groupCount: 1, expectedMatches: 42, initialStatus: "OPEN_REGISTRATION" },
    { ...common, key: "TEST03", name: "TEST 03 – Liên trường IUH: Vòng bảng kết hợp loại trực tiếp", format: "GROUP_AND_KNOCKOUT", scope: "INTER_SCHOOL", minTeams: 12, maxTeams: 16, maxTeamsPerInstitution: 4,
      teamKeys: [1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(tk), startDate: offset(baseDate, 42), endDate: offset(baseDate, 56), hasPenaltyShootout: true, thirdPlaceMatch: true, roundRobinLegs: 1, groupCount: 4, advancePerGroup: 2, expectedMatches: 32, initialStatus: "OPEN_REGISTRATION" },
    { ...common, key: "TEST04", name: "TEST 04 – Nội bộ IUH: Demo chung kết, phân công trọng tài và tổng kết", format: "KNOCKOUT", scope: "SINGLE_INSTITUTION", minTeams: 5, maxTeams: 8, maxTeamsPerInstitution: 8,
      teamKeys: [1, 2, 3, 4, 5, 6, 7, 8].map(tk), startDate: offset(baseDate, -8), endDate: offset(baseDate, 2), registrationAt: `${offset(baseDate, -10)}T08:00:00+07:00`, finalDate: offset(baseDate, 1),
      hasPenaltyShootout: true, thirdPlaceMatch: true, expectedMatches: 8, expectedCompletedMatches: 7, initialStatus: "IN_PROGRESS", finalTeamKeys: ["T01", "T05"], thirdPlaceTeamKey: "T03", suspendedAccountKey: "t01.player08", historicalRefereeKeys: refereeKeys.slice(0, 7), finalRefereeKeys: refereeKeys.slice(7) },
  ];
  const manifest = { version: 2, namespace: NAMESPACE, baseDate, timeZone: "Asia/Ho_Chi_Minh", institutions, foundationInstitutions, accounts, teams, tournaments, refereeKeys, reserveTeamKeys: [],
    expected: { institutions: foundationInstitutions.length, usedInstitutions: 5, activeInstitutions: 5, accounts: 524, admins: 1, btc: 5, captains: 24, playingCaptains: 0, players: 480, activeMembers: 480, historicalMembers: 0, referees: 12, viewerOnly: 2, teams: 24, tournaments: 4, mainRegistrations: 45, mainRosterRows: 810, pendingRegistrations: 37, approvedRegistrations: 8, acceptedInvitations: 810, fixtures: 8, completedMatches: 7, unassignedManualMatches: 1, groups: 0 } };
  if (accounts.length !== 524 || new Set(accounts.map(a => a.id)).size !== 524 || new Set(accounts.map(a => a.email)).size !== 524 || accounts.some(a => !a.email.endsWith("@gmail.com") || !a.isActive || !a.emailVerified || a.accountStatus !== "ACTIVE")) throw Error("Manifest account invariant failed");
  if (accounts.filter(a => a.roles.includes("PLAYER")).length !== 480 || accounts.filter(a => a.roles.includes("TEAM_CAPTAIN")).length !== 24 || teams.some(t => t.memberKeys.length !== 20 || t.rosterKeys.length !== 18 || t.memberKeys.includes(t.captainKey))) throw Error("Separate captain and membership invariant failed");
  if (tournaments.reduce((sum, t) => sum + t.teamKeys.length, 0) !== 45 || tournaments.some(t => t.btcKey !== "btc")) throw Error("Tournament ownership invariant failed");
  return manifest;
}
module.exports = { buildManifest, id, NAMESPACE };
