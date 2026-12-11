import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, ApiError } from "../api/client";
import { useDemoControl, type DemoAction } from "./DemoOperationGate";
import { Modal } from "./Modal";
import "./system-settings.css";

type Settings = {
  mode?: "real" | "demo"; enabled: boolean; manageable: boolean; runnerAvailable: boolean; operator: boolean;
};

const labels = { on: "Bật Demo", off: "Về Thực tế", reset: "Reset dữ liệu Demo" };
const descriptions = {
  on: "Dữ liệu Thực tế sẽ tạm ngừng phục vụ. Hệ thống chuyển sang bộ dữ liệu Demo đã lưu, không reset hoặc tạo lại dữ liệu.",
  off: "Hệ thống trở về dữ liệu Thực tế. Tiến độ Demo được giữ nguyên để dùng lần sau.",
  reset: "Toàn bộ tiến độ Demo hiện tại sẽ bị xóa, không sao lưu. Hệ thống sẽ phục hồi dữ liệu từ snapshot chuẩn và không sửa dữ liệu Thực tế.",
};

export function SystemSettingsPanel() {
  const { status, follow } = useDemoControl();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [action, setAction] = useState<DemoAction | null>(null);
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const available = Boolean(status && Date.now() - status.heartbeat < 12000);
  const epoch = status?.epoch;

  useEffect(() => {
    const abort = new AbortController();
    apiFetch<Settings>("/users/system-demo", { cache: "no-store", signal: abort.signal })
      .then(setSettings).catch(cause => {
        if (!abort.signal.aborted) setError(cause instanceof Error ? cause.message : "Không tải được cấu hình hệ thống.");
      });
    return () => abort.abort();
  }, [available, epoch]);

  const demo = settings?.mode === "demo";
  const allowed = Boolean(settings?.manageable && available && !busy);
  const mainAction = demo ? "off" : "on";

  function dismiss() {
    if (busy) return;
    setAction(null);
    setCode("");
    setConfirmation("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || !allowed) return;
    const id = crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      await apiFetch("/users/system-demo", {
        method: "PUT", body: JSON.stringify({ id, action, code: code.trim(), ...(action === "reset" ? { confirmation: confirmation.trim() } : {}) }),
        signal: AbortSignal.timeout(9000),
      });
      follow(id);
    } catch (cause) {
      if (!(cause instanceof ApiError) || cause.status === 0 || cause.code === "DEMO_RUNTIME_DUPLICATE") follow(id);
      else setError(cause.message);
    } finally {
      setBusy(false);
      setCode("");
    }
  }

  return <div className="system-settings">
    {!action && error && <p className="form-error" role="alert">{error}</p>}
    <section className="system-settings-panel" aria-labelledby="system-demo-heading">
      <div className="system-settings-title">
        <h2 id="system-demo-heading">Chế độ vận hành</h2>
        {settings && <span className={demo ? "system-demo-badge" : "system-settings-off"}>{demo ? "Demo" : "Thực tế"}</span>}
      </div>
      {!settings && !error && <p role="status">Đang tải cấu hình…</p>}
      {settings && <dl className="system-settings-environment">
        <div><dt>Nguồn dữ liệu</dt><dd>{demo ? "Demo" : "Production"}</dd></div>
        <div><dt>Công cụ giả lập</dt><dd>{demo && settings.enabled ? "Đã bật" : "Đã tắt"}</dd></div>
        <div><dt>Bộ dữ liệu Demo</dt><dd>{!status ? "Chưa xác minh" : status.demoReady ? "Đã khởi tạo" : "Chưa sẵn sàng"}</dd></div>
        {demo && <div><dt>Reset gần nhất</dt><dd>{status?.resetAt ? new Date(status.resetAt).toLocaleString("vi-VN") : "Chưa ghi nhận"}</dd></div>}
      </dl>}
      {settings && !allowed && !busy && <p role="status">{!available || !settings.runnerAvailable
        ? "Bộ điều phối chưa sẵn sàng trên máy chủ này."
        : "Chỉ tài khoản được chỉ định mới có quyền chuyển chế độ hoặc reset."}</p>}
      {allowed && !demo && !status?.demoReady && <p>Hãy hoàn thành khởi tạo Demo trên host trước khi bật.</p>}
      <div className="system-settings-actions">
        <button type="button" className="primary-button" disabled={!allowed || (!demo && !status?.demoReady)}
          onClick={() => setAction(mainAction)}>{labels[mainAction]}</button>
        {demo && <button type="button" className="danger-button" disabled={!allowed || !status?.demoReady}
          onClick={() => setAction("reset")}>{labels.reset}</button>}
      </div>
    </section>
    <Modal open={Boolean(action)} title={action ? labels[action] : "Xác nhận"} description={action ? descriptions[action] : undefined}
      onClose={dismiss} eyebrow="CẤU HÌNH HỆ THỐNG" className="confirm-dialog">
      <form className="confirm-dialog-content demo-operation-form" onSubmit={submit}>
        {error && <p className="form-error" role="alert">{error}</p>}
        <label className="field">Mã thao tác trên host
          <input type="password" autoComplete="off" value={code} onChange={event => setCode(event.target.value)} required disabled={busy} />
        </label>
        {action === "reset" && <label className="field">Nhập RESET DEMO để xác nhận
          <input value={confirmation} onChange={event => setConfirmation(event.target.value)} required disabled={busy} />
        </label>}
        <div className="modal-actions">
          <button type="button" className="button-secondary" onClick={dismiss} disabled={busy}>Hủy</button>
          <button type="submit" className={action === "reset" ? "danger-button" : "primary-button"}
            disabled={busy || !allowed || !code.trim() || (action === "reset" && confirmation.trim() !== "RESET DEMO")}>
            {busy ? "Đang gửi…" : "Xác nhận"}
          </button>
        </div>
      </form>
    </Modal>
  </div>;
}
