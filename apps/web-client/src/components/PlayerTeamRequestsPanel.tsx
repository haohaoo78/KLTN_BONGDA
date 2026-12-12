import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { UserProfilePublic } from "@sfl/shared";
import { Modal } from "./Modal";
import { ApiError, NOTIFICATION_REALTIME_EVENT } from '../api/client';
import { useDialog } from './DialogProvider';
import { matchesRequestSearch, requestDate, requestProfileValue, RequestStatus, RequestTimeline } from './playerRequestPresentation';
import './player-requests.css';
import { CaptainMemberRequests } from "./CaptainMemberRequests";
import {
  getMyPlayerLeaveRequests,
  getMyPlayerTeamRequests,
  getPublicTeamDetail,
  getPlayers,
  getTeamPlayerLeaveRequests,
  getTeamPlayerRequests,
  getMyManagedTeams,
  getJoinableTeams,
  respondPlayerLeaveRequest,
  respondPlayerTeamRequest,
  submitPlayerLeaveRequest,
  submitPlayerTeamRequest,
  editPlayerTeamRequest,
  withdrawPlayerLeaveRequest,
  withdrawPlayerTeamRequest,
  type Player,
  type PlayerLeaveRequest,
  type PlayerTeamRequest,
  type PublicTeamDetail,
  type Team,
} from "../api/competition";

type Props = {
  mode: "player" | "captain" | "both";
  embedded?: boolean;
  scopeTeamId?: string;
  viewMode?: "player" | "captain";
  onViewModeChange?: (mode: "player" | "captain") => void;
  ownedTeams: Team[];
  fullName: string;
  studentId: string;
  profileData?: UserProfilePublic["profileData"];
  institutionId?: string | null;
  onNotice: (message: string) => void;
  onMembershipChanged?: () => void;
};

const requestStatusLabels: Record<PlayerTeamRequest["status"], string> = {
  PENDING: "Chờ đội trưởng",
  APPROVED: "Đã được thêm vào đội",
  REJECTED: "Đã từ chối",
  WITHDRAWN: "Đã rút yêu cầu",
};

const leaveStatusLabels: Record<PlayerLeaveRequest["status"], string> = {
  PENDING: "Chờ xử lý",
  APPROVED: "Đã duyệt rời đội",
  REJECTED: "Đã từ chối",
  WITHDRAWN: "Đã rút yêu cầu",
};

const playerProfileLabels: Record<string, string> = {
  gender: "Giới tính",
  faculty: "Khoa",
  major: "Ngành học",
  academicYear: "Niên khóa",
  playingPosition: "Vị trí thi đấu",
  dominantFoot: "Chân thuận",
  heightCm: "Chiều cao",
  weightKg: "Cân nặng",
  phone: "Điện thoại",
};

function playerProfileEntries(profileData?: UserProfilePublic["profileData"]) {
  if (!profileData) return [];
  return Object.entries(playerProfileLabels)
    .map(([key, label]) => ({ key, label, value: profileData[key as keyof NonNullable<UserProfilePublic["profileData"]>] }))
    .filter((entry): entry is { key: string; label: string; value: string } => typeof entry.value === "string" && Boolean(entry.value.trim()));
}

