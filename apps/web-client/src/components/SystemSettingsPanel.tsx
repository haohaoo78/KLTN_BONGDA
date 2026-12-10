import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import { useDemoRuntime, type DemoRuntimeState, type DemoSettings } from "../utils/demoRuntime";
import { useDialog } from "./DialogProvider";
import "./system-settings.css";

export function SystemSettingsPanel() {
  const { confirm } = useDialog();
  const live = useDemoRuntime();
  const [settings, setSettings] = useState<DemoSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const state = (!settings || (live?.updatedAt ?? "") >= (settings.updatedAt ?? "")) ? live ?? settings : settings;

  async function load() {
    setLoading(true);
    setError("");
    try { setSettings(await apiFetch<DemoSettings>("/users/system-demo", { cache: "no-store" })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không tải được cấu hình hệ thống."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function change(enabled: boolean) {
    if (busy || !state?.manageable) return;
    if (!await confirm({
      title: enabled ? "Bật chế độ Demo?" : "Tắt chế độ Demo?",
      description: enabled ? "Công cụ giả lập thời gian sẽ xuất hiện cho người có quyền. Dữ liệu giải đấu không được khởi tạo lại." : "Các công cụ giả lập sẽ bị ẩn. Hệ thống sẽ trở về sử dụng thời gian thực.",
      confirmLabel: enabled ? "Bật Demo" : "Tắt Demo",
    })) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await apiFetch<DemoRuntimeState>("/users/system-demo", { method: "PUT", body: JSON.stringify({ enabled }) });
      setSettings(current => current ? { ...current, ...next } : current);
      setNotice(next.enabled ? "Đã bật chế độ Demo." : "Đã tắt chế độ Demo.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không đổi được trạng thái Demo."); }
    finally { setBusy(false); }
  }

  return <div className="system-settings">
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="system-settings-notice" role="status">{notice}</p>}
    {!settings && !loading && <button className="button button-secondary" onClick={() => void load()}>Tải lại cấu hình</button>}
    <section className="system-settings-panel" aria-labelledby="system-demo-heading">
      <div className="system-settings-title">
        <h2 id="system-demo-heading">Chế độ Demo</h2>
        {state && <span className={state.enabled ? "system-demo-badge" : "system-settings-off"}>{state.enabled ? "Đang bật" : "Đã tắt"}</span>}
      </div>
      <p>Cho phép Ban tổ chức và trọng tài có thẩm quyền sử dụng công cụ giả lập thời gian. Chế độ này không tạo bộ dữ liệu riêng.</p>
      {loading ? <p role="status">Đang tải cấu hình…</p> : !state?.manageable && <p>Môi trường này chưa cho phép chuyển chế độ Demo trên giao diện.</p>}
      <div className="system-settings-actions">
        <button type="button" className="button primary-button" disabled={!settings || !state?.manageable || state.enabled || busy} onClick={() => void change(true)}>Bật chế độ Demo</button>
        <button type="button" className="button button-secondary" disabled={!settings || !state?.manageable || !state.enabled || busy} onClick={() => void change(false)}>Tắt chế độ Demo</button>
        {busy && <span role="status">Đang cập nhật…</span>}
      </div>
    </section>
    <section className="system-settings-panel" aria-labelledby="system-data-heading">
      <h2 id="system-data-heading">Quản lý dữ liệu hệ thống</h2>
      {settings && <dl className="system-settings-environment">
        <div><dt>Môi trường</dt><dd>{{ development: "Phát triển", production: "Vận hành", test: "Kiểm thử" }[settings.environment] ?? settings.environment}</dd></div>
        <div><dt>Địa chỉ hệ thống</dt><dd>{settings.publicUrl}</dd></div>
      </dl>}
    </section>
  </div>;
}
