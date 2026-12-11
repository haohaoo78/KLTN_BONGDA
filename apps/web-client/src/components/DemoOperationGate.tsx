import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import "./system-settings.css";

export type DemoAction = "on" | "off" | "reset";
type Operation = {
  id: string; action: DemoAction; status: string; startedAt: number; endedAt: number | null;
  error: string | null; stages: { name: string; at: number }[];
};
export type HostStatus = {
  mode: "real" | "demo" | null; requestedMode: "real" | "demo" | null; epoch: number;
  phase: string; demoReady: boolean; resetAt: string | null; maintenance: boolean; heartbeat: number;
  stage: string; checkpoint: string | null; operation: Operation | null;
};

const stages: Record<string, string> = {
  stop: "Tạm khóa hệ thống và dừng dịch vụ", safety: "Kiểm tra cách ly và dữ liệu Thực tế",
  backup: "Sao lưu dữ liệu Demo", reset: "Xóa tiến độ trong tám database Demo",
  migrations: "Kiểm tra cấu trúc database Demo", seed: "Khởi tạo dữ liệu Demo",
  identities: "Khởi tạo tài khoản", organizations: "Khởi tạo đội và cầu thủ", tournaments: "Chuẩn bị giải đấu",
  registrations: "Tạo lời mời và hồ sơ đăng ký", "test04-history": "Dựng lịch sử trận đấu",
  invariants: "Đối chiếu bộ dữ liệu", "mail-drain": "Kiểm tra hàng chờ thông báo",
  compare: "Đối chiếu dữ liệu Thực tế trước và sau", startup: "Khởi động và kiểm tra dịch vụ",
  verify: "Kiểm chứng dữ liệu, đăng nhập và phân quyền", recovery: "Khôi phục chế độ an toàn",
  restore: "Phục hồi tám database từ snapshot Demo chuẩn", publish: "Kiểm tra trước khi mở lại hệ thống",
  "snapshot-verify": "Kiểm chứng dữ liệu ban đầu và tạo snapshot chuẩn",
};
const errorText: Record<string, string> = {
  MATCH_ACTIVE: "Còn trận đang điều hành. Hãy hoàn tất trận trước khi thử lại.",
  MODE_CHANGED: "Yêu cầu đã cũ hoặc có thao tác khác đang thực hiện.",
  RUNNER_INTERRUPTED: "Bộ điều phối đã bị gián đoạn. Yêu cầu không được chạy lại tự động.",
  SNAPSHOT_INVALID: "Snapshot Demo thiếu, hỏng hoặc không tương thích. Kiểm tra snapshot trên máy chủ trước khi thử lại; hệ thống không tự chạy seed.",
  SNAPSHOT_RESTORE_FAILED: "Khôi phục snapshot Demo thất bại. Giữ chế độ bảo trì và dùng lệnh snapshot-recover trên máy chủ sau khi kiểm tra.",
};
const storageKey = "sanco-demo-operation";
type Observed = { id?: string; at: number; epoch: number };
const loadObserved = (): Observed | null => {
  try { return JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Observed | null; }
  catch { return null; }
};
const context = createContext<{ status: HostStatus | null; follow: (id: string) => void }>({ status: null, follow: () => {} });
export const useDemoControl = () => useContext(context);
export const demoStageLabel = (name: string) => stages[name] ?? "Đang xác nhận yêu cầu";
const time = (value: number) => new Date(value).toLocaleTimeString("vi-VN");