export function PlayerTeamRequestsPanel({
  mode: accountMode,
  embedded = false,
  scopeTeamId = "",
  viewMode,
  onViewModeChange,
  ownedTeams,
  fullName,
  studentId,
  profileData,
  institutionId,
  onNotice,
  onMembershipChanged,
}: Props) {
  const [localCombinedView, setLocalCombinedView] = useState<"player" | "captain">("player");
  const combinedView = viewMode ?? localCombinedView;
  const mode = accountMode === "both" ? combinedView : accountMode;
  const changeCombinedView = (next: "player" | "captain") => {
    if (onViewModeChange) onViewModeChange(next);
    else setLocalCombinedView(next);
  };
  const [teams, setTeams] = useState<Team[]>([]);
  const [requests, setRequests] = useState<PlayerTeamRequest[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<PlayerLeaveRequest[]>([]);
  const [members, setMembers] = useState<Player[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [selectedTeamDetail, setSelectedTeamDetail] = useState<PublicTeamDetail | null>(null);
  const [teamPreviewOpen, setTeamPreviewOpen] = useState(false);
  const [teamDetailLoading, setTeamDetailLoading] = useState(false);
  const [applicantName, setApplicantName] = useState(fullName);
  const [applicantStudentId, setApplicantStudentId] = useState(studentId);
  const [joinMessage, setJoinMessage] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [teamScope, setTeamScope] = useState(scopeTeamId);
  useEffect(() => { setTeamScope(scopeTeamId); }, [scopeTeamId]);
  const [requestKind, setRequestKind] = useState<"JOIN" | "LEAVE">("JOIN");
  const [requestStatus, setRequestStatus] = useState<PlayerTeamRequest["status"] | "ALL">("ALL");
  const [requestSearch, setRequestSearch] = useState("");
  const [requestedFrom, setRequestedFrom] = useState("");
  const [requestedTo, setRequestedTo] = useState("");
  const [requestPage, setRequestPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const deciding = useRef(false);
  const loadVersion = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [joinDecisionError, setJoinDecisionError] = useState<{ requestId: string; message: string } | null>(null);
  const { confirm } = useDialog();
  const [playerKind, setPlayerKind] = useState<'ALL'|'JOIN'|'LEAVE'>('ALL');
  const [selectedLeaveId, setSelectedLeaveId] = useState('');
  const [selectedJoinRequest, setSelectedJoinRequest] = useState<PlayerTeamRequest | null>(null);
  const [editingJoinRequest, setEditingJoinRequest] = useState<PlayerTeamRequest | null>(null);
  const [playerActionOpen, setPlayerActionOpen] = useState<"join" | "leave" | null>(null);
  const [managerRequestsOpen, setManagerRequestsOpen] = useState(false);

  const load = useCallback(async () => {
    const loadId = ++loadVersion.current;
    setLoading(true);
    setError(null);
    try {
      if (mode === "player") {
        const [joinableTeams, requestResult, leaveResult] = await Promise.all([
          institutionId ? getJoinableTeams() : Promise.resolve([]),
          getMyPlayerTeamRequests(),
          getMyPlayerLeaveRequests(),
        ]);
        if (loadVersion.current !== loadId) return;
        setTeams(joinableTeams);
        setSelectedTeamId(current => joinableTeams.some(team => team.id === current) ? current : "");
        setRequests(requestResult.requests);
        setLeaveRequests(leaveResult.requests);
        const currentTeam = ownedTeams.find((team) => team.isActive);
        const activeMembers = currentTeam ? (await getPlayers(currentTeam.id)).players : [];
        if (loadVersion.current === loadId) setMembers(activeMembers);
      } else if (mode === "captain") {
        const { teams: captainTeams } = await getMyManagedTeams();
        if (loadVersion.current !== loadId) return;
        const [joinLists, leaveLists] = await Promise.all([
          Promise.all(captainTeams.map((team) => getTeamPlayerRequests(team.id))),
          Promise.all(captainTeams.map((team) => getTeamPlayerLeaveRequests(team.id))),
        ]);
        const leaves = leaveLists.flatMap(result => result.requests);
        const joins = joinLists.flatMap(result => result.requests);
        const memberLists = embedded ? await Promise.allSettled(
          captainTeams
            .filter(team => joins.some(request => request.teamId === team.id && request.status === "PENDING")
              || leaves.some(request => request.teamId === team.id))
            .map(team => getPlayers(team.id, leaves.some(request => request.teamId === team.id))),
        ) : [];
        if (loadVersion.current !== loadId) return;
        setTeams(captainTeams);
        setRequests(joins);
        setLeaveRequests(leaves);
        setMembers(memberLists.flatMap(result => result.status === "fulfilled" ? result.value.players : []));
      }
    } catch (err) {
      if (loadVersion.current === loadId) setError(err instanceof Error ? err.message : "Không tải được dữ liệu thành viên.");
    } finally {
      if (loadVersion.current === loadId) setLoading(false);
    }
  }, [embedded, mode, ownedTeams, institutionId]);

  useEffect(() => {
    setApplicantName(fullName);
    setApplicantStudentId(studentId);
  }, [fullName, studentId]);

  useEffect(() => {
    if (mode !== "player" || !selectedTeamId) {
      setSelectedTeamDetail(null);
      return;
    }
    let active = true;
    setTeamDetailLoading(true);
    getPublicTeamDetail(selectedTeamId)
      .then((detail) => { if (active) setSelectedTeamDetail(detail); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Không tải được chi tiết câu lạc bộ."); })
      .finally(() => { if (active) setTeamDetailLoading(false); });
    return () => { active = false; };
  }, [mode, selectedTeamId]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (mode !== "player" && !embedded) return;
    const refresh=()=>void load();
    window.addEventListener(NOTIFICATION_REALTIME_EVENT,refresh);
    return()=>window.removeEventListener(NOTIFICATION_REALTIME_EVENT,refresh);
  },[embedded,load,mode]);
  useEffect(()=>{setSelectedJoinRequest(current=>current?requests.find(r=>r.id===current.id)??null:null);},[requests]);

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || loading || !teams.some(team => team.id === selectedTeamId)) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitPlayerTeamRequest({
        teamId: selectedTeamId,
        fullName: applicantName.trim(),
        birthDate: profileData?.birthDate ?? undefined,
        studentId: applicantStudentId.trim() || undefined,
        profileData: Object.fromEntries(playerProfileEntries(profileData).map(({ key, value }) => [key, value])),
        message: joinMessage.trim() || undefined,
      });
      setJoinMessage("");
      setPlayerActionOpen(null);
      onNotice("Đã gửi yêu cầu tham gia đội bóng.");
      await load();
    } catch (err) {
      if (err instanceof ApiError && (err.code === "TEAM_NOT_ACCEPTING_MEMBERS" || err.code === "TEAM_NOT_FOUND")) {
        setSelectedTeamDetail(null);
        setSelectedTeamId("");
        await load();
      }
      setError(err instanceof Error ? err.message : "Không gửi được yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingJoinRequest) return;
    setSubmitting(true);
    setError(null);
    try {
      const { request } = await editPlayerTeamRequest(editingJoinRequest.id, {
        teamId: editingJoinRequest.teamId,
        fullName: applicantName.trim(),
        birthDate: profileData?.birthDate ?? undefined,
        studentId: applicantStudentId.trim() || undefined,
        profileData: Object.fromEntries(playerProfileEntries(profileData).map(({ key, value }) => [key, value])),
        message: joinMessage.trim() || undefined,
      });
      setRequests((current) => current.some((item) => item.id === request.id)
        ? current.map((item) => item.id === request.id ? request : item)
        : [request, ...current]);
      setSelectedJoinRequest(request);
      setEditingJoinRequest(null);
      onNotice("Đã cập nhật và gửi lại yêu cầu gia nhập đội.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được yêu cầu.");
    } finally { setSubmitting(false); }
  }

  async function handleLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await submitPlayerLeaveRequest(leaveReason.trim());
      setLeaveReason("");
      setPlayerActionOpen(null);
      onNotice("Đã gửi yêu cầu rời đội. Bạn vẫn là thành viên cho đến khi yêu cầu được duyệt.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không gửi được yêu cầu rời đội.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinDecision(request: PlayerTeamRequest, status: "APPROVED" | "REJECTED", note?: string) {
    if (deciding.current || request.status !== "PENDING" || mode !== "captain") return false;
    const reason = note ?? decisionReasons[request.id]?.trim() ?? "";
    if (status === "REJECTED" && !reason) {
      setError("Cần nhập lý do khi từ chối yêu cầu gia nhập.");
      return false;
    }
    deciding.current = true;
    setSubmitting(true);
    setError(null);
    setJoinDecisionError(null);
    try {
      await respondPlayerTeamRequest(request.id, status, reason || undefined);
      onNotice(status === "APPROVED"
        ? `${request.fullName ?? "Cầu thủ"} đã được thêm vào đội.`
        : "Đã từ chối yêu cầu gia nhập đội.");
      await load();
      onMembershipChanged?.();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không xử lý được yêu cầu.";
      if (embedded) setJoinDecisionError({ requestId: request.id, message });
      else setError(message);
      return false;
    } finally {
      deciding.current = false;
      setSubmitting(false);
    }
  }

  async function handleLeaveDecision(request: PlayerLeaveRequest, decision: "APPROVED" | "REJECTED", note?: string) {
    if (deciding.current || request.status !== "PENDING" || mode !== "captain") return false;
    const reason = note ?? decisionReasons[request.id]?.trim() ?? "";
    if (decision === "REJECTED" && !reason) {
      setError("Cần nhập lý do khi từ chối yêu cầu rời đội.");
      return false;
    }
    deciding.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await respondPlayerLeaveRequest({
        requestId: request.id,
        decision,
        decisionReason: reason || undefined,
      });
      onNotice(decision === "APPROVED" ? "Đã duyệt yêu cầu rời đội." : "Đã từ chối yêu cầu rời đội.");
      await load();
      onMembershipChanged?.();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xử lý được yêu cầu rời đội.");
      return false;
    } finally {
      deciding.current = false;
      setSubmitting(false);
    }
  }

  async function handleWithdraw(id: string, leave = false) {
    if (!await confirm({title:'Thu hồi yêu cầu đang chờ?',description:leave?'Yêu cầu rời đội này sẽ được rút lại. Bạn tiếp tục là thành viên của đội.':'Đội trưởng sẽ không tiếp tục xét yêu cầu gia nhập này.',confirmLabel:'Thu hồi yêu cầu'})) return;
    setSubmitting(true);
    setError(null);
    try {
      if (leave) await withdrawPlayerLeaveRequest(id);
      else await withdrawPlayerTeamRequest(id);
      onNotice("Đã rút yêu cầu đang chờ.");
      await load();
      setSelectedJoinRequest(null);setSelectedLeaveId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không rút được yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  }

  if (embedded && mode === "captain") {
    return <CaptainMemberRequests teams={teams} joins={requests} leaves={leaveRequests} members={members} scopeTeamId={scopeTeamId}
      loading={loading} submitting={submitting} error={error} joinDecisionError={joinDecisionError}
      reload={() => { setJoinDecisionError(null); void load(); }}
      onDecision={(item, decision, reason) => item.kind === "join"
        ? handleJoinDecision(item.request, decision, reason)
        : handleLeaveDecision(item.request, decision, reason)} />;
  }

  const teamById = new Map(teams.map((team) => [team.id, team.name]));
  const currentTeam = mode === "player" ? ownedTeams.find((team) => team.isPlayer && team.isActive) : undefined;
  const pendingLeave = leaveRequests.find((request) => request.status === "PENDING");
  const hasPendingJoin = requests.some((request) => request.status === "PENDING");
  const invalidDateRange = Boolean(requestedFrom && requestedTo && requestedFrom > requestedTo);
  const filteredJoinRequests = requests.filter((request) => {
    if (invalidDateRange || mode === "captain" && teamScope && request.teamId !== teamScope) return false;
    const matchesStatus = requestStatus === "ALL" || request.status === requestStatus;
    const created = request.createdAt.slice(0, 10);
    const matchesDate = (!requestedFrom || created >= requestedFrom) &&
      (!requestedTo || created <= requestedTo);
    const matchesSearch = matchesRequestSearch(requestSearch,
      request.fullName,
      request.studentId,
      request.contactEmail,
      request.message,
      teamById.get(request.teamId) ?? request.teamName,
    );
    return matchesStatus && matchesDate && matchesSearch;
  });
  const filteredLeaveRequests = leaveRequests.filter((request) => {
    if (invalidDateRange || mode === "captain" && teamScope && request.teamId !== teamScope) return false;
    const matchesStatus = requestStatus === "ALL" || request.status === requestStatus;
    const created = request.requestedAt.slice(0, 10);
    const matchesDate = (!requestedFrom || created >= requestedFrom) &&
      (!requestedTo || created <= requestedTo);
    const matchesSearch = matchesRequestSearch(requestSearch,
      request.playerName,
      request.teamName,
      request.reason,
    );
    return matchesStatus && matchesDate && matchesSearch;
  });
  const selectedLeaveRequest=leaveRequests.find(r=>r.id===selectedLeaveId);
  const personalRows=[
    ...(playerKind==='LEAVE'?[]:filteredJoinRequests.map(request=>({kind:'JOIN' as const,id:request.id,team:teamById.get(request.teamId)??request.teamName??'Đội bóng',status:request.status,date:request.createdAt,message:request.message,request}))),
    ...(playerKind==='JOIN'?[]:filteredLeaveRequests.map(request=>({kind:'LEAVE' as const,id:request.id,team:request.teamName,status:request.status,date:request.requestedAt,message:request.reason,request}))),
  ].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const personalPageCount=Math.max(1,Math.ceil(personalRows.length/8)),personalPage=Math.min(requestPage,personalPageCount-1);
  const allPersonal=[...requests,...leaveRequests];
  const playerContent=<div className="pr-history">
    <div className="pr-summary" aria-label="Thống kê yêu cầu thành viên">{[{label:'Chờ xử lý',status:'PENDING',count:allPersonal.filter(r=>r.status==='PENDING').length},{label:'Đã chấp thuận',status:'APPROVED',count:allPersonal.filter(r=>r.status==='APPROVED').length},{label:'Đã từ chối',status:'REJECTED',count:allPersonal.filter(r=>r.status==='REJECTED').length}].map(s=><button key={s.status} type="button" aria-pressed={requestStatus===s.status} className={requestStatus===s.status?'is-active':''} onClick={()=>{setRequestStatus(requestStatus===s.status?'ALL':s.status as PlayerTeamRequest['status']);setRequestPage(0);}}><span>{s.label}</span><strong>{s.count}</strong></button>)}</div>
    <div className="pr-history-heading"><h3>Yêu cầu đã gửi</h3><span className="pr-form-note">Gia nhập và rời câu lạc bộ</span></div>
    <div className="pr-toolbar"><label className="field">Tìm đội hoặc nội dung<input value={requestSearch} onChange={e=>{setRequestSearch(e.target.value);setRequestPage(0);}} maxLength={150} placeholder="Tên đội, lời nhắn, lý do…"/></label><label className="field">Loại yêu cầu<select value={playerKind} onChange={e=>{setPlayerKind(e.target.value as typeof playerKind);setRequestPage(0);}}><option value="ALL">Tất cả loại yêu cầu</option><option value="JOIN">Gia nhập đội</option><option value="LEAVE">Rời đội</option></select></label><label className="field">Trạng thái<select value={requestStatus} onChange={e=>{setRequestStatus(e.target.value as typeof requestStatus);setRequestPage(0);}}><option value="ALL">Tất cả trạng thái</option><option value="PENDING">Chờ xử lý</option><option value="APPROVED">Đã chấp thuận</option><option value="REJECTED">Đã từ chối</option><option value="WITHDRAWN">Đã thu hồi</option></select></label><button type="button" className="text-button" onClick={()=>{setRequestSearch('');setRequestStatus('ALL');setPlayerKind('ALL');setRequestPage(0);}}>Đặt lại</button></div>
    <div className="pr-count"><span>{personalRows.length} yêu cầu phù hợp</span>{personalPageCount>1?<span>Trang {personalPage+1}/{personalPageCount}</span>:null}</div>
    {personalRows.length?<div className="pr-list">{personalRows.slice(personalPage*8,(personalPage+1)*8).map(row=><article className="pr-row" key={row.kind+row.id}><div><span className="pr-kind">{row.kind==='JOIN'?'GIA NHẬP ĐỘI':'RỜI ĐỘI'}</span><h3>{row.team}</h3>{row.message?<p>{row.message}</p>:<p>Hồ sơ cầu thủ được gửi kèm yêu cầu.</p>}</div><div className="pr-meta"><RequestStatus status={row.status}>{row.kind==='JOIN'?requestStatusLabels[row.status]:leaveStatusLabels[row.status]}</RequestStatus><time dateTime={row.date}>{requestDate(row.date)}</time></div><div className="pr-row-actions"><button type="button" className="secondary-button" onClick={()=>{setError(null);if(row.kind==='JOIN')setSelectedJoinRequest(row.request);else setSelectedLeaveId(row.id);}}>Xem chi tiết</button></div></article>)}</div>:<div className="pr-empty"><h3>{allPersonal.length?'Không có yêu cầu phù hợp':'Chưa có yêu cầu đã gửi'}</h3><p>{allPersonal.length?'Thử thay đổi loại yêu cầu, trạng thái hoặc từ khóa.':'Yêu cầu gia nhập, rời đội và phản hồi của đội trưởng sẽ hiển thị tại đây.'}</p></div>}
    {personalPageCount>1?<div className="pr-page-actions"><button type="button" className="text-button" disabled={!personalPage} onClick={()=>setRequestPage(personalPage-1)}>Trước</button><span>{personalPage+1}/{personalPageCount}</span><button type="button" className="text-button" disabled={personalPage+1>=personalPageCount} onClick={()=>setRequestPage(personalPage+1)}>Sau</button></div>:null}
  </div>;
  const managerRows = mode === "player"
    ? []
    : requestKind === "JOIN"
      ? filteredJoinRequests.map((request) => ({ kind: "JOIN" as const, request }))
      : filteredLeaveRequests.map((request) => ({ kind: "LEAVE" as const, request }));
  const pageCount = Math.ceil(managerRows.length / 10);
  const joinRequestsForDisplay = mode === "player"
    ? requests
    : requestKind === "JOIN"
      ? managerRows.slice(requestPage * 10, requestPage * 10 + 10)
          .flatMap((row) => row.kind === "JOIN" ? [row.request] : [])
      : [];
  const leaveRequestsForDisplay = mode === "player"
    ? leaveRequests
    : requestKind === "LEAVE"
      ? managerRows.slice(requestPage * 10, requestPage * 10 + 10)
          .flatMap((row) => row.kind === "LEAVE" ? [row.request] : [])
      : [];

  const managerContent = <div className="actor-member-requests">{mode === "captain" ? <label className="field actor-team-filter">Đội cần xử lý<select value={teamScope} onChange={event=>{setTeamScope(event.target.value);setRequestPage(0);}}><option value="">Tất cả đội quản lý</option>{teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label> : null}      {mode !== "player" ? (
        <div className="section-toolbar">
          <label className="field">Loại yêu cầu
            <select value={requestKind} onChange={(event) => { setRequestKind(event.target.value as "JOIN" | "LEAVE"); setRequestPage(0); }}>
              {mode === "captain" ? <option value="JOIN">Gia nhập đội</option> : null}
              <option value="LEAVE">Rời đội</option>
            </select>
          </label>
          <label className="field">Trạng thái
            <select value={requestStatus} onChange={(event) => { setRequestStatus(event.target.value as PlayerTeamRequest["status"] | "ALL"); setRequestPage(0); }}>
              <option value="ALL">Tất cả</option>
              <option value="PENDING">Chờ xử lý</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Đã từ chối</option>
              <option value="WITHDRAWN">Đã rút</option>
            </select>
          </label>
          <label className="field">Tìm kiếm
            <input value={requestSearch} onChange={(event) => { setRequestSearch(event.target.value); setRequestPage(0); }} maxLength={100} />
          </label>
          <label className="field">Từ ngày
            <input type="date" value={requestedFrom} onChange={(event) => { setRequestedFrom(event.target.value); setRequestPage(0); }} />
          </label>
          <label className="field">Đến ngày
            <input type="date" value={requestedTo} onChange={(event) => { setRequestedTo(event.target.value); setRequestPage(0); }} />
          </label>
        </div>
      ) : null}
      {mode !== "player" && invalidDateRange ? (
        <div className="message-banner message-error" role="alert">Từ ngày không được sau Đến ngày.</div>
      ) : null}

      {mode === "captain" && joinRequestsForDisplay.length ? (
        <div className="institution-list">
          <h3>Lịch sử yêu cầu gia nhập đội</h3>
          {joinRequestsForDisplay.map((request) => (
            <article className="institution-row" key={request.id}>
              <div>
                <span className="eyebrow">{teamById.get(request.teamId) ?? "Đội bóng"} · {requestStatusLabels[request.status]}</span>
                <p>Gửi lúc: {new Date(request.createdAt).toLocaleString("vi-VN")}</p>
                <h3>{request.fullName ?? "Cầu thủ"}</h3>
                {request.studentId ? <p>MSSV: {request.studentId}</p> : null}
                {request.birthDate ? <p>Ngày sinh: {request.birthDate}</p> : null}
                {request.contactEmail ? <p>Email: {request.contactEmail}</p> : null}
                {Object.entries(request.profileData ?? {}).filter(([, value]) => Boolean(value)).length ? <dl className="request-player-profile-facts">{Object.entries(request.profileData ?? {}).filter(([, value]) => Boolean(value)).map(([key, value]) => <div key={key}><dt>{playerProfileLabels[key] ?? key}</dt><dd>{key === "heightCm" ? `${value} cm` : key === "weightKg" ? `${value} kg` : value}</dd></div>)}</dl> : null}
                {request.message ? <p>{request.message}</p> : null}
                {request.reviewedBy ? <p>Người xử lý: {request.reviewedBy}{request.respondedAt ? ` · ${new Date(request.respondedAt).toLocaleString("vi-VN")}` : ""}</p> : null}
                {request.decisionReason ? <p>Lý do xử lý: {request.decisionReason}</p> : null}
              </div>
              {mode === "captain" && request.status === "PENDING" ? (
                <div className="form-grid">
                  <label className="field">Lý do nếu từ chối
                    <textarea
                      value={decisionReasons[request.id] ?? ""}
                      onChange={(event) => setDecisionReasons((current) => ({ ...current, [request.id]: event.target.value }))}
                      maxLength={2000}
                      rows={2}
                    />
                  </label>
                  <div className="button-row">
                    <button className="primary-button" type="button" disabled={submitting} onClick={() => void handleJoinDecision(request, "APPROVED")}>Duyệt</button>
                    <button className="text-button" type="button" disabled={submitting || !decisionReasons[request.id]?.trim()} onClick={() => void handleJoinDecision(request, "REJECTED")}>Từ chối</button>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {leaveRequestsForDisplay.length ? (
        <div className="institution-list">
          <h3>{mode === "player" ? "Lịch sử yêu cầu rời đội" : "Yêu cầu rời đội"}</h3>
          {leaveRequestsForDisplay.map((request) => (
            <article className="institution-row" key={request.id}>
              <div>
                <span className="eyebrow">
                  {request.teamName} · {leaveStatusLabels[request.status]}
                  {request.overdue && request.status === "PENDING" ? " · QUÁ 3 NGÀY" : ""}
                </span>
                <h3>{request.playerName}</h3>
                <p>Gửi lúc: {new Date(request.requestedAt).toLocaleString("vi-VN")}</p>
                <p>{request.reason}</p>
                {request.reviewedBy ? <p>Người xử lý: {request.reviewedBy}{request.reviewedAt ? ` · ${new Date(request.reviewedAt).toLocaleString("vi-VN")}` : ""}</p> : null}
                {request.decisionReason ? <p>Lý do xử lý: {request.decisionReason}</p> : null}
              </div>
              {mode === "captain" && request.status === "PENDING" ? (
                <div className="form-grid">
                  <label className="field">Lý do nếu từ chối
                    <textarea
                      value={decisionReasons[request.id] ?? ""}
                      onChange={(event) => setDecisionReasons((current) => ({ ...current, [request.id]: event.target.value }))}
                      maxLength={2000}
                      rows={2}
                    />
                  </label>
                  <div className="button-row">
                    <button className="primary-button" type="button" disabled={submitting} onClick={() => void handleLeaveDecision(request, "APPROVED")}>Duyệt rời đội</button>
                    <button className="text-button" type="button" disabled={submitting || !decisionReasons[request.id]?.trim()} onClick={() => void handleLeaveDecision(request, "REJECTED")}>Từ chối</button>
                  </div>
                </div>
              ) : null}
              {mode === "player" && request.status === "PENDING" ? (
                <button className="text-button" type="button" disabled={submitting} onClick={() => void handleWithdraw(request.id, true)}>Rút yêu cầu</button>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {mode !== "player" ? (
        <div className="section-toolbar">
          <span className="muted-copy">{managerRows.length} yêu cầu · Trang {requestPage + 1} / {Math.max(pageCount, 1)}</span>
          <div className="form-actions">
            <button className="text-button" type="button" disabled={requestPage === 0} onClick={() => setRequestPage((current) => current - 1)}>Trước</button>
            <button className="text-button" type="button" disabled={requestPage + 1 >= pageCount} onClick={() => setRequestPage((current) => current + 1)}>Sau</button>
          </div>
        </div>
      ) : null}

      {!loading && mode !== "player" && managerRows.length === 0 && !invalidDateRange ? (
        <div className="empty-state"><p>Không có yêu cầu phù hợp với bộ lọc.</p></div>
      ) : null}
{mode === "player" && !loading && !error && !leaveRequestsForDisplay.length ? <section><h3>Lịch sử yêu cầu rời đội</h3><p className="actor-context-note">Chưa có yêu cầu rời đội trong lịch sử.</p></section> : null}</div>;

  return (
    <section className={`panel data-panel${mode==='player'?' pr-workspace':''}`}>
      {accountMode === "both" && viewMode === undefined ? (
        <nav className="workspace-tabs team-role-tabs" aria-label="Phạm vi đội bóng">
          <button className={mode === "player" ? "is-active" : ""} type="button" onClick={() => { changeCombinedView("player"); setSelectedTeamId(""); setError(null); }}>
            Đội tôi tham gia
          </button>
          <button className={mode === "captain" ? "is-active" : ""} type="button" onClick={() => { changeCombinedView("captain"); setSelectedTeamId(""); setError(null); }}>
            Đội tôi điều hành
          </button>
        </nav>
      ) : null}
      <div className="panel-heading">
        <div>
          <span className="eyebrow">{mode === "player" ? "HỒ SƠ CẦU THỦ" : "QUẢN LÝ THÀNH VIÊN"}</span>
          <h2>{mode === "player" ? "Yêu cầu gia nhập và rời đội" : "Yêu cầu thành viên"}</h2>
          {mode==='player'?<p>Theo dõi hồ sơ đã gửi, phản hồi và quyết định của đội trưởng tại một nơi.</p>:null}
          {accountMode === "both" ? <p className="form-help">{mode === "player" ? "Đội bạn đang là thành viên: xem đội hình và gửi yêu cầu rời đội. Quyền quản lý đội được tách riêng ở tab bên cạnh." : "Chỉ các đội bạn đang điều hành xuất hiện ở đây. Bạn có thể chỉnh sửa đội và xử lý yêu cầu gia nhập hoặc rời đội."}</p> : null}
        </div>
        <div className="button-row">{mode === "captain" && !embedded ? <button className="secondary-button" type="button" onClick={() => setManagerRequestsOpen(true)}>Yêu cầu đội bóng <span>{requests.filter((item) => item.status === "PENDING").length + leaveRequests.filter((item) => item.status === "PENDING").length}</span></button> : null}<button className="text-button" type="button" onClick={() => void load()}>Tải lại</button></div>
      </div>

      {mode === "player" && !currentTeam && !hasPendingJoin && (!loading || playerActionOpen === "join") ? (
        <>
        {!institutionId ? <div className="message-banner message-error">Tài khoản chưa có trường trong hồ sơ nên chưa thể gửi yêu cầu tham gia câu lạc bộ.</div> : null}
        {institutionId && !error && !teams.length ? <p className="form-help">Chưa có câu lạc bộ cùng trường còn chỗ nhận thành viên.</p> : null}
        {teams.length > 0 ? <button className="secondary-button" type="button" onClick={() => { setPlayerActionOpen("join"); void load(); }}>Tìm đội và gửi yêu cầu tham gia</button> : null}
        <Modal open={playerActionOpen === "join"} title="Yêu cầu tham gia đội" description="Chọn câu lạc bộ cùng trường đang còn chỗ để gửi hồ sơ cho đội trưởng." onClose={() => setPlayerActionOpen(null)} className="player-request-action-modal">
        <form className="form-grid player-request-form" onSubmit={(event) => void handleJoin(event)}>
          <label className="field">
            Đội bóng
            <select value={selectedTeamId} onChange={(event) => { setSelectedTeamId(event.target.value); setSelectedTeamDetail(null); setTeamPreviewOpen(false); setError(null); }} required disabled={loading || !teams.length}>
              <option value="">{loading ? "Đang tải câu lạc bộ…" : teams.length ? "Chọn câu lạc bộ còn chỗ" : "Không có câu lạc bộ còn chỗ"}</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </label>
          {teamDetailLoading ? <div className="field-wide loading-state">Đang tải giới thiệu câu lạc bộ…</div> : null}
          {selectedTeamDetail ? <div className="field-wide join-team-preview">
            <div className="join-team-preview-heading"><span className="join-team-crest">{selectedTeamDetail.team.logoUrl ? <img src={selectedTeamDetail.team.logoUrl} alt="" /> : selectedTeamDetail.team.name.slice(0, 2).toUpperCase()}</span><div><span className="eyebrow">ĐÃ CHỌN CÂU LẠC BỘ</span><h3>{selectedTeamDetail.team.name}</h3><span className="join-team-school">{selectedTeamDetail.team.institutionName ?? "Chưa liên kết trường"}</span></div></div>
            <button className="secondary-button" type="button" onClick={() => setTeamPreviewOpen(true)}>Xem hồ sơ câu lạc bộ</button>
          </div> : null}
          <div className="field-wide player-request-profile-card">
            <div className="player-request-profile-heading"><span className="player-request-profile-avatar">{applicantName.slice(0, 1).toUpperCase() || "C"}</span><div><span className="eyebrow">THÔNG TIN GỬI KÈM TỰ ĐỘNG</span><strong>{applicantName || "Chưa cập nhật họ tên"}</strong><span>MSSV: {applicantStudentId || "Chưa có trong hồ sơ"}</span></div><span className="profile-autofill-badge">Từ hồ sơ</span></div>
            {profileData?.birthDate || playerProfileEntries(profileData).length ? <dl className="player-request-profile-facts">{profileData?.birthDate ? <div><dt>Ngày sinh</dt><dd>{profileData.birthDate}</dd></div> : null}{playerProfileEntries(profileData).map(({ key, label, value }) => <div key={key}><dt>{label}</dt><dd>{key === "heightCm" ? `${value} cm` : key === "weightKg" ? `${value} kg` : value}</dd></div>)}</dl> : <p className="player-request-profile-empty">Hồ sơ chưa có thông tin cầu thủ bổ sung. Đội trưởng vẫn sẽ nhận họ tên, mã sinh viên và email tài khoản.</p>}
            <small>Họ tên, mã sinh viên, email và thông tin cầu thủ trong hồ sơ sẽ được gửi cho đội trưởng cùng yêu cầu.</small>
          </div>
          <label className="field field-wide">Lời nhắn
            <textarea value={joinMessage} onChange={(event) => setJoinMessage(event.target.value)} maxLength={2000} rows={3} />
          </label>
          <div className="field-wide form-actions">
            {error?<p className="pr-inline-error" role="alert">{error}</p>:null}
            <button className="secondary-button" type="button" disabled={submitting} onClick={()=>setPlayerActionOpen(null)}>Hủy</button>
            <button className="primary-button" disabled={submitting || loading || !teams.some(team => team.id === selectedTeamId) || !selectedTeamDetail || teamDetailLoading}>
              {submitting ? "Đang gửi…" : "Gửi yêu cầu gia nhập"}
            </button>
          </div>
        </form>
        </Modal>
        </>
      ) : null}

      {currentTeam ? (
        <div className="message-banner message-success actor-current-team">
          Đội hiện tại: <strong>{currentTeam.name}</strong>. Bạn vẫn thuộc đội trong thời gian chờ duyệt yêu cầu rời đội.
        </div>
      ) : null}

      {mode === "player" && !loading && currentTeam && !pendingLeave ? (
        <>
        <button className="secondary-button" type="button" onClick={() => {setError(null);setPlayerActionOpen("leave");}}>Gửi yêu cầu rời đội</button>
        <Modal open={playerActionOpen === "leave"} title="Yêu cầu rời đội" description={`Đội trưởng sẽ xét duyệt yêu cầu của bạn tại ${currentTeam.name}.`} onClose={() => {if(!submitting)setPlayerActionOpen(null);}} className="pr-detail-modal">
        <form className="form-grid" onSubmit={(event) => void handleLeave(event)}>
          <div className="field-wide pr-context"><div><strong>{currentTeam.name}</strong><p>Bạn vẫn là thành viên trong thời gian chờ. Yêu cầu này không phải yêu cầu rút khỏi một giải đấu.</p></div></div>
          <label className="field field-wide">Lý do xin rời đội
            <textarea value={leaveReason} onChange={(event) => setLeaveReason(event.target.value)} maxLength={2000} rows={4} required aria-invalid={Boolean(error)} placeholder="Nêu lý do để đội trưởng xem xét…"/>
            <small className="pr-form-note">{leaveReason.length}/2000 ký tự</small>
            {error?<span className="pr-inline-error" role="alert">{error}</span>:null}
          </label>
          <div className="field-wide form-actions">
            <button className="secondary-button" type="button" disabled={submitting} onClick={()=>setPlayerActionOpen(null)}>Hủy</button>
            <button className="primary-button" disabled={submitting || !leaveReason.trim()}>{submitting?'Đang gửi…':'Gửi yêu cầu rời đội'}</button>
          </div>
        </form>
        </Modal>
        </>
      ) : null}

      {mode === "player" && pendingLeave ? (
        <div className="message-banner">
          Yêu cầu rời đội đang chờ xử lý: {pendingLeave.reason}
          <button className="text-button" type="button" disabled={submitting} onClick={() => void handleWithdraw(pendingLeave.id, true)}>Rút yêu cầu</button>
        </div>
      ) : null}

      {mode==='player'&&!loading?playerContent:null}

      {mode === "player" && currentTeam ? (
        <details className="actor-members-preview">
          <summary>Thành viên CLB đang hoạt động · {members.length}</summary><div className="institution-list">
          {members.map((member) => (
            <article className="institution-row" key={member.id}>
              <div>
                <h3>{member.fullName ?? "Cầu thủ"}</h3>
                <p>{member.position ?? "Chưa cập nhật vị trí"}{member.jerseyNumber ? ` · Số áo ${member.jerseyNumber}` : ""}{member.isCaptain ? " · Đội trưởng trong CLB" : ""}</p>
              </div>
            </article>
          ))}
          {!members.length ? <p>Đội chưa có danh sách thành viên được trả về.</p> : null}
        </div></details>
      ) : null}

      {error ? <div className="message-banner message-error" role="alert">{error}</div> : null}
      {loading ? <div className="loading-state">Đang tải dữ liệu…</div> : null}

      {mode!=='player'?(embedded?managerContent:<Modal open={managerRequestsOpen} title="Yêu cầu thành viên đội bóng" description="Xem hồ sơ và xử lý theo quyền đội trưởng." onClose={() => setManagerRequestsOpen(false)} className="team-requests-management-modal">{managerContent}</Modal>):null}

      {selectedJoinRequest ? <Modal open title="Chi tiết yêu cầu gia nhập" description={teamById.get(selectedJoinRequest.teamId) ?? selectedJoinRequest.teamName ?? "Đội bóng"} onClose={() => {if(!submitting)setSelectedJoinRequest(null);}} className="join-request-modal pr-detail-modal">
        <div className="join-request-detail">
          <div className="join-request-detail-heading"><span className={`join-history-status join-history-status-${selectedJoinRequest.status.toLowerCase()}`}>{requestStatusLabels[selectedJoinRequest.status]}</span><span>Gửi lúc {new Date(selectedJoinRequest.createdAt).toLocaleString("vi-VN")}</span></div>
          <h3>{selectedJoinRequest.fullName ?? "Cầu thủ"}</h3>
          <dl className="request-player-profile-facts">
            {selectedJoinRequest.studentId ? <div><dt>Mã sinh viên</dt><dd>{selectedJoinRequest.studentId}</dd></div> : null}
            {selectedJoinRequest.birthDate ? <div><dt>Ngày sinh</dt><dd>{requestProfileValue('birthDate',selectedJoinRequest.birthDate)}</dd></div> : null}
            {selectedJoinRequest.contactEmail ? <div><dt>Email</dt><dd>{selectedJoinRequest.contactEmail}</dd></div> : null}
            {Object.entries(selectedJoinRequest.profileData ?? {}).filter(([, value]) => Boolean(value)).map(([key, value]) => <div key={key}><dt>{playerProfileLabels[key] ?? key}</dt><dd>{requestProfileValue(key,value)}</dd></div>)}
          </dl>
          {selectedJoinRequest.message ? <div className="join-request-message"><strong>Lời nhắn</strong><p>{selectedJoinRequest.message}</p></div> : null}
          <div className="pr-detail"><section><h3>Các mốc đã ghi nhận</h3><RequestTimeline events={[{label:'Đã gửi yêu cầu gia nhập',at:selectedJoinRequest.createdAt},...(selectedJoinRequest.status==='PENDING'?[{label:'Chờ đội trưởng xem xét',description:'Bạn chưa trở thành thành viên cho đến khi yêu cầu được chấp thuận.'}]:[{label:requestStatusLabels[selectedJoinRequest.status],at:selectedJoinRequest.respondedAt,description:selectedJoinRequest.decisionReason}])]}/></section></div>
          {error?<p className="pr-inline-error" role="alert">{error}</p>:null}
          <div className="button-row join-request-detail-actions"><button className="text-button" type="button" disabled={submitting} onClick={() => setSelectedJoinRequest(null)}>Đóng</button>{selectedJoinRequest.status === "PENDING" || selectedJoinRequest.status === "REJECTED" ? <button className="secondary-button" type="button" disabled={submitting} onClick={() => { setApplicantName(selectedJoinRequest.fullName ?? fullName); setApplicantStudentId(selectedJoinRequest.studentId ?? studentId); setJoinMessage(selectedJoinRequest.message ?? ""); setEditingJoinRequest(selectedJoinRequest); setSelectedJoinRequest(null); }}>Chỉnh sửa và gửi lại</button> : null}{selectedJoinRequest.status === "PENDING" ? <button className="text-button" type="button" disabled={submitting} onClick={() => void handleWithdraw(selectedJoinRequest.id)}>Thu hồi yêu cầu</button> : null}</div>
        </div>
      </Modal> : null}

      <Modal open={mode === "player" && Boolean(editingJoinRequest)} title="Cập nhật yêu cầu gia nhập" description="Kiểm tra thông tin trước khi gửi lại cho đội trưởng." onClose={() => setEditingJoinRequest(null)} className="join-request-modal">
        <form className="form-grid" onSubmit={(event) => void handleEditJoin(event)}>
          <label className="field field-wide">Câu lạc bộ<input value={teamById.get(editingJoinRequest?.teamId ?? "") ?? editingJoinRequest?.teamName ?? "Đội bóng"} readOnly /></label>
          <label className="field">Họ và tên<input value={applicantName} onChange={(event) => setApplicantName(event.target.value)} maxLength={255} required /></label>
          <label className="field">Mã sinh viên<input value={applicantStudentId} onChange={(event) => setApplicantStudentId(event.target.value)} maxLength={100} /></label>
          <label className="field field-wide">Lời nhắn<textarea value={joinMessage} onChange={(event) => setJoinMessage(event.target.value)} maxLength={2000} rows={4} /></label>
          {error?<p className="field-wide pr-inline-error" role="alert">{error}</p>:null}
          <div className="field-wide form-actions"><button className="secondary-button" type="button" onClick={() => setEditingJoinRequest(null)}>Hủy</button><button className="primary-button" disabled={submitting || !applicantName.trim()}>{submitting ? "Đang gửi…" : "Lưu và gửi lại"}</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedLeaveRequest)} title="Chi tiết yêu cầu rời đội" description={selectedLeaveRequest?.teamName} onClose={()=>{if(!submitting)setSelectedLeaveId('');}} className="pr-detail-modal">
        {selectedLeaveRequest?<div className="pr-detail"><RequestStatus status={selectedLeaveRequest.status}>{leaveStatusLabels[selectedLeaveRequest.status]}</RequestStatus><dl><div><dt>Đội bóng</dt><dd>{selectedLeaveRequest.teamName}</dd></div><div><dt>Cầu thủ</dt><dd>{selectedLeaveRequest.playerName}</dd></div><div><dt>Ngày gửi</dt><dd>{requestDate(selectedLeaveRequest.requestedAt)}</dd></div><div><dt>Nơi xử lý</dt><dd>Đội trưởng của đội</dd></div></dl><section><h3>Lý do xin rời đội</h3><p>{selectedLeaveRequest.reason}</p></section><section><h3>Các mốc đã ghi nhận</h3><RequestTimeline events={[{label:'Đã gửi yêu cầu',at:selectedLeaveRequest.requestedAt},...(selectedLeaveRequest.status==='PENDING'?[{label:'Chờ đội trưởng xử lý',description:selectedLeaveRequest.overdue?'Yêu cầu đã chờ quá 3 ngày. Bạn có thể liên hệ đội trưởng để được hỗ trợ.':'Bạn vẫn là thành viên cho đến khi được chấp thuận rời đội.'}]:[{label:leaveStatusLabels[selectedLeaveRequest.status],at:selectedLeaveRequest.reviewedAt,description:selectedLeaveRequest.decisionReason??'Không có ghi chú quyết định được lưu.'}])]}/></section>{error?<p className="pr-inline-error" role="alert">{error}</p>:null}<div className="form-actions"><button type="button" className="secondary-button" disabled={submitting} onClick={()=>setSelectedLeaveId('')}>Đóng</button>{selectedLeaveRequest.status==='PENDING'?<button type="button" className="text-button" disabled={submitting} onClick={()=>void handleWithdraw(selectedLeaveRequest.id,true)}>Thu hồi yêu cầu</button>:null}</div></div>:null}
      </Modal>
      <Modal open={teamPreviewOpen && Boolean(selectedTeamDetail)} title="Hồ sơ câu lạc bộ" description="Thông tin công khai trước khi bạn gửi yêu cầu gia nhập." onClose={() => setTeamPreviewOpen(false)} className="club-preview-modal">
        {selectedTeamDetail ? <div className="public-team-detail club-preview-detail">
          <div className="public-team-summary">
            <div className="public-team-crest">{selectedTeamDetail.team.logoUrl ? <img src={selectedTeamDetail.team.logoUrl} alt={`Logo ${selectedTeamDetail.team.name}`} /> : <span>{selectedTeamDetail.team.name.slice(0, 2).toUpperCase()}</span>}</div>
            <div className="public-team-overview">
              <div className="public-team-tags"><span className="public-team-tag">{selectedTeamDetail.team.institutionName ?? "Chưa liên kết trường"}</span>{selectedTeamDetail.team.unitName ? <span className="public-team-tag">{selectedTeamDetail.team.unitName}</span> : null}</div>
              <p className="public-team-description">{selectedTeamDetail.team.description || "Câu lạc bộ chưa cập nhật phần giới thiệu."}</p>
              <div className="public-team-facts"><div><span>ĐỘI TRƯỞNG</span><strong>{selectedTeamDetail.players.find((player) => player.teamRole === "CAPTAIN")?.fullName ?? "Chưa công khai"}</strong></div><div><span>ĐẠI DIỆN CLB</span><strong>{selectedTeamDetail.team.representativeName ?? "Chưa cập nhật"}</strong></div><div><span>THÀNH VIÊN</span><strong>{selectedTeamDetail.players.length} cầu thủ</strong></div></div>
            </div>
          </div>
          <section className="public-team-section public-team-members"><div className="public-team-section-title"><span className="public-section-icon">👥</span><div><span className="eyebrow">ĐỘI HÌNH</span><h3>Thành viên câu lạc bộ</h3></div><span className="public-member-count">{selectedTeamDetail.players.length}</span></div>{selectedTeamDetail.players.length ? <div className="public-player-grid">{selectedTeamDetail.players.map((player) => <article className="public-player-card club-preview-player" key={player.id}><span className="player-avatar" aria-hidden="true">{player.fullName?.slice(0, 1) ?? "C"}</span><span className="public-player-copy"><strong>{player.fullName ?? "Cầu thủ"}</strong><small>{player.teamRole === "CAPTAIN" ? "ĐỘI TRƯỞNG" : "THÀNH VIÊN"}</small><span>{player.jerseyNumber ? `Áo số ${player.jerseyNumber}` : "Chưa có số áo"} · {player.position ?? "Chưa cập nhật vị trí"}</span></span></article>)}</div> : <p className="public-section-empty">Danh sách thành viên chưa được công khai.</p>}</section>
          <div className="club-preview-actions"><button className="primary-button" type="button" onClick={() => setTeamPreviewOpen(false)}>Tiếp tục gửi yêu cầu</button></div>
        </div> : null}
      </Modal>
    </section>
  );
}
