import { useState, type FormEvent } from "react";
import { createStaffAccount } from "../api/users";
import { ApiError } from "../api/client";
import { InstitutionSelector } from "./InstitutionSelector";
import { Modal } from "./Modal";

type Props = {
  initialInstitutionId?: string;
  onClose: () => void;
  onCreated: (result: Awaited<ReturnType<typeof createStaffAccount>>) => void;
};

export function StaffAccountCreateForm({ initialInstitutionId = "", onClose, onCreated }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"BTC" | "REFEREE">("BTC");
  const [institutionId, setInstitutionId] = useState(initialInstitutionId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (role === "BTC" && !institutionId) {
      setError("Hãy chọn trường phụ trách trước khi tạo tài khoản BTC.");
      return;
    }
    setError(null);
    setBusy(true);
    let result;
    try {
      result = await createStaffAccount({
        fullName: fullName.trim(), email: email.trim(), role,
        institutionId: role === "BTC" ? institutionId : undefined,
      });
    } catch (failure) {
      const reason = failure instanceof ApiError && ["EMAIL_EXISTS", "EMAIL_ALREADY_EXISTS"].includes(failure.code ?? "")
        ? "Email này đã được dùng. Hãy nhập email khác để tạo tài khoản mới."
        : failure instanceof Error ? failure.message : "Vui lòng thử lại.";
      setError(`Không tạo được tài khoản. ${reason}`);
      return;
    } finally {
      setBusy(false);
    }
    onCreated(result);
  }

  return (
    <Modal open title="Tạo tài khoản" className="account-modal" eyebrow="QUẢN TRỊ VIÊN" onClose={() => { if (!busy) onClose(); }}>
      <form className="form-grid" onSubmit={(event) => void submit(event)} aria-busy={busy}>
        {error ? <div className="field-wide message-banner message-error" role="alert">{error}</div> : null}
        <label className="field">Họ và tên<input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={255} disabled={busy} required /></label>
        <label className="field">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} disabled={busy} required /></label>
        <label className="field">Vai trò<select value={role} disabled={busy} onChange={(event) => {
          setRole(event.target.value === "BTC" ? "BTC" : "REFEREE");
        }}>
          <option value="BTC">Ban tổ chức (BTC)</option>
          <option value="REFEREE">Trọng tài</option>
        </select></label>
        {role === "BTC" ? <InstitutionSelector label="Trường phụ trách" value={institutionId} onChange={setInstitutionId}
          required disabled={busy} forBtcAssignment groupForBtcCreation /> : null}
        <div className="field-wide modal-actions">
          <button className="secondary-button" type="button" onClick={onClose} disabled={busy}>Hủy</button>
          <button className="primary-button" type="submit" disabled={busy}>{busy ? "Đang tạo và gửi email…" : "Tạo tài khoản"}</button>
        </div>
      </form>
    </Modal>
  );
}
