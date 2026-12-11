import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createInstitution,
  getInstitutionHistory,
  getInstitutionDisplayStatus,
  getManagedInstitutions,
  institutionStatusLabels,
  setInstitutionStatus,
  updateInstitution,
  type Institution,
  type InstitutionHistoryItem,
  type InstitutionInput,
  type InstitutionType,
} from "../api/institutions";
import { listUsers, resendStaffActivation } from "../api/users";
import type { UserProfilePublic } from "@sfl/shared";
import { Modal } from "./Modal";
import { StaffAccountCreateForm } from "./StaffAccountCreateForm";
import { ToastNotice } from "./ToastNotice";
import { ActorTabs } from "./ActorWorkspaceParts";

type Props = {
  canManage: boolean;
  onActivationEmailResult: (message: string, sent: boolean, accountCreated?: boolean) => void;
};

type InstitutionForm = {
  name: string;
  code: string;
  institutionType: InstitutionType;
  address: string;
  officialWebsite: string;
  contactEmail: string;
  contactPhone: string;
};

const typeLabels: Record<InstitutionType, string> = {
  UNIVERSITY: "Đại học",
  COLLEGE: "Cao đẳng",
  OTHER: "Khác",
};

const emptyForm: InstitutionForm = {
  name: "",
  code: "",
  institutionType: "UNIVERSITY",
  address: "",
  officialWebsite: "",
  contactEmail: "",
  contactPhone: "",
};

function toInput(form: InstitutionForm): InstitutionInput {
  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase() || null,
    institutionType: form.institutionType,
    address: form.address.trim() || null,
    officialWebsite: form.officialWebsite.trim() || null,
    contactEmail: form.contactEmail.trim() || null,
    contactPhone: form.contactPhone.trim() || null,
    city: "TP. Hồ Chí Minh",
  };
}

function fromInstitution(institution: Institution): InstitutionForm {
  return {
    name: institution.name,
    code: institution.code ?? "",
    institutionType: institution.institutionType,
    address: institution.address ?? "",
    officialWebsite: institution.officialWebsite ?? "",
    contactEmail: institution.contactEmail ?? "",
    contactPhone: institution.contactPhone ?? "",
  };
}

