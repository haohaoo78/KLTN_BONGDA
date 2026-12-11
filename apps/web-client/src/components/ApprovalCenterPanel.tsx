import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  getClubRequests,
  reviewClubRequest,
  type ClubRequest,
} from "../api/competition";
import {
  listRoleApplications,
  reviewRoleApplication,
  type RoleApplication,
} from "../api/users";
import { getInstitutions, type Institution } from "../api/institutions";
import { Modal } from "./Modal";
import { RequestStatus } from "./playerRequestPresentation";
import { RequestFacts, teamRequestDate, teamRequestFact } from "./teamRequestPresentation";
import { ToastNotice } from "./ToastNotice";

type RequestType = "PLAYER" | "TEAM_CAPTAIN" | "CLUB";
type RequestStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
type ReviewItem =
  | { kind: "role"; request: RoleApplication }
  | { kind: "club"; request: ClubRequest };

type Props = {
  onNavigateToTeams: () => void;
  canReviewClub?: boolean;
};

const typeLabels: Record<RequestType, string> = {
  PLAYER: "Đăng ký vai trò Cầu thủ",
  TEAM_CAPTAIN: "Đăng ký vai trò Đội trưởng",
  CLUB: "Thành lập đội bóng / CLB",
};

const statusLabels: Record<Exclude<RequestStatus, "ALL">, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
  WITHDRAWN: "Đã hủy",
};

const pageSize = 10;
const clubStatusLabel = (status: ClubRequest["status"]) => status === "WITHDRAWN" ? "Đã thu hồi" : statusLabels[status];
const profileLabels = {
  birthDate: "Ngày sinh", gender: "Giới tính", phone: "Điện thoại", studentId: "Mã số sinh viên",
  faculty: "Khoa / đơn vị", major: "Ngành học", academicYear: "Niên khóa", representativeType: "Đối tượng đại diện",
  representativeOther: "Mô tả đối tượng đại diện", staffId: "Mã giảng viên / nhân viên", teamPosition: "Chức vụ trong đội",
  playingPosition: "Vị trí thi đấu", dominantFoot: "Chân thuận", heightCm: "Chiều cao", weightKg: "Cân nặng",
  evidenceUrl: "Minh chứng", reason: "Lý do đăng ký", commitment: "Cam kết",
};

