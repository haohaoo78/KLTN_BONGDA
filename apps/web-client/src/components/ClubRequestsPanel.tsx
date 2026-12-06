import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UserRole } from "@sfl/shared";
import { Modal } from "./Modal";
import { matchesRequestSearch, RequestStatus } from "./playerRequestPresentation";
import { RequestAvatar, RequestFacts, RequestReload, teamRequestDate, teamRequestFact } from "./teamRequestPresentation";
import {
  getClubRequests,
  getMyClubRequests,
  reviewClubRequest,
  submitClubRequest,
  type ClubRequest,
} from "../api/competition";

type Props = {
  roles: UserRole[];
  mode?: "applicant";
  institutionId: string | null;
  institutionName: string | null;
  institutions: Array<{ id: string; name: string }>;
  email: string;
  captainName?: string | null;
  onNotice: (message: string) => void;
};

const statusLabels = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
} as const;

export function ClubRequestsPanel({
  roles,
  mode,
  institutionId,
  institutionName,
  institutions,
  email,
  captainName,
  onNotice,
}: Props) {
  const reviewer = roles.includes("BTC") && mode !== "applicant";
  const applicant = roles.includes("TEAM_CAPTAIN");
  const canApply = applicant && Boolean(institutionId && captainName?.trim());
  const [formOpen, setFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const writing = useRef(false);
  const [applicantStatus, setApplicantStatus] = useState("ALL");
  const [requests, setRequests] = useState<ClubRequest[]>([]);
  const [status, setStatus] = useState<ClubRequest["status"]>("PENDING");
  const [search, setSearch] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [unitName, setUnitName] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [contactEmail, setContactEmail] = useState(email);
  const [contactPhone, setContactPhone] = useState("");
  const [initialMembersText, setInitialMembersText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!reviewer && !applicant) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = reviewer
        ? await getClubRequests(status)
        : await getMyClubRequests();
      setRequests(result.requests);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không tải được yêu cầu CLB.");
    } finally {
      setLoading(false);
    }
  }, [applicant, reviewer, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setContactEmail(email);
  }, [email]);

  const visibleRequests = useMemo(() => {
    const scoped = requests.filter(request => reviewer || applicantStatus === "ALL" || request.status === applicantStatus);
    return scoped.filter(request => matchesRequestSearch(search, request.name, request.shortName, request.captainName,
      request.contactEmail, institutions.find(school => school.id === request.institutionId)?.name));
  }, [requests, search, applicantStatus, reviewer, institutions]);

  const schoolName = (request: ClubRequest) => institutions.find(school => school.id === request.institutionId)?.name
    ?? (institutionId === request.institutionId ? institutionName : null) ?? "Chưa có tên trường";
  const selected = requests.find(request => request.id === selectedId);

  if (!reviewer && !applicant) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canApply || writing.current) return;
    writing.current = true;
    const initialMembers = initialMembersText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [fullName = "", studentId = "", position = ""] = line.split(",").map((part) => part.trim());
        return { fullName, studentId, position };
      });
    setSubmitting(true);
    setError(null);
    try {
      await submitClubRequest({
        name: name.trim(),
        shortName: shortName.trim() || undefined,
        unitName: unitName.trim() || undefined,
        description: description.trim() || undefined,
        logoUrl: logoUrl.trim() || undefined,
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        initialMembers,
      });
      setName("");
      setShortName("");
      setUnitName("");
      setDescription("");
      setLogoUrl("");
      setContactPhone("");
      setInitialMembersText("");
      setFormOpen(false);
      onNotice("Đã gửi yêu cầu tạo CLB đến BTC trường để xét duyệt.");
      await load();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không gửi được yêu cầu tạo CLB.");
    } finally {
      writing.current = false;
      setSubmitting(false);
    }
  }

  async function handleReview(request: ClubRequest, decision: "APPROVED" | "REJECTED") {
    const decisionNote = decisionNotes[request.id]?.trim() ?? "";
    if (decision === "REJECTED" && !decisionNote) {
      setError("Cần ghi lý do khi từ chối yêu cầu.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await reviewClubRequest({
        requestId: request.id,
        decision,
        decisionNote: decisionNote || undefined,
      });
      onNotice(decision === "APPROVED" ? "Đã duyệt yêu cầu và tạo CLB." : "Đã từ chối yêu cầu tạo CLB.");
      await load();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Không xử lý được yêu cầu.");
    } finally {
      setSubmitting(false);
    }
  }

  const applicationForm = <Modal open={formOpen && canApply} title="Đề nghị thành lập CLB" eyebrow="HỒ SƠ THÀNH LẬP"
    className="team-request-modal" onClose={() => { if (!submitting) { setFormOpen(false); setError(null); } }}>
        <form className="team-request-detail" onSubmit={(event) => void handleSubmit(event)}>
          <p>Trường trực thuộc: <strong>{institutionName ?? "Trường đã được xác minh"}</strong></p>
          <div className="form-grid">
            <label className="field">Tên CLB
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={255} required />
            </label>
            <label className="field">Tên viết tắt
              <input value={shortName} onChange={(event) => setShortName(event.target.value)} maxLength={100} />
            </label>
            <label className="field">Khoa / viện
              <input value={unitName} onChange={(event) => setUnitName(event.target.value)} maxLength={255} />
            </label>
            <label className="field">Logo (URL, không bắt buộc)
              <input type="url" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} maxLength={500} />
            </label>
            <label className="field">Email liên hệ
              <input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} maxLength={255} required />
            </label>
            <label className="field">Số điện thoại liên hệ
              <input type="tel" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} maxLength={30} required />
            </label>
            <label className="field field-wide">Giới thiệu CLB
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={4} />
            </label>
            <label className="field field-wide">Thành viên ban đầu (mỗi dòng: Họ tên, MSSV, vị trí)
              <textarea value={initialMembersText} onChange={(event) => setInitialMembersText(event.target.value)} maxLength={5000} rows={4} placeholder="Nguyễn Văn A, 123456, MID" />
              <small>Danh sách chỉ được lưu để BTC xét duyệt; thành viên chưa được tự động thêm vào đội.</small>
            </label>
          </div>
          {error ? <p className="message-banner message-error" role="alert">{error}</p> : null}
          <div className="button-row team-request-detail-actions">
            <button className="secondary-button" type="button" disabled={submitting} onClick={() => { setFormOpen(false); setError(null); }}>Đóng</button>
            <button className="primary-button" type="submit" disabled={submitting || !canApply}>{submitting ? "Đang gửi…" : "Gửi BTC xét duyệt"}</button>
          </div>
        </form>
      </Modal>;

  if (!reviewer) return <section className="panel data-panel team-request-workspace">
    <header className="panel-heading"><h2>Hồ sơ thành lập CLB</h2>
      {canApply ? <button type="button" className="primary-button" onClick={() => { setError(null); setFormOpen(true); }}>Đề nghị thành lập CLB</button> : null}
    </header>
    {!canApply ? <p className="muted-copy">Cần có họ tên và được xác minh trường trước khi gửi đề nghị thành lập CLB.</p> : null}
    <div className="team-request-filters team-request-club-filters">
      <label className="field">Tìm kiếm<input type="search" maxLength={150} value={search} onChange={event => setSearch(event.target.value)} placeholder="Tên CLB, trường hoặc đội trưởng" /></label>
      <label className="field">Trạng thái hồ sơ<select value={applicantStatus} onChange={event => setApplicantStatus(event.target.value)}>
        <option value="ALL">Tất cả trạng thái</option>
        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <RequestReload busy={loading || submitting} onClick={() => void load()} />
    </div>
    {error && !formOpen ? <p className="message-banner message-error" role="alert">{error}</p> : null}
    {loading ? <p className="loading-state" role="status">Đang tải hồ sơ…</p> : visibleRequests.length ? <ul className="team-request-list">
      {visibleRequests.map(request => <li key={request.id} className="team-request-row">
        <div className="team-request-identity"><RequestAvatar url={request.logoUrl} icon="teams" />
          <div><h3>{request.name}</h3><small>{schoolName(request)}</small></div>
        </div>
        <div className="team-request-row-meta"><time dateTime={request.createdAt}>{teamRequestDate(request.createdAt)}</time></div>
        <RequestStatus status={request.status}>{statusLabels[request.status]}</RequestStatus>
        <button type="button" className="secondary-button" onClick={() => setSelectedId(request.id)}>Xem chi tiết</button>
      </li>)}
    </ul> : !error ? <div className="pr-empty"><h3>{requests.length ? "Không có hồ sơ phù hợp" : "Chưa có hồ sơ thành lập CLB"}</h3></div> : null}
    {applicationForm}
    <Modal open={Boolean(selected)} title={selected?.name ?? "Chi tiết hồ sơ"} description={selected ? schoolName(selected) : undefined}
      eyebrow="HỒ SƠ THÀNH LẬP CLB" className="team-request-modal" onClose={() => setSelectedId(null)}>
      {selected ? <div className="team-request-detail">
        <RequestStatus status={selected.status}>{statusLabels[selected.status]}</RequestStatus>
        <section><h3>Thông tin CLB</h3><RequestFacts items={[
          ["Tên CLB", selected.name], ["Tên viết tắt", selected.shortName], ["Trường", schoolName(selected)], ["Khoa / đơn vị", selected.unitName],
        ]} />{selected.description ? <p>{selected.description}</p> : null}</section>
        <section><h3>Đội trưởng & liên hệ</h3><RequestFacts items={[
          ["Đội trưởng", selected.captainName], ["Email", selected.contactEmail], ["Điện thoại", selected.contactPhone],
        ]} /></section>
        <section><h3>Thành viên ban đầu ({selected.initialMembers.length})</h3>
          {selected.initialMembers.length ? <div className="team-request-table-scroll"><table className="team-request-people">
            <thead><tr><th scope="col">Họ và tên</th><th scope="col">MSSV</th><th scope="col">Vị trí</th></tr></thead>
            <tbody>{selected.initialMembers.map((member, index) => <tr key={index}>
              <td>{typeof member.fullName === "string" ? member.fullName : "—"}</td>
              <td>{typeof member.studentId === "string" && member.studentId ? member.studentId : "—"}</td>
              <td>{typeof member.position === "string" ? teamRequestFact("playingPosition", member.position) ?? "—" : "—"}</td>
            </tr>)}</tbody>
          </table></div> : <p>Không có thành viên được khai báo.</p>}
        </section>
        <section><h3>Xét duyệt & phản hồi</h3><RequestFacts items={[
          ["Ngày gửi", teamRequestDate(selected.createdAt)], ["Trạng thái", statusLabels[selected.status]],
          ["Ngày xử lý", selected.reviewedAt ? teamRequestDate(selected.reviewedAt) : null],
          ["Phản hồi của BTC", selected.decisionNote ?? (selected.status === "PENDING" ? "Chưa có phản hồi" : "Không có ghi chú kèm theo")],
        ]} /></section>
      </div> : null}
    </Modal>
  </section>;

  return (
    <div className="institution-manager">
      {canApply ? <><button className="primary-button" type="button" onClick={() => setFormOpen(true)}>Đề nghị thành lập CLB</button>{applicationForm}</> : null}
      {error ? <div className="message-banner message-error" role="alert">{error}</div> : null}
      <section className="panel data-panel">{!reviewer ? <label className="field actor-team-filter">Trạng thái hồ sơ CLB<select value={applicantStatus} onChange={event=>setApplicantStatus(event.target.value)}><option value="ALL">Tất cả / lịch sử</option><option value="PENDING">Chờ xử lý</option><option value="APPROVED">Đã duyệt</option><option value="REJECTED">Đã từ chối</option></select></label> : null}
        <div className="panel-heading panel-heading-wrap">
          <div>
            <span className="eyebrow">{reviewer ? "XÉT DUYỆT THEO TRƯỜNG" : "THEO DÕI HỒ SƠ"}</span>
            <h2>{reviewer ? "Yêu cầu tạo CLB" : "Yêu cầu CLB của tôi"}</h2>
            {reviewer && !roles.includes("ADMIN") ? <p>Phạm vi: {institutionName ?? institutionId ?? "Chưa được phân công"}</p> : null}
          </div>
          <div className="section-toolbar">
            <label className="field">Tìm kiếm
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tên CLB hoặc đội trưởng" />
            </label>
            {reviewer ? (
              <label className="field">Trạng thái
                <select value={status} onChange={(event) => setStatus(event.target.value as ClubRequest["status"])}>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="APPROVED">Đã duyệt</option>
                  <option value="REJECTED">Đã từ chối</option>
                </select>
              </label>
            ) : null}
            <button className="text-button" type="button" onClick={() => void load()}>Tải lại · {requests.length}</button>
          </div>
        </div>
        {loading ? <div className="loading-state">Đang tải dữ liệu…</div> : visibleRequests.length ? (
          <div className="institution-list">
            {visibleRequests.map((request) => {
              const waitingHours = Math.max(0, Math.floor((Date.now() - new Date(request.createdAt).getTime()) / 3_600_000));
              return (
                <article className="institution-row" key={request.id}>
                  <div>
                    <span className="eyebrow">{statusLabels[request.status]} · {new Date(request.createdAt).toLocaleString("vi-VN")}</span>
                    <h3>{request.name}{request.shortName ? ` (${request.shortName})` : ""}</h3>
                    <p>Đội trưởng: {request.captainName} · {request.contactEmail} · {request.contactPhone}</p>
                    <p>Trường: {institutions.find((school) => school.id === request.institutionId)?.name ?? (institutionId === request.institutionId ? institutionName : null) ?? request.institutionId}{request.unitName ? ` · ${request.unitName}` : ""}</p>
                    {request.status === "PENDING" ? <p>{waitingHours >= 24 ? "Cảnh báo: " : ""}Đã chờ {waitingHours} giờ</p> : null}
                    {request.description ? <p>{request.description}</p> : null}
                    {request.decisionNote ? <p>Phản hồi: {request.decisionNote}</p> : null}
                    {request.approvedTeamId ? <p>Mã CLB đã tạo: {request.approvedTeamId}</p> : null}
                    <details>
                      <summary>Hồ sơ và thành viên ban đầu ({request.initialMembers.length})</summary>
                      <pre>{JSON.stringify(request.initialMembers, null, 2)}</pre>
                    </details>
                  </div>
                  {reviewer && request.status === "PENDING" ? (
                    <div className="role-application-actions">
                      <label className="field">Ghi chú / lý do
                        <input value={decisionNotes[request.id] ?? ""} onChange={(event) => setDecisionNotes((current) => ({ ...current, [request.id]: event.target.value }))} maxLength={2000} placeholder="Bắt buộc nếu từ chối" />
                      </label>
                      <div className="button-row">
                        <button className="primary-button" type="button" disabled={submitting} onClick={() => void handleReview(request, "APPROVED")}>Duyệt</button>
                        <button className="text-button" type="button" disabled={submitting} onClick={() => void handleReview(request, "REJECTED")}>Từ chối</button>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : <div className="empty-state"><h3>Không có yêu cầu</h3><p>Chưa có hồ sơ phù hợp với bộ lọc hiện tại.</p></div>}
      </section>
    </div>
  );
}