export function InstitutionManager({ canManage, onActivationEmailResult }: Props) {
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [institutionFormError, setInstitutionFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<InstitutionType | "">("");
  const [statusFilter, setStatusFilter] = useState<keyof typeof institutionStatusLabels | "">("");
  const [form, setForm] = useState<InstitutionForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [institutionDialogOpen, setInstitutionDialogOpen] = useState(false);
  const [btcDialogOpen, setBtcDialogOpen] = useState(false);
  const [detailsErrors, setDetailsErrors] = useState<{ staff?: string; history?: string }>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<"staff" | "history">("staff");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const detailsRequest = useRef(0);
  const [history, setHistory] = useState<InstitutionHistoryItem[]>([]);
  const [assignedStaff, setAssignedStaff] = useState<UserProfilePublic[]>([]);
  const visibleInstitutions = institutions.filter((institution) => !statusFilter || getInstitutionDisplayStatus(institution) === statusFilter);

  const selectedInstitution = useMemo(
    () => institutions.find((institution) => institution.id === selectedId) ?? null,
    [institutions, selectedId],
  );

  const loadInstitutions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { institutions: result } = await getManagedInstitutions({
        search: search.trim() || undefined,
        institutionType: typeFilter || undefined,
        includeBtcAccounts: true,
      });
      setInstitutions(result);
      if (selectedId && !result.some((institution) => institution.id === selectedId)) {
        setSelectedId(null);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không tải được danh mục trường.");
    } finally {
      setLoading(false);
    }
  }, [search, selectedId, typeFilter]);

  useEffect(() => {
    void loadInstitutions();
  }, [loadInstitutions]);

  const loadSchoolDetails = useCallback(async (institutionId: string) => {
    const request = ++detailsRequest.current;
    setDetailsErrors({});
    setDetailsLoading(true);
    setAssignedStaff([]);
    setHistory([]);
    const [staffResult, historyResult] = await Promise.allSettled([
      listUsers({ role: "BTC", institutionId, limit: 100 }),
      getInstitutionHistory(institutionId),
    ]);
    if (request !== detailsRequest.current) return;
    if (staffResult.status === "fulfilled") setAssignedStaff(staffResult.value.users.filter((user) => user.roles.includes("BTC")));
    if (historyResult.status === "fulfilled") setHistory(historyResult.value.history);
    setDetailsErrors({
      staff: staffResult.status === "rejected" ? "Không tải được danh sách BTC đã phân công." : undefined,
      history: historyResult.status === "rejected" ? "Không tải được lịch sử điều chỉnh." : undefined,
    });
    setDetailsLoading(false);
  }, []);

  useEffect(() => {
    if (selectedId) {
      setDetailTab("staff");
      void loadSchoolDetails(selectedId);
    }
    return () => { ++detailsRequest.current; };
  }, [loadSchoolDetails, selectedId]);

  if (!canManage) {
    return <div className="message-banner message-error" role="alert">Chỉ ADMIN được quản lý danh mục trường.</div>;
  }

  async function handleSaveInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setInstitutionFormError(null);
    setNotice(null);
    try {
      if (editingId) {
        await updateInstitution(editingId, toInput(form));
        setNotice("Đã cập nhật thông tin trường.");
        setEditingId(null);
      } else {
        const { institution } = await createInstitution(toInput(form));
        setSelectedId(institution.id);
        setNotice("Đã tạo trường ở trạng thái Bản nháp. Hãy phân công BTC rồi kích hoạt.");
      }
      setForm(emptyForm);
      setInstitutionDialogOpen(false);
      await loadInstitutions();
      if (editingId) await loadSchoolDetails(editingId);
    } catch (saveError) {
      setInstitutionFormError(saveError instanceof Error ? saveError.message : "Không thể lưu thông tin trường.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(institution: Institution, status: Institution["status"]) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await setInstitutionStatus(institution.id, status);
      setNotice(status === "ACTIVE"
        ? "Đã kích hoạt trường. Trường đủ điều kiện xuất hiện trong biểu mẫu đăng ký."
        : status === "SUSPENDED"
          ? "Đã tạm khóa trường; dữ liệu, đội bóng và hồ sơ cũ được giữ nguyên."
          : "Đã chuyển trường về Bản nháp.");
      await loadInstitutions();
      await loadSchoolDetails(institution.id);
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Không đổi được trạng thái trường.");
    } finally {
      setBusy(false);
    }
  }

  function handleCreated({ message, activationEmailSent }: { message: string; activationEmailSent: boolean }) {
    setBtcDialogOpen(false);
    onActivationEmailResult(message, activationEmailSent, true);
    void loadInstitutions();
    if (selectedId) void loadSchoolDetails(selectedId);
  }

  async function handleResendActivation(staff: UserProfilePublic) {
    setBusy(true);
    try {
      const result = await resendStaffActivation(staff.userId);
      onActivationEmailResult(result.message, true);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Vui lòng thử lại.";
      onActivationEmailResult(`Không gửi lại được email kích hoạt. ${message}`, false);
    } finally {
      setBusy(false);
    }
  }

  function startEditing(institution: Institution) {
    setInstitutionFormError(null);
    setEditingId(institution.id);
    setForm(fromInstitution(institution));
    setInstitutionDialogOpen(true);
  }

  return (
    <div className="institution-manager">
      <section className="panel data-panel institution-overview-panel">
        <div className="panel-heading panel-heading-wrap">
          <div><span className="eyebrow">KHÔNG GIAN QUẢN TRỊ</span><h2>Quản lý trường học</h2><p>Quản lý danh mục, trạng thái hoạt động và tài khoản Ban tổ chức theo từng trường.</p></div>
          <button className="primary-button" type="button" onClick={() => {
            setInstitutionFormError(null);
            setEditingId(null);
            setForm(emptyForm);
            setInstitutionDialogOpen(true);
          }}><span>＋</span> Thêm trường</button>
        </div>
      </section>

      <ToastNotice error={error} notice={notice} onDismiss={() => { setError(null); setNotice(null); }} />

      <section className="panel data-panel">
        <div className="panel-heading panel-heading-wrap institution-list-heading">
          <div><span className="eyebrow">DANH MỤC HỆ THỐNG</span><h2>Danh sách trường</h2><p>Thông tin liên hệ, trạng thái và thao tác quản lý từng trường.</p></div>
          <div className="button-row">
            <span className="institution-result-count">{visibleInstitutions.length} <small>trường</small></span>
            <button className="secondary-button institution-refresh-button" type="button" onClick={() => void loadInstitutions()} disabled={loading}><span aria-hidden="true">↻</span> {loading ? "Đang tải…" : "Tải lại"}</button>
          </div>
        </div>
        <div className="section-toolbar">
          <label className="field">Tìm trường
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tên, mã trường…" maxLength={100} />
          </label>
          <label className="field">Loại trường
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as InstitutionType | "")}>
              <option value="">Tất cả</option>
              <option value="UNIVERSITY">Đại học</option>
              <option value="COLLEGE">Cao đẳng</option>
              <option value="OTHER">Khác</option>
            </select>
          </label>
          <label className="field">Trạng thái
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
              <option value="">Tất cả</option>
              {Object.entries(institutionStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        {loading ? <div className="loading-state">Đang tải dữ liệu…</div> : visibleInstitutions.length ? (
          <div className="institution-table-wrap">
            <table className="institution-table">
              <thead><tr><th scope="col">Trường học</th><th scope="col">Thông tin liên hệ</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
              <tbody>{visibleInstitutions.map((institution) => (
                <tr key={institution.id} className={selectedId === institution.id ? "is-selected" : ""}>
                  <td data-label="Trường học">
                    <div className="institution-name-cell">
                      <span className="institution-avatar" aria-hidden="true">{institution.name.slice(0, 1).toLocaleUpperCase("vi-VN")}</span>
                      <div><strong>{institution.name}</strong><span>{typeLabels[institution.institutionType]} <i>·</i> Mã: {institution.code || "Chưa cập nhật"}</span><small>{institution.address || "Chưa cập nhật địa chỉ"}</small></div>
                    </div>
                  </td>
                  <td data-label="Thông tin liên hệ"><div className="institution-contact-cell"><span><b aria-hidden="true">✉</b>{institution.contactEmail || "Chưa có email"}</span><span><b aria-hidden="true">☎</b>{institution.contactPhone || "Chưa có số điện thoại"}</span></div></td>
                  <td data-label="Trạng thái"><span className={`institution-status status-${institution.status.toLowerCase()}`}><i />{institutionStatusLabels[getInstitutionDisplayStatus(institution)]}</span></td>
                  <td data-label="Thao tác">
                    <div className="institution-table-actions">
                      <button className="table-action-button" type="button" onClick={() => startEditing(institution)}><span aria-hidden="true">✎</span> Chỉnh sửa</button>
                      <button className={`table-action-button ${selectedId === institution.id ? "is-active" : ""}`} type="button" onClick={() => setSelectedId(selectedId === institution.id ? null : institution.id)}><span aria-hidden="true">▤</span>{selectedId === institution.id ? "Ẩn BTC" : "BTC / lịch sử"}</button>
                      {institution.status !== "ACTIVE" ? (
                        <button className="table-action-button action-activate" type="button" disabled={busy} onClick={() => void handleStatusChange(institution, "ACTIVE")}><span aria-hidden="true">✓</span> Kích hoạt</button>
                      ) : (
                        <button className="table-action-button action-suspend" type="button" disabled={busy} onClick={() => void handleStatusChange(institution, "SUSPENDED")}><span aria-hidden="true">Ⅱ</span> Tạm khóa</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="empty-state"><h3>Chưa có trường phù hợp</h3></div>}
      </section>

      {selectedInstitution && !btcDialogOpen ? (
        <Modal
          open={Boolean(selectedInstitution)}
          title={`Ban tổ chức và lịch sử`}
          description={`Thông tin quản lý nội bộ của ${selectedInstitution.name}.`}
          onClose={() => setSelectedId(null)}
          className="institution-detail-modal actor-detail-modal actor-workspace"
        >
        <section className="institution-detail-content">
          <div className="panel-heading">
            <div><span className="eyebrow">PHÂN CÔNG VÀ KIỂM SOÁT</span><h2>{selectedInstitution.name}</h2><p>Ban tổ chức và lịch sử thay đổi của trường.</p></div>
            <div className="button-row">
              <span className="status-pill">{institutionStatusLabels[getInstitutionDisplayStatus(selectedInstitution)]}</span>
              {selectedInstitution.institutionType !== "OTHER" && selectedInstitution.status !== "SUSPENDED" ? (
                <button className="primary-button" type="button" onClick={() => setBtcDialogOpen(true)}><span>＋</span> Tạo tài khoản BTC</button>
              ) : null}
            </div>
          </div>
          <ActorTabs label="Thông tin quản lý trường" value={detailTab} onChange={setDetailTab} items={[["staff","Ban tổ chức"],["history","Lịch sử điều chỉnh"]]} />
          {detailsLoading ? <p role="status">Đang tải Ban tổ chức và lịch sử…</p> : null}
          {detailsErrors[detailTab] ? <div className="message-banner message-error" role="alert">{detailsErrors[detailTab]}<button type="button" className="text-button" onClick={() => void loadSchoolDetails(selectedInstitution.id)}>Thử lại</button></div> : null}
          <div hidden={detailTab !== "staff"}>
          <p>Để kích hoạt trường, cần ít nhất một BTC đã xác minh email và đang hoạt động.</p>
          <div className="institution-list">
            {assignedStaff.map((staff) => (
              <article className="institution-row" key={staff.userId}>
                <div><h3>{staff.fullName}</h3><p>{staff.email}</p></div>
                <div className="institution-contact">
                  <span>{staff.emailVerified ? "Email đã xác minh" : "Chờ xác minh email"}</span>
                  <span>{staff.accountStatus === "DISABLED" ? "Đã vô hiệu hóa" : staff.accountStatus === "LOCKED" ? "Đang khóa" : staff.emailVerified && staff.isActive ? "Tài khoản đang hoạt động" : "Chưa kích hoạt"}</span>
                  {!staff.emailVerified && staff.accountStatus !== "DISABLED" ? (
                    <button className="text-button" type="button" disabled={busy} onClick={() => void handleResendActivation(staff)}>{busy ? "Đang xử lý…" : "Gửi lại email kích hoạt"}</button>
                  ) : null}
                </div>
              </article>
            ))}
            {!detailsLoading && !detailsErrors.staff && !assignedStaff.length ? <div className="empty-state"><p>Chưa có BTC được phân công.</p></div> : null}
          </div>
          </div><div hidden={detailTab !== "history" || detailsLoading || Boolean(detailsErrors.history)}>
          <div className="panel-heading"><div><span className="eyebrow">NHẬT KÝ</span><h3>Lịch sử thay đổi trường</h3></div></div>
          {history.length ? (
            <div className="institution-list">
              {history.map((item) => (
                <article className="institution-row" key={item.id}>
                  <div>
                    <span className="eyebrow">{new Date(item.changedAt).toLocaleString("vi-VN")} · {item.action} · ADMIN {item.actorId}</span>
                    <p>{JSON.stringify(item.after)}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : <div className="empty-state"><p>Chưa có thay đổi nào được ghi nhận.</p></div>}
          </div>
        </section>
        </Modal>
      ) : null}

      <Modal
        open={institutionDialogOpen}
        title={editingId ? "Chỉnh sửa thông tin trường" : "Thêm trường học"}
        description={editingId ? "Cập nhật thông tin liên hệ và danh mục của trường." : "Trường mới sẽ ở trạng thái Bản nháp. Phân công BTC trước khi kích hoạt trường."}
        onClose={() => {
          if (busy) return;
          setInstitutionDialogOpen(false);
          setEditingId(null);
          setForm(emptyForm);
        }}
        className="institution-modal"
      >
        <form className="form-grid" onSubmit={(event) => void handleSaveInstitution(event)}>
          {institutionFormError ? <div className="field-wide message-banner message-error" role="alert">{institutionFormError}</div> : null}
          <label className="field field-wide">Tên trường
            <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={255} placeholder="Ví dụ: Đại học ..." required />
          </label>
          <label className="field">Mã trường <small>(nếu có)</small>
            <input value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} maxLength={50} placeholder="Mã định danh" />
          </label>
          <label className="field">Loại trường
            <select value={form.institutionType} onChange={(event) => setForm((current) => ({ ...current, institutionType: event.target.value as InstitutionType }))}>
              <option value="UNIVERSITY">{typeLabels.UNIVERSITY}</option>
              <option value="COLLEGE">{typeLabels.COLLEGE}</option>
              <option value="OTHER">{typeLabels.OTHER}</option>
            </select>
          </label>
          <label className="field field-wide">Địa chỉ
            <input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} maxLength={2000} placeholder="Địa chỉ liên hệ" />
          </label>
          <label className="field">Website chính thức
            <input type="url" value={form.officialWebsite} onChange={(event) => setForm((current) => ({ ...current, officialWebsite: event.target.value }))} maxLength={500} placeholder="https://..." />
          </label>
          <label className="field">Email liên hệ
            <input type="email" value={form.contactEmail} onChange={(event) => setForm((current) => ({ ...current, contactEmail: event.target.value }))} maxLength={255} placeholder="contact@school.edu.vn" />
          </label>
          <label className="field field-wide">Số điện thoại
            <input type="tel" value={form.contactPhone} onChange={(event) => setForm((current) => ({ ...current, contactPhone: event.target.value }))} maxLength={30} placeholder="Số liên hệ" />
          </label>
          <div className="field-wide modal-actions">
            <button className="secondary-button" type="button" onClick={() => { setInstitutionDialogOpen(false); setEditingId(null); setForm(emptyForm); }} disabled={busy}>Hủy</button>
            <button className="primary-button" disabled={busy}>{busy ? "Đang lưu…" : editingId ? "Lưu thay đổi" : "Tạo trường"}<span>↗</span></button>
          </div>
        </form>
      </Modal>

      {btcDialogOpen && selectedInstitution ? (
        <StaffAccountCreateForm initialInstitutionId={selectedInstitution.id} onClose={() => setBtcDialogOpen(false)} onCreated={handleCreated} />
      ) : null}
    </div>
  );
}
