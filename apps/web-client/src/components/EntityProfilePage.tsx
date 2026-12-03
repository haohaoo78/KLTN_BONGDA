import {useEffect,useState,useCallback,type ReactNode} from 'react';
import {getCareer,type CareerData,type CareerStats} from '../api/achievements';
import {NOTIFICATION_REALTIME_EVENT} from '../api/client';
import {useMatchFeedInvalidation} from '../hooks/useMatchFeedInvalidation';
import {getPublicTeamDetail,type PublicTeamPlayer} from '../api/competition';
import {TournamentDetailPanel} from './TournamentDetailPanel';
import {Modal} from './Modal';
import {ProfileLink,PROFILE_OPEN_EVENT,profileHref,type ProfileTarget} from './ProfileLink';
import './sport-achievements.css';
import {lineupPositionLabel} from '../utils/matchLineupPresentation';

const date=(value:string|null)=>value?new Date(value).toLocaleDateString('vi-VN'):'Chưa công bố';
const participation:Record<string,string>={STARTED:'Đá chính',SUBSTITUTE_USED:'Dự bị vào sân',UNUSED_SUBSTITUTE:'Dự bị không vào sân',ABSENT:'Vắng mặt',INELIGIBLE:'Không đủ điều kiện',UNCONFIRMED:'Chưa đủ dữ liệu xác nhận thi đấu'};
const rank=(value:number|null)=>value===1?'Vô địch':value===2?'Á quân':value===3?'Hạng ba':'Chưa có thứ hạng chung cuộc được công nhận';
function readTarget():ProfileTarget|null{const q=new URLSearchParams(window.location.search),kind=q.get('profile'),id=q.get('profileId');return id&&(kind==='players'||kind==='teams')?{kind,id,tab:q.get('profileTab')??undefined}:null}

/** A detail page inside the existing actor/guest shell, with a shareable URL.
 * Only read-only sporting data is rendered here. */
export function EntityProfileBoundary({children,canNavigate,onBlocked,routeKey}:{children:ReactNode;canNavigate:()=>boolean;onBlocked:()=>void;routeKey:string}){
 const [target,setTarget]=useState<ProfileTarget|null>(readTarget),[navigation,setNavigation]=useState(0);
 useEffect(()=>{setTarget(readTarget())},[routeKey]);
 useEffect(()=>{
  const open=(event:Event)=>{if(!canNavigate()){onBlocked();return;}const next=(event as CustomEvent<ProfileTarget>).detail;
   window.history.pushState(window.history.state,'',profileHref(next.kind,next.id,next.tab));setTarget(next);setNavigation(v=>v+1);window.scrollTo({top:0});};
  const pop=()=>{setTarget(readTarget());setNavigation(v=>v+1)};window.addEventListener(PROFILE_OPEN_EVENT,open);window.addEventListener('popstate',pop);
  return()=>{window.removeEventListener(PROFILE_OPEN_EVENT,open);window.removeEventListener('popstate',pop)};
 },[canNavigate,onBlocked]);
 const close=()=>{const url=new URL(window.location.href);for(const key of ['profile','profileId','profileTab'])url.searchParams.delete(key);window.history.pushState(window.history.state,'',url.pathname+url.search);setTarget(null)};
 return target?<EntityProfilePage key={`${target.kind}:${target.id}:${navigation}`} target={target} onBack={close}/>:<>{children}</>;
}