export function ApprovalCenterPanel({ onNavigateToTeams, canReviewClub = false }: Props) {
  const [requestType, setRequestType] = useState<RequestType>("PLAYER");
  const [status, setStatus] = useState<RequestStatus>("PENDING");
  const [requestTypeDraft, setRequestTypeDraft] = useState<RequestType>("PLAYER");
  const [statusDraft, setStatusDraft] = useState<RequestStatus>("PENDING");
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institutionIdDraft, setInstitutionIdDraft] = useState("");
  const [institutionId, setInstitutionId] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [fromDraft, setFromDraft] = useState("");
  const [toDraft, setToDraft] = useState("");
  const [search, setSearch] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError(null);
    try {
      if (requestType === "CLUB") {
        const result = await getClubRequests({
          status: status === "ALL" ? undefined : status,
          search: search || undefined,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
          limit: pageSize,
          offset: page * pageSize,
        });
        setItems(result.requests.map((request) => ({ kind: "club", request })));
        setTotal(result.pagination.total);
      } else {
        const result = await listRoleApplications({
          status: status === "ALL" ? undefined : status,
          requestedRole: requestType,
          search: search || undefined,
          institutionId: institutionId || undefined,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
          limit: pageSize,
          offset: page * pageSize,
        });
        setItems(result.applications.map((request) => ({ kind: "role", request })));
        setTotal(result.pagination.total);
      }
    } catch (loadError) {
      setLoadFailed(true);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [createdFrom, createdTo, institutionId, page, requestType, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    getInstitutions()
      .then(({ institutions: result }) => {
        if (active) setInstitutions(result);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Không tải được danh mục trường.");
      });
    return () => { active = false; };
  }, []);

  async function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fromDraft && toDraft && fromDraft > toDraft) {
      setError("Từ ngày không được sau Đến ngày.");
      return;
    }
    setPage(0);
    setSearch(searchDraft.trim());
    setCreatedFrom(fromDraft);
    setCreatedTo(toDraft);
    setRequestType(requestTypeDraft);
    setStatus(statusDraft);
    setInstitutionId(requestTypeDraft === "CLUB" ? "" : institutionIdDraft);
    if (requestTypeDraft === "CLUB") setInstitutionIdDraft("");
    setSelectedId(null);
  }

  function resetFilters() {
    setRequestTypeDraft("PLAYER");
    setStatusDraft("PENDING");
    setSearchDraft("");
    setFromDraft("");
    setToDraft("");
    setInstitutionIdDraft("");
    setRequestType("PLAYER");
    setStatus("PENDING");
    setSearch("");
    setCreatedFrom("");
    setCreatedTo("");
    setInstitutionId("");
    setPage(0);
    setSelectedId(null);
  }

  function clearDecision() {
    setDecision(null);
    setDecisionNote("");
    setDecisionError(null);
  }

  function closeRequest() {
    if (busy) return;
    clearDecision();
    setSelectedId(null);
  }

  async function decide(item: ReviewItem, decision: "APPROVED" | "REJECTED") {
    if (busy || item.request.status !== "PENDING" || (item.kind === "club" && !canReviewClub)) return;
    const note = decision === "REJECTED" ? decisionNote.trim() : "";
    if (decision === "REJECTED" && !note) {
      setDecisionError("Cần nhập lý do khi từ chối.");
      return;
    }
    setBusy(true);
    setDecisionError(null);
    setNotice(null);
    try {
      let notificationWarning: string | undefined;
      if (item.kind === "role") {
        const result = await reviewRoleApplication({
          applicationId: item.request.id,
          decision,
          decisionNote: note || undefined,
        });
        notificationWarning = result.notificationWarning;
      } else {
        await reviewClubRequest({
          requestId: item.request.id,
          decision,
          decisionNote: note || undefined,
        });
      }
      const resultMessage = decision === "APPROVED" ? "Đã duyệt yêu cầu." : "Đã từ chối yêu cầu.";
      setNotice([resultMessage, notificationWarning].filter(Boolean).join(" "));
      clearDecision();
      setSelectedId(null);
      if (items.length === 1 && page > 0 && status === "PENDING") setPage(page - 1);
      else await load();
    } catch (reviewError) {
      setDecisionError(reviewError instanceof Error ? reviewError.message : "Không xử lý được yêu cầu.");
    } finally {
      setBusy(false);
    }
  }

  const selected = items.find((item) => item.request.id === selectedId) ?? null;
  const canDecide = selected?.request.status === "PENDING" && (selected.kind === "role" || canReviewClub);
  const selectedSchool = institutions.find((institution) => institution.id === selected?.request.institutionId)?.name;
  const pageCount = Math.ceil(total / pageSize);

  return (
    <div className="institution-manager approval-management">
      <section className="panel data-panel">
        <div className="panel-heading panel-heading-wrap">
          <div><span className="eyebrow">THEO THẨM QUYỀN VÀ PHẠM VI TRƯỜNG</span><h2>Danh sách yêu cầu xét duyệt</h2></div>
          {!loading && !loadFailed && <span className="status-pill">{total} yêu cầu</span>}
        </div>
        <p>Yêu cầu vai trò và thành lập CLB là các quy trình riêng. Cấp vai trò Đội trưởng không tự phê duyệt CLB hoặc tạo đội bóng.</p>
        {requestType === "CLUB" && !canReviewClub ? <p className="form-help">Bạn chỉ tra cứu hồ sơ CLB; quyền xét duyệt thuộc Ban tổ chức theo phạm vi trường.</p> : null}
        <form className="form-grid" onSubmit={(event) => void applyFilters(event)}>
          <label className="field">Loại yêu cầu
            <select value={requestTypeDraft} onChange={(event) => setRequestTypeDraft(event.target.value as RequestType)}>
              <option value="PLAYER">{typeLabels.PLAYER}</option>
              <option value="TEAM_CAPTAIN">{typeLabels.TEAM_CAPTAIN}</option>
              <option value="CLUB">{typeLabels.CLUB}</option>
            </select>
          </label>
          <label className="field">Trạng thái
            <select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as RequestStatus)}>
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Đã từ chối</option>
              <option value="WITHDRAWN">{requestTypeDraft === "CLUB" ? "Đã thu hồi" : "Đã hủy"}</option>
              <option value="ALL">Tất cả</option>
            </select>
          </label>
          <label className="field">Tìm kiếm
            <input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} maxLength={100} placeholder="Họ tên, email, tên CLB…" />
          </label>
          <label className="field">Từ ngày
            <input type="date" value={fromDraft} onChange={(event) => setFromDraft(event.target.value)} />
          </label>
          <label className="field">Đến ngày
            <input type="date" value={toDraft} onChange={(event) => setToDraft(event.target.value)} />
          </label>
          {requestTypeDraft !== "CLUB" ? (
            <label className="field">Trường học
              <select value={institutionIdDraft} onChange={(event) => setInstitutionIdDraft(event.target.value)}>
                <option value="">Tất cả trường trong phạm vi</option>
                {institutions.map((institution) => (
                  <option value={institution.id} key={institution.id}>{institution.name}</option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="field form-actions">
            <button className="primary-button">Áp dụng bộ lọc</button>
            <button className="text-button" type="button" onClick={resetFilters}>Đặt lại</button>
          </div>
        </form>

        <div className="active-filter-list">
          <strong>Bộ lọc đang áp dụng:</strong>
          <span>{typeLabels[requestType]}</span>
          <span>{status === "ALL" ? "Mọi trạng thái" : requestType === "CLUB" ? clubStatusLabel(status) : statusLabels[status]}</span>
          {search ? <span>Từ khóa: {search}</span> : null}
          {institutionId ? (
            <span>Trường: {institutions.find((item) => item.id === institutionId)?.name ?? institutionId}</span>
          ) : null}
          {createdFrom || createdTo ? <span>Ngày gửi: {createdFrom || "đầu"} – {createdTo || "nay"}</span> : null}
        </div>

        {error ? <div className="message-banner message-error" role="alert">{error}</div> : null}
        <ToastNotice error={null} notice={notice} onDismiss={() => setNotice(null)} />
        {loading ? <div className="loading-state" role="status">Đang tải yêu cầu…</div> : loadFailed ? (
          <div className="empty-state" role="alert"><h3>Không tải được danh sách yêu cầu</h3><button type="button" className="text-button" onClick={() => void load()}>Thử lại</button></div>
        ) : items.length ? (
          <>
            <div className="team-request-table-scroll">
              <table className="data-table approval-request-table">
                <thead>
                  <tr>
                    <th scope="col">Người gửi</th>
                    <th scope="col">Loại yêu cầu</th>
                    <th scope="col">Trường / đơn vị</th>
                    <th scope="col">Ngày gửi</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const request = item.request;
                    const fullName = item.kind === "role" ? item.request.fullName : item.request.captainName;
                    const email = item.kind === "role" ? item.request.email : item.request.contactEmail;
                    const school = institutions.find((institution) => institution.id === request.institutionId)?.name;
                    return (
                      <tr key={`${item.kind}-${request.id}`}>
                        <td><strong>{fullName}</strong><small>{email}</small></td>
                        <td>{item.kind === "role" ? typeLabels[item.request.requestedRole] : typeLabels.CLUB}</td>
                        <td>{item.kind === "club" ? item.request.name : school ?? "Không có tên trường"}</td>
                        <td>{teamRequestDate(request.createdAt)}</td>
                        <td><RequestStatus status={request.status}>{item.kind === "club" ? clubStatusLabel(item.request.status) : statusLabels[request.status]}</RequestStatus></td>
                        <td><button className="table-action-button" type="button" aria-haspopup="dialog" onClick={() => setSelectedId(request.id)}>Xem chi tiết yêu cầu</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="section-toolbar">
              <span className="muted-copy">Trang {page + 1} / {Math.max(pageCount, 1)}</span>
              <div className="form-actions">
                <button className="text-button" type="button" disabled={page === 0 || loading} onClick={() => setPage((current) => current - 1)}>Trước</button>
                <button className="text-button" type="button" disabled={page + 1 >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Sau</button>
              </div>
            </div>
          </>
        ) : <div className="empty-state"><h3>{status === "PENDING" && !search && !institutionId && !createdFrom && !createdTo ? "Không có yêu cầu chờ duyệt" : "Không có yêu cầu phù hợp"}</h3></div>}

        <div className="panel-heading">
          <p>Yêu cầu gia nhập/rời đội do đại diện đội xử lý trong Quản lý đội bóng; BTC chỉ can thiệp yêu cầu rời đội theo phạm vi và điều kiện quá hạn.</p>
          <button className="text-button" type="button" onClick={onNavigateToTeams}>Mở Quản lý đội bóng ↗</button>
        </div>
      </section>
      <Modal open={Boolean(selected)} title="Chi tiết yêu cầu"
        description={selected ? selected.kind === "role" ? typeLabels[selected.request.requestedRole] : typeLabels.CLUB : undefined}
        className="team-request-modal" eyebrow="DUYỆT YÊU CẦU" onClose={closeRequest}>
        {selected ? (
          <div className="team-request-detail">
            <RequestStatus status={selected.request.status}>{selected.kind === "club" ? clubStatusLabel(selected.request.status) : statusLabels[selected.request.status]}</RequestStatus>
            <section>
              <h3>Thông tin người gửi</h3>
              <RequestFacts items={[
                ["Họ và tên", selected.kind === "role" ? selected.request.fullName : selected.request.captainName],
                ["Email", selected.kind === "role" ? selected.request.email : selected.request.contactEmail],
                ["Trường", selectedSchool ?? "Không có tên trường"],
                ["Ngày gửi", teamRequestDate(selected.request.createdAt)],
              ]} />
            </section>
            {selected.kind === "role" ? (
              <section>
                <h3>Thông tin đăng ký</h3>
                <RequestFacts items={Object.entries(profileLabels).map(([key, label]) => {
                  const value = selected.request.applicationData[key];
                  return [label, typeof value === "string" ? teamRequestFact(key, value)
                    : typeof value === "boolean" ? value ? "Có" : "Không"
                    : typeof value === "number" ? value : null];
                })} />
                {selected.request.message ? <p>{selected.request.message}</p> : null}
              </section>
            ) : (
              <>
                <section><h3>Thông tin CLB</h3><RequestFacts items={[
                  ["Tên CLB", selected.request.name], ["Tên viết tắt", selected.request.shortName],
                  ["Khoa / đơn vị", selected.request.unitName], ["Điện thoại liên hệ", selected.request.contactPhone],
                ]} />{selected.request.description ? <p>{selected.request.description}</p> : null}</section>
                <section><h3>Thành viên ban đầu ({selected.request.initialMembers.length})</h3>
                  {selected.request.initialMembers.length ? <div className="team-request-table-scroll"><table className="team-request-people">
                    <thead><tr><th scope="col">Họ và tên</th><th scope="col">MSSV</th><th scope="col">Vị trí</th></tr></thead>
                    <tbody>{selected.request.initialMembers.map((member, index) => <tr key={index}>
                      <td>{typeof member.fullName === "string" && member.fullName ? member.fullName : "—"}</td>
                      <td>{typeof member.studentId === "string" && member.studentId ? member.studentId : "—"}</td>
                      <td>{typeof member.position === "string" ? teamRequestFact("playingPosition", member.position) ?? member.position : "—"}</td>
                    </tr>)}</tbody>
                  </table></div> : <p>Không có thành viên được khai báo.</p>}
                </section>
              </>
            )}
            {selected.request.status !== "PENDING" ? <section>
              <h3>Lịch sử xét duyệt</h3>
              <RequestFacts items={[
                ["Trạng thái", selected.kind === "club" ? clubStatusLabel(selected.request.status) : statusLabels[selected.request.status]],
                ["Người xét duyệt", selected.request.reviewedBy],
                ["Thời điểm xử lý", selected.request.reviewedAt ? teamRequestDate(selected.request.reviewedAt) : null],
                ["Thời điểm thu hồi", selected.kind === "club" && selected.request.withdrawnAt ? teamRequestDate(selected.request.withdrawnAt) : null],
                ["Lý do / ghi chú", selected.request.decisionNote],
              ]} />
            </section> : null}
            {canDecide && decision ? (
              <section className="team-request-detail-actions">
                <h3>{decision === "REJECTED" ? "Từ chối yêu cầu" : "Xác nhận duyệt yêu cầu"}</h3>
                <form onSubmit={(event) => { event.preventDefault(); void decide(selected, decision); }}>
                  {decision === "REJECTED" ? (
                    <label className="field">Lý do từ chối
                      <textarea autoFocus value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)}
                        maxLength={2000} rows={3} required disabled={busy} placeholder="Nhập lý do để người gửi biết cần điều chỉnh gì" />
                    </label>
                  ) : <p>{selected.kind === "role"
                    ? `Tài khoản sẽ được cấp vai trò ${selected.request.requestedRole === "PLAYER" ? "Cầu thủ" : "Đội trưởng"}. Thao tác này không tự tạo đội hay duyệt CLB.`
                    : "Hồ sơ thành lập CLB sẽ được phê duyệt."}</p>}
                  {decisionError ? <p className="message-banner message-error" role="alert">{decisionError}</p> : null}
                  <div className="button-row">
                    <button className="secondary-button" type="button" disabled={busy} onClick={clearDecision}>Quay lại</button>
                    <button className={decision === "REJECTED" ? "danger-button" : "primary-button"} type="submit" disabled={busy}>
                      {busy ? "Đang xử lý…" : decision === "REJECTED" ? "Xác nhận từ chối" : "Xác nhận duyệt"}
                    </button>
                  </div>
                </form>
              </section>
            ) : <div className="button-row team-request-detail-actions">
              <button className="secondary-button" type="button" onClick={closeRequest}>Đóng</button>
              {canDecide ? <>
                <button className="secondary-button" type="button" onClick={() => setDecision("REJECTED")}>Từ chối</button>
                <button className="primary-button" type="button" onClick={() => setDecision("APPROVED")}>Duyệt</button>
              </> : null}
            </div>}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
