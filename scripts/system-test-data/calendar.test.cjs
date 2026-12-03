"use strict";
// Pure, inert-on-import regression tests. No PostgreSQL connection, Docker,
// application listener, environment-file change or business-data write is used.
const assert=require("node:assert/strict"),path=require("node:path"),{execFileSync}=require("node:child_process");
const {postgresDateOnly,hoChiMinhDate}=require("./calendar.cjs");
function parserFixture(){
 const {createRequire}=require("node:module"),root=path.resolve(__dirname,"../.."),requireAuth=createRequire(path.join(root,"services/auth-service/package.json")),{types}=requireAuth("pg");
 const values=["2026-12-08","2027-01-01","2028-02-29"].map(text=>{const parsed=types.getTypeParser(1082,"text")(text);return{text,normalized:postgresDateOnly(parsed),parsedISO:parsed instanceof Date?parsed.toISOString():parsed};});
 process.stdout.write(JSON.stringify({zone:Intl.DateTimeFormat().resolvedOptions().timeZone,values}));
}
function defineTests(){
 const {test}=require("node:test");
 for(const zone of["Asia/Ho_Chi_Minh","UTC","America/Los_Angeles"])test(`PostgreSQL DATE stays on its calendar day in ${zone}`,()=>{
  const output=execFileSync(process.execPath,[__filename,"--parser-fixture"],{env:{...process.env,TZ:zone},encoding:"utf8",windowsHide:true}),proof=JSON.parse(output);
  for(const row of proof.values)assert.equal(row.normalized,row.text);
  if(zone==="Asia/Ho_Chi_Minh")assert.equal(proof.values[0].parsedISO,"2026-12-07T17:00:00.000Z","Reproduces the original verifier's UTC-slicing failure");
 });
 test("DATE text is used directly and cannot be confused with a timestamp",()=>{
  assert.equal(postgresDateOnly("2026-12-08"),"2026-12-08");
  assert.throws(()=>postgresDateOnly("2026-12-07T17:00:00Z"),/DATE text/);
  assert.throws(()=>postgresDateOnly(new Date(NaN)),/Invalid/);
 });
 test("Schedules use Asia/Ho_Chi_Minh at day, year and leap-day boundaries",()=>{
  for(const[instant,expected]of[
   ["2026-12-03T16:59:59.999Z","2026-12-03"],["2026-12-03T17:00:00.000Z","2026-12-04"],
   ["2026-12-04T08:00:00Z","2026-12-04"],["2026-12-04T15:00:00+07:00","2026-12-04"],
   ["2026-12-31T17:00:00Z","2027-01-01"],["2028-02-28T17:00:00Z","2028-02-29"]])assert.equal(hoChiMinhDate(instant),expected);
 });
 test("A final schedule is converted once, without adding another seven hours",()=>{
  assert.equal(hoChiMinhDate("2026-12-04T12:00:00Z"),"2026-12-04");
  assert.equal(hoChiMinhDate(new Date("2026-12-04T12:00:00Z")),"2026-12-04");
  assert.throws(()=>hoChiMinhDate("invalid"),/Invalid/);
 });
}
if(require.main===module){if(process.argv[2]==="--parser-fixture")parserFixture();else defineTests();}
module.exports={defineTests};