export function EntityProfilePage({target,onBack}:{target:ProfileTarget;onBack:()=>void}){
 const [data,setData]=useState<CareerData|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[filter,setFilter]=useState(''),[tab,setTab]=useState(target.tab??'overview'),[revision,setRevision]=useState(0);
 const [members,setMembers]=useState<PublicTeamPlayer[]>([]),[memberError,setMemberError]=useState(''),[tournament,setTournament]=useState('');
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);useMatchFeedInvalidation(refresh);
 useEffect(()=>{window.addEventListener(NOTIFICATION_REALTIME_EVENT,refresh);return()=>window.removeEventListener(NOTIFICATION_REALTIME_EVENT,refresh)},[refresh]);
 useEffect(()=>{let current=true;setLoading(true);setError('');getCareer(target.kind,target.id,filter).then(result=>{if(current)setData(result)}).catch(e=>{if(current){setError(e instanceof Error?e.message:'Chưa tải được thành tích.');setData(null)}}).finally(()=>{if(current)setLoading(false)});return()=>{current=false}},[target.kind,target.id,filter,revision]);
 useEffect(()=>{if(target.kind!=='teams')return;let current=true;getPublicTeamDetail(target.id).then(d=>{if(current)setMembers(d.players)}).catch(()=>{if(current)setMemberError('Danh sách thành viên hiện tại chưa được công khai; lịch sử thi đấu vẫn được bảo toàn.')});return()=>{current=false}},[target.kind,target.id]);
 const personal=target.kind==='players',profile=data?.profile,name=personal?profile?.fullName:profile?.name;
 const portrait=personal?profile?.avatarUrl:profile?.logoUrl;
 const tabs=personal?[['overview','Tổng quan'],['achievements','Thành tích'],['history','Lịch sử thi đấu']]:[['overview','Tổng quan'],['members','Thành viên'],['history','Lịch thi đấu & kết quả'],['achievements','Thành tích']];
 const tournamentLink=(id:string,label:string)=><button className="text-button" type="button" onClick={()=>setTournament(id)}>{label}</button>;
 return <section className="sport-profile-page sc-ui" aria-label={personal?'Hồ sơ cầu thủ':'Hồ sơ đội bóng'}>
  <button type="button" className="button button-secondary" onClick={onBack}>← Quay lại</button>
  {error?<div role="alert" className="message-banner message-error">{error}<button type="button" className="text-button" onClick={refresh}>Thử lại</button></div>:null}
  {loading?<p role="status">Đang đối chiếu thành tích…</p>:null}
  {data&&profile?<><header className="sport-profile-heading">
   {portrait?<img src={portrait} alt=""/>:<span className="sport-profile-initial">{name?.slice(0,1)??'?'}</span>}
   <div><span className="eyebrow">{personal?'HỒ SƠ CẦU THỦ':'HỒ SƠ ĐỘI BÓNG'}</span><h1>{name??'Chưa cập nhật họ tên'}</h1><p>{profile.institutionName??'Chưa cập nhật trường'}{personal&&profile.teamId?<> · <ProfileLink kind="teams" id={profile.teamId}>{profile.teamName}</ProfileLink></>:null}</p>{personal?<small>Thông tin đăng ký hiện tại: {lineupPositionLabel(profile.position??null)} · {profile.jerseyNumber!=null?`Số áo ${profile.jerseyNumber}`:'Chưa có số áo'}. Số áo và vị trí từng trận được hiển thị trong lịch sử.</small>:null}</div>
  </header>
  <nav className="sport-profile-tabs" aria-label="Nội dung hồ sơ">{tabs.map(([key,label])=><button key={key} type="button" aria-current={tab===key?'page':undefined} onClick={()=>setTab(key)}>{label}</button>)}</nav>
  {tab!=='members'?<label className="sport-profile-filter">Giải đấu<select disabled={loading} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tất cả giải đã tham gia</option>{data.tournaments.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>:null}
  {tab==='overview'?<><p>{personal?'Thành tích gắn với danh tính cầu thủ qua các đội đã thi đấu.':profile.description??'Lịch sử và thành tích của đội được tổng hợp từ kết quả chính thức.'}</p><StatStrip stats={data.totals} personal={personal}/><p className="sport-source-note">Chỉ cộng trận và sự kiện có kết quả được công nhận chính thức. Cầu thủ dự bị chưa vào sân không được tính là đã thi đấu.</p><button type="button" className="primary-button" onClick={()=>setTab('achievements')}>Xem {personal?'thành tích cá nhân':'thành tích đội bóng'}</button></>:null}
  {tab==='achievements'?<>
   {!personal&&data.medals?<div className="sport-podium-totals">{[['Vô địch',data.medals.champion],['Á quân',data.medals.runnerUp],['Hạng ba',data.medals.thirdPlace]].map(([label,value])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>:null}
   <StatStrip stats={data.totals} personal={personal}/>
   {data.history.some(h=>h.goalsPendingReconciliation||h.appearanceUnknown)?<p className="message-banner message-info">Một số trận còn thiếu dữ liệu xác minh cầu thủ hoặc đang đối soát bàn thắng. Các con số là phần đã được xác minh, chưa phải tổng đầy đủ.</p>:null}
   {personal?<section><h2>Danh hiệu cá nhân</h2>{data.awards.length?data.awards.map((award,i)=><p key={i}>{award.name} · {tournamentLink(award.tournamentId,award.tournamentName)}</p>):<p className="sport-empty">{data.awardsStatus}</p>}</section>:null}
   <h2>Lịch sử tham gia giải đấu</h2>{data.history.length?<div className="sport-table-scroll"><table className="sport-table"><thead><tr><th>Giải đấu</th><th>Đội bóng</th><th>Thời gian</th><th>Số trận đã thi đấu</th><th>Kết quả / thành tích chính thức của đội</th></tr></thead><tbody>{data.history.map(h=><tr key={h.tournament.id}><td>{tournamentLink(h.tournament.id,h.tournament.name)}</td><td>{h.teams.map(t=><div key={t.teamId}><ProfileLink kind="teams" id={t.teamId}>{t.name??'Đội bóng'}</ProfileLink></div>)}</td><td>{date(h.tournament.startDate)} – {date(h.tournament.endDate)}</td><td>{h.officialMatches}</td><td>{h.tournament.status!=='COMPLETED'?'Chưa tổng kết chính thức':h.teams.map(t=><div key={t.teamId}>{rank(t.rank)}</div>)}</td></tr>)}</tbody></table></div>:<p className="sport-empty">Chưa có lịch sử tham gia giải đấu được công khai.</p>}
  </>:null}
  {tab==='history'?<><h2>{personal?'Lịch sử thi đấu':'Lịch thi đấu & kết quả'}</h2>{data.matches.length?<div className="sport-table-scroll"><table className="sport-table"><thead><tr><th>Ngày / Giải đấu</th><th>Trận đấu</th><th>Kết quả</th>{personal?<><th>Tham gia · số áo · vị trí</th><th>Phút</th><th>Bàn / thẻ</th></>:<th>Trạng thái</th>}</tr></thead><tbody>{[...data.matches].sort((a,b)=>(b.matchDate??'').localeCompare(a.matchDate??'')).map((m,i)=><tr key={`${m.matchId}:${i}`}><td>{date(m.matchDate)}<small>{tournamentLink(m.tournamentId,m.tournamentName)}</small></td><td><a href={`/matches/${encodeURIComponent(m.matchId)}`}>{m.homeTeam??'Chờ xác định'} – {m.awayTeam??'Chờ xác định'}</a><small>{m.round}</small></td><td>{m.official?`${m.homeScore}–${m.awayScore}`:'Chưa có kết quả chính thức'}</td>{personal?<><td>{participation[m.participation??'']??'Chưa xác định'}<small><ProfileLink kind="teams" id={m.teamId}>{m.teamName}</ProfileLink> · #{m.jerseyNumber??'—'} · {lineupPositionLabel(m.position??null)}</small></td><td>{m.minutesPlayed==null?'Chưa đủ dữ liệu':m.minutesPlayed}</td><td>{m.goals==null?'Đang đối soát':m.goals} bàn · {m.yellowCards??0} vàng · {(m.directRedCards??0)+(m.secondYellowCards??0)} đỏ{m.events?.length?<details><summary>Sự kiện</summary>{m.events.map(e=><small key={e.id}>{({GOAL:'Bàn thắng',PENALTY_GOAL:'Bàn phạt đền',YELLOW_CARD:'Thẻ vàng',RED_CARD:'Thẻ đỏ',SECOND_YELLOW_CARD:'Vàng thứ hai',SUBSTITUTION_IN:'Vào sân',SUBSTITUTION_OUT:'Ra sân'} as Record<string,string>)[e.type]??e.type} · {e.minute??'—'}′</small>)}</details>:null}</td></>:<td>{m.official?'Kết quả chính thức':m.status==='IN_PROGRESS'?'Đang thi đấu':m.matchDate?'Theo lịch đã công bố':'Chưa công bố lịch'}</td>}</tr>)}</tbody></table></div>:<p className="sport-empty">Chưa có lịch sử thi đấu được xác nhận.</p>}</>:null}
  {tab==='members'?<><h2>Thành viên hiện tại</h2>{memberError?<p>{memberError}</p>:members.length?<div className="sport-members">{members.map(member=><div key={member.id}><span>#{member.jerseyNumber??'—'}</span><ProfileLink kind="players" id={member.id}>{member.fullName??'Cầu thủ'}</ProfileLink><small>{lineupPositionLabel(member.position??null)}</small></div>)}</div>:<p className="sport-empty">Chưa có thành viên được công khai.</p>}</>:null}
  </>:null}
  {tournament?<Modal open title="Chi tiết giải đấu" onClose={()=>setTournament('')} className="public-tournament-modal shared-screen"><TournamentDetailPanel tournamentId={tournament} publicTabs institutions={[]} onClose={()=>setTournament('')}/></Modal>:null}
 </section>;
}

function StatStrip({stats,personal}:{stats:CareerStats;personal:boolean}){
 const values:Array<[string,number|string|null|undefined]>=personal?[['Giải tham gia',stats.tournaments],['Trận đã thi đấu',stats.appearances],['Đá chính',stats.starts],['Vào sân từ dự bị',stats.substituteAppearances],['Phút thi đấu',stats.minutesPlayed],['Bàn thắng',stats.goals],['Kiến tạo',stats.assists??'Chưa thu thập'],['Thẻ vàng',stats.yellowCards],['Thẻ đỏ / truất quyền',stats.redCards]]:[['Giải tham gia',stats.tournaments],['Trận đã đấu',stats.played],['Thắng',stats.won],['Hòa',stats.drawn],['Thua',stats.lost],['Bàn thắng',stats.goalsFor],['Bàn thua',stats.goalsAgainst],['Hiệu số',stats.goalDifference],['Tỷ lệ thắng',`${stats.winRate??0}%`]];
 return <dl className="sport-stat-strip">{values.map(([label,value])=><div key={label}><dt>{label}</dt><dd style={value==null||typeof value==='string'&&value.startsWith('Chưa')?{fontSize:14,fontWeight:500}:undefined}>{value==null?'Chưa đủ dữ liệu':value}</dd></div>)}</dl>;
}
