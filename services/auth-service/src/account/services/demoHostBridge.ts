import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { isLoopbackAppUrl } from "@sfl/shared";
import { AppError } from "../lib/errors";
import { findUserById } from "../repositories/userRepository";

const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const actions = { on: "real", off: "demo", reset: "demo" } as const;
type Action = keyof typeof actions;
type Operator = { actor: string; codeHash: string; signingKey: string };
type Status = {
  mode: "real" | "demo" | null; epoch: number; phase: string; maintenance: boolean;
  demoReady: boolean; heartbeat: number; operation?: { status: string } | null;
};

async function json<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

export async function hostDemoAccess(publicUrl: string, actor: string) {
  const allowedOrigin = isLoopbackAppUrl(publicUrl) ||
    (process.env.SFL_VPS_DEMO_MANAGED === "1" && new URL(publicUrl).protocol === "https:");
  if (process.env.SFL_DEMO_UI_BRIDGE !== "1" || !allowedOrigin || process.env.NODE_ENV === "test") return null;
  try {
    const [policy, status] = await Promise.all([
      json<Operator>("/run/sanco-demo-policy/operator.json"),
      json<Status>("/run/sanco-demo-public/status.json"),
    ]);
    const ready = Date.now() - status.heartbeat < 12000 && status.phase === "active" && !status.maintenance &&
      status.mode === process.env.SFL_DATA_MODE && status.epoch === Number(process.env.SFL_MODE_EPOCH);
    return { policy, status, ready, authorized: policy.actor === actor };
  } catch { return null; }
}

export async function submitDemoOperation(publicUrl: string, origin: string | undefined, actor: string, raw: unknown) {
  if (origin !== new URL(publicUrl).origin) throw new AppError(403, "Yêu cầu phải xuất phát từ trang quản trị này.", "DEMO_RUNTIME_ORIGIN");
  const payload = raw as { id?: string; action?: Action; code?: string; confirmation?: string } | null;
  if (!payload || typeof payload !== "object" || Object.keys(payload).some(key => !["id","action","code","confirmation"].includes(key)) ||
    typeof payload.id !== "string" || !idPattern.test(payload.id) || typeof payload.action !== "string" ||
    !Object.hasOwn(actions, payload.action) || typeof payload.code !== "string" || !/^[0-9a-f]{48}$/.test(payload.code)) {
    throw new AppError(400, "Mã thao tác hoặc yêu cầu Demo không hợp lệ.", "DEMO_RUNTIME_INVALID");
  }
  const access = await hostDemoAccess(publicUrl, actor);
  if (!access?.ready) throw new AppError(503, "Bộ điều phối trên máy chủ chưa sẵn sàng. Hãy kiểm tra trạng thái trước khi thử lại.", "DEMO_RUNTIME_UNAVAILABLE");
  if (!access.authorized) throw new AppError(403, "Tài khoản không được chỉ định điều phối chế độ này.", "DEMO_RUNTIME_OPERATOR_REQUIRED");
  // The signed session roles can become stale. Check the account in its active realm.
  const account = await findUserById(actor);
  if (!account?.isActive || !account.emailVerified || account.accountStatus !== "ACTIVE" || !account.roles.includes("ADMIN")) {
    throw new AppError(403, "Tài khoản điều phối không còn quyền Admin hoạt động.", "DEMO_RUNTIME_OPERATOR_REQUIRED");
  }
  const actual = createHash("sha256").update(payload.code).digest();
  const expected = Buffer.from(access.policy.codeHash, "hex");
  if (expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
    throw new AppError(403, "Mã xác nhận thao tác không chính xác.", "DEMO_RUNTIME_CODE");
  }
  const { status } = access;
  if (status.mode !== actions[payload.action] || (payload.action !== "off" && !status.demoReady) ||
    status.operation?.status === "running") {
    throw new AppError(409, "Thao tác không phù hợp với chế độ hiện tại hoặc hệ thống đang bận.", "DEMO_RUNTIME_BUSY");
  }
  if (payload.action === "reset" && payload.confirmation !== "RESET DEMO") {
    throw new AppError(400, "Nhập RESET DEMO để xác nhận xóa tiến độ Demo.", "DEMO_RUNTIME_INVALID");
  }
  const now = Date.now();
  const fields = [payload.id, payload.action, actor, status.mode, status.epoch, now, now + 60000];
  const signature = createHmac("sha256", access.policy.signingKey).update(JSON.stringify(fields)).digest("hex");
  try {
    await writeFile(`/run/sanco-demo-inbox/${payload.id}.json`, JSON.stringify({ fields, signature }), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new AppError(409, "Yêu cầu này đã được gửi.", "DEMO_RUNTIME_DUPLICATE");
    throw new AppError(503, "Không lưu được yêu cầu tại host.", "DEMO_RUNTIME_UNAVAILABLE");
  }
  return { id: payload.id, status: "queued" };
}