export function DemoOperationGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<HostStatus | null>(null);
  const [observed, setObserved] = useState(loadObserved);
  const [offline, setOffline] = useState(false);
  const [demoAccessRequired, setDemoAccessRequired] = useState(false);
  const [clock, setClock] = useState(Date.now);

  useEffect(() => {
    let closed = false;
    let timer: number;
    async function poll() {
      try {
        const response = await fetch("/demo-operation.json", { cache: "no-store", signal: AbortSignal.timeout(3500) });
        if (response.status === 401 && response.headers.get("www-authenticate")?.includes("San Co Demo")) {
          if (!closed) setDemoAccessRequired(true);
          return;
        }
        if (response.status === 404 || (response.ok && !response.headers.get("content-type")?.includes("application/json"))) {
          if (!closed && loadObserved()) {
            setOffline(true);
            setClock(Date.now());
            timer = window.setTimeout(poll, 1500);
          }
          return;
        }
        if (!response.ok) throw Error("status unavailable");
        const value = await response.json() as HostStatus;
        // The coordinator may be down while an operator recovers by CLI.
        // Read the live ingress fence rather than a stale snapshot in that case.
        const fence = response.headers.get("x-sanco-demo-fence");
        if (fence) value.maintenance = fence === "closed";
        if (fence === "open" && Date.now() - value.heartbeat >= 12000 && value.operation?.status === "running") {
          value.operation = { ...value.operation, status: "interrupted", error: "RUNNER_INTERRUPTED" };
          value.mode = null;
        }
        if (closed) return;
        setStatus(value);
        setOffline(false);
        setClock(Date.now());
        if ((value.maintenance || value.operation?.status === "running") && !loadObserved()) {
          const next = { id: value.operation?.status === "running" ? value.operation.id : undefined, at: Date.now(), epoch: value.epoch };
          sessionStorage.setItem(storageKey, JSON.stringify(next));
          setObserved(next);
        }
      } catch {
        if (!closed) { setOffline(true); setClock(Date.now()); }
      }
      if (!closed) timer = window.setTimeout(poll, 1500);
    }
    void poll();
    return () => { closed = true; window.clearTimeout(timer); };
  }, []);

  function follow(id: string) {
    const next = { id, at: Date.now(), epoch: status?.epoch ?? -1 };
    sessionStorage.setItem(storageKey, JSON.stringify(next));
    setObserved(next);
  }

  const operation = status?.operation;
  const tracked = operation && observed?.id === operation.id;
  const waiting = Boolean(observed?.id && !tracked && clock - observed.at < 70000);
  const runnerOffline = Boolean(status && clock - status.heartbeat >= 12000);
  const blocked = Boolean(status?.maintenance || operation?.status === "running" || waiting || (offline && observed));
  const succeeded = tracked && operation.status === "succeeded";
  const failed = tracked && ["failed","rejected","interrupted"].includes(operation.status);

  if (demoAccessRequired) return <main className="demo-operation-page">
    <section className="system-settings-panel demo-operation-panel">
      <h1>Demo cần xác thực</h1>
      <p>Dùng mã truy cập Demo để tiếp tục trên cùng website.</p>
      <button type="button" className="primary-button" onClick={() => window.location.reload()}>Mở lại trang</button>
    </section>
  </main>;

  if (blocked || observed) return <main className="demo-operation-page">
    <section className="system-settings-panel demo-operation-panel" aria-labelledby="demo-operation-heading">
      <span className="demo-operation-brand">SÂN CỎ</span>
      <h1 id="demo-operation-heading">{failed ? "Không hoàn thành thao tác" : blocked ? "Hệ thống đang bảo trì" : succeeded ? "Đã hoàn thành" : "Hệ thống đã mở lại"}</h1>
      {blocked ? <>
        <p role="status">{failed ? errorText[operation.error ?? ""] ?? "Hệ thống vẫn đóng. Kiểm tra nhật ký host trước khi khôi phục."
          : offline || runnerOffline ? "Đang kết nối lại với bộ điều phối. Hệ thống không gửi lại yêu cầu." : demoStageLabel(status?.stage ?? "")}</p>
        {operation && <p>Bắt đầu lúc {time(operation.startedAt)}.</p>}
        <p>Các thao tác nghiệp vụ tạm khóa. Bạn có thể tải lại trang để tiếp tục theo dõi.</p>
      </> : <>
        <p role="status">{failed ? errorText[operation.error ?? ""] ?? "Kiểm tra nhật ký host trước khi gửi yêu cầu khác."
          : status?.mode === "demo" ? "Đăng nhập lại bằng tài khoản của bộ dữ liệu Demo."
            : status?.mode === "real" ? "Đăng nhập lại bằng tài khoản Thực tế của bạn." : "Đăng nhập lại khi hệ thống đã mở."}</p>
        {!tracked && observed?.id && <p>Không xác nhận được yêu cầu vừa gửi. Kiểm tra trạng thái trước khi thử lại.</p>}
      </>}
      {operation && operation.stages.length > 0 && <ol className="demo-operation-stages">
        {operation.stages.filter(item => stages[item.name]).map((item, index) => <li key={index}><time>{time(item.at)}</time>{demoStageLabel(item.name)}</li>)}
      </ol>}
      {(failed || runnerOffline || status?.phase === "maintenance") && <p>Trên host, dùng <code>node scripts/data-mode.cjs status</code>. Nếu Demo lỗi, dùng <code>node scripts/data-mode.cjs recover-real</code> khi tác vụ đã dừng.</p>}
      {failed && operation.action === "reset" && status?.phase === "maintenance" && <p>Để phục hồi lại bộ Demo từ snapshot chuẩn, dùng <code>node scripts/data-mode.cjs snapshot-recover</code> trên host.</p>}
      {status?.checkpoint && (failed || runnerOffline) && <p>Checkpoint: <code>{status.checkpoint}</code></p>}
      {!blocked && <button type="button" className="primary-button" onClick={() => {
        sessionStorage.removeItem(storageKey);
        setObserved(null);
        window.location.assign("/#login");
      }}>Đăng nhập lại</button>}
    </section>
  </main>;

  return <context.Provider value={{ status, follow }}>{children}</context.Provider>;
}
