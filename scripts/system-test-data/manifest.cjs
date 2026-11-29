"use strict";
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const NAMESPACE = "sanco-official-900-v1";
function id(key) { const b=createHash("sha256").update(`${NAMESPACE}:${key}`).digest().subarray(0,16); b[6]=(b[6]&15)|80;b[8]=(b[8]&63)|128;const h=b.toString("hex");return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`; }
const families=["Nguyễn","Trần","Lê","Phạm","Hoàng","Huỳnh","Phan","Vũ","Võ","Đặng","Bùi","Đỗ","Hồ","Ngô","Dương","Đinh","Lý","Trương","Mai","Đoàn"];
const middles=["Minh","Hoàng","Đức","Quốc","Thanh","Gia","Tuấn","Nhật","Hữu","Bảo","Đình","Xuân","Thiên","Khắc","Văn"];
const names=["An","Bình","Châu","Dũng","Đạt","Giang","Hải","Hiếu","Huy","Khang","Khánh","Khoa","Kiên","Lâm","Long","Nam","Nghĩa","Phát","Phong","Phúc","Quân","Sơn","Tài","Thành","Thịnh","Trí","Trung","Tuấn","Việt","Vinh"];
function fullName(n){ return `${families[n%20]} ${middles[Math.floor(n/20)%15]} ${names[Math.floor(n/300)%30]}`; }
function buildManifest(root) {
 const catalog=JSON.parse(fs.readFileSync(path.join(root,"services/organization-service/src/db/institution-catalog.json"),"utf8"));
 const institutions=catalog.map((s,i)=>({...s,key:`school${i+1}`,id:id(`school${i+1}`),number:i+1,shortName:i===5?"HITC":s.shortName,name:i===7?"Trường Cao đẳng Giao thông vận tải Thành phố Hồ Chí Minh":s.name,btcKeys:[`btc${String(i*2+1).padStart(2,"0")}`,`btc${String(i*2+2).padStart(2,"0")}`]}));
 const accounts=[],teams=[];const add=(key,n,roles,institutionKey,extra={})=>{const index=accounts.length+1;const a={key,id:id(key),email:`${key}@sanco.test`,fullName:fullName(n),roles:[...new Set([...roles,"VIEWER"])],institutionKey,isActive:true,emailVerified:true,accountStatus:"ACTIVE",studentId:roles.includes("PLAYER")?`SC26${String(n).padStart(6,"0")}`:null,profileData:{birthDate:`200${1+n%6}-${String(1+n%12).padStart(2,"0")}-${String(1+n%27).padStart(2,"0")}`,gender:"MALE",phone:`0280${String(index).padStart(6,"0")}`,address:"Thông tin liên hệ giả lập phục vụ kiểm thử",faculty:["Công nghệ thông tin","Cơ khí","Điện - Điện tử","Quản trị kinh doanh","Kinh tế","Ngoại ngữ"][n%6],major:["Kỹ thuật phần mềm","Cơ điện tử","Quản trị doanh nghiệp","Tài chính ngân hàng"][n%4],academicYear:"2024-2028",playingPosition:["GK","DEF","MID","FWD"][n%4],dominantFoot:["RIGHT","LEFT","BOTH"][n%3],heightCm:String(163+n%25),weightKg:String(55+n%25),evidenceUrl:`https://evidence.invalid/sanco/${key}`,representativeType:"STUDENT",teamPosition:"Đội trưởng",reason:"Đại diện câu lạc bộ bóng đá sinh viên",commitment:"true"},...extra};accounts.push(a);return a;};
 const counts=[8,7,6,6,5,5,4,4],clubUnits=["Công nghệ thông tin","Cơ khí","Điện - Điện tử","Kinh tế","Ngoại ngữ","Tình nguyện","Xây dựng","Tự động hóa"];
 let tn=0;
 institutions.forEach((s,si)=>{for(let local=0;local<counts[si];local++){tn++;teams.push({key:`team${String(tn).padStart(2,"0")}`,number:tn,institutionKey:s.key,name:`${s.shortName} ${clubUnits[local]}`,shortName:`${s.shortName.replace(/[^A-Z0-9]/g,"").slice(0,6)||"CT"}-${local+1}`,unitName:`CLB bóng đá ${clubUnits[local]}`,memberKeys:Array.from({length:18},(_,j)=>`player${String((tn-1)*18+j+1).padStart(3,"0")}`),alumniKeys:[`player${811+(tn-1)*2}`,`player${812+(tn-1)*2}`],captainKey:null,kitColor:["Cam","Xanh dương","Đỏ","Trắng","Xanh lá","Vàng"][local%6]});}});
 const duplicateCaptains=new Map([[8,7],[15,14],[21,20]]);
 const playerCaptainTeams=teams.filter(t=>t.number<=27&&!duplicateCaptains.has(t.number));
 for(const t of teams){if(duplicateCaptains.has(t.number)){t.captainKey=teams[duplicateCaptains.get(t.number)-1].captainKey;continue;}t.captainKey=playerCaptainTeams.includes(t)?t.memberKeys[0]:`captain${String(t.number).padStart(2,"0")}`;}
 for(let p=1;p<=900;p++){const key=`player${String(p).padStart(3,"0")}`,t=p<=810?teams[Math.floor((p-1)/18)]:teams[Math.floor((p-811)/2)];const roles=["PLAYER"];if(playerCaptainTeams.some(x=>x.captainKey===key))roles.push("TEAM_CAPTAIN");add(key,p,roles,t.institutionKey);}
 for(const t of teams)if(t.captainKey.startsWith("captain"))add(t.captainKey,1000+t.number,["TEAM_CAPTAIN"],t.institutionKey);
 institutions.forEach((s,i)=>s.btcKeys.forEach((k,j)=>add(k,1100+i*2+j,["BTC"],s.key)));
 add("admin01",1201,["ADMIN"],null);add("admin02",1202,["ADMIN"],null);
 const refereeKeys=[];for(let n=1;n<=12;n++){let k=`referee${String(n).padStart(2,"0")}`;add(k,1300+n,["REFEREE"],institutions[(n-1)%8].key);refereeKeys.push(k);}
 for(let n=1;n<=12;n++){const flags=n===9?{accountStatus:"LOCKED",isActive:false}:n===10?{accountStatus:"DISABLED",isActive:false}:n===11?{emailVerified:false}:n===12?{accountStatus:"LOCKED",isActive:false}:{};add(`viewer${String(n).padStart(2,"0")}`,1400+n,["VIEWER"],institutions[(n-1)%8].key,flags);}
 const tk=n=>`team${String(n).padStart(2,"0")}`;
 const tournaments=[
 {key:"B_RR",name:"Giải bóng đá 7 người IUH – Cúp Sinh viên mùa Đông",group:"B",format:"ROUND_ROBIN",footballFormat:7,scope:"SINGLE_INSTITUTION",institutionKey:"school1",btcKey:"btc01",teamKeys:[1,2,3,4,5,6].map(tk)},
 {key:"B_KO",name:"Cúp Giao hữu Sinh viên Thành phố – Sân 11",group:"B",format:"KNOCKOUT",footballFormat:11,scope:"INTER_SCHOOL",institutionKey:"school2",btcKey:"btc03",teamKeys:[7,9,16,23,28,33,38,42].map(tk)},
 {key:"B_HYBRID",name:"Giải bóng đá 5 người Khối trường Thành phố – Cúp Kết nối",group:"B",format:"GROUP_AND_KNOCKOUT",footballFormat:5,scope:"INTER_SCHOOL",institutionKey:"school3",btcKey:"btc05",teamKeys:[8,10,17,24,29,34,39,43].map(tk)},
 {key:"C_RR",name:"HUTECH Campus League – Sân 7",group:"C",format:"ROUND_ROBIN",footballFormat:7,scope:"SINGLE_INSTITUTION",institutionKey:"school2",btcKey:"btc04",teamKeys:[11,12,13,14].map(tk)},
 {key:"C_KO",name:"UEH Cúp Đoàn kết – Sân 11",group:"C",format:"KNOCKOUT",footballFormat:11,scope:"SINGLE_INSTITUTION",institutionKey:"school4",btcKey:"btc07",teamKeys:[22,25,26,27].map(tk)},
 {key:"C_HYBRID",name:"Cúp Giao lưu Sinh viên – Futsal Thành phố",group:"C",format:"GROUP_AND_KNOCKOUT",footballFormat:5,scope:"INTER_SCHOOL",institutionKey:"school6",btcKey:"btc11",teamKeys:[15,18,30,35,40,44].map(tk)},
 {key:"D_E2E",name:"Cúp Hành trình Sân Cỏ – Giải kiểm chứng xuyên suốt",group:"D",format:"GROUP_AND_KNOCKOUT",footballFormat:7,scope:"INTER_SCHOOL",institutionKey:"school3",btcKey:"btc06",startDate:"2027-02-05",endDate:"2027-04-06",teamKeys:[19,20,21,31,32,37,41,45].map(tk)},
 {key:"A_OPEN",name:"Cúp Tân Sinh viên Thành phố – Mở đăng ký mới",group:"A",format:"ROUND_ROBIN",footballFormat:7,scope:"INTER_SCHOOL",institutionKey:"school5",btcKey:"btc09",teamKeys:[],fieldSize:4},
 ];
 const manifest={version:1,namespace:NAMESPACE,institutions,accounts,teams,tournaments,refereeKeys,reserveTeamKeys:[36].map(tk),expected:{institutions:8,accounts:960,players:900,activeMembers:810,historicalMembers:90,teams:45,admins:2,btc:16,captains:42,playingCaptains:24,referees:12,viewerOnly:12,tournaments:8,mainRegistrations:44,mainRosterRows:792,pendingRegistrations:30,approvedRegistrations:14,fixtures:18,groups:4,unassignedManualMatches:1}};
 if(accounts.length!==960||new Set(accounts.map(a=>a.id)).size!==960||accounts.filter(a=>a.roles.includes("PLAYER")).length!==900||new Set(teams.map(t=>t.captainKey)).size!==42)throw Error("Manifest identity invariant failed");
 if(accounts.some(a=>(a.accountStatus==="ACTIVE")!==a.isActive))throw Error("Account status/active flag must match the current Admin validation contract");
 const used=tournaments.flatMap(t=>t.teamKeys);if(used.length!==44||new Set(used).size!==44)throw Error("Tournament allocation overlap");
 return manifest;
}
module.exports={buildManifest,id,NAMESPACE};
