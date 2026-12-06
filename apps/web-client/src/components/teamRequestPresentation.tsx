import type { ReactNode } from "react";
import { NavigationIcon } from "./AccountLayout";
import "./team-requests.css";

const vietnamDate = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});
const vietnamTimestamp = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh",
});

export function teamRequestDate(value?: string | null, dateOnly = false) {
  if (!value || !Number.isFinite(Date.parse(value))) return "Chưa ghi nhận";
  return (dateOnly ? vietnamDate : vietnamTimestamp).format(new Date(value));
}

export function teamRequestDay(value: string) {
  if (!Number.isFinite(Date.parse(value))) return "";
  const parts = vietnamDate.formatToParts(new Date(value));
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}

export function teamRequestFact(key: string, value?: string | null) {
  if (!value?.trim()) return null;
  if (key === "birthDate") return teamRequestDate(value, true);
  if (key === "gender") return ({ MALE: "Nam", FEMALE: "Nữ", OTHER: "Khác" } as Record<string, string>)[value] ?? null;
  if (key === "dominantFoot") return ({ LEFT: "Chân trái", RIGHT: "Chân phải", BOTH: "Hai chân" } as Record<string, string>)[value] ?? null;
  if (key === "playingPosition") {
    return ({ GK: "Thủ môn", DEF: "Hậu vệ", MID: "Tiền vệ", FWD: "Tiền đạo" } as Record<string, string>)[value.trim().toUpperCase()] ?? null;
  }
  if (key === "heightCm") return `${value} cm`;
  if (key === "weightKg") return `${value} kg`;
  return value;
}

export function RequestAvatar({ url, icon = "user" }: { url?: string | null; icon?: string }) {
  const source = url && /^https?:\/\/\S+$/i.test(url) ? url : null;
  return <span className="team-request-avatar" aria-hidden="true">
    <NavigationIcon name={icon} />
    {source ? <img src={source} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} /> : null}
  </span>;
}

export function RequestReload({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return <button className="secondary-button team-request-reload" type="button" aria-label="Tải lại danh sách" title="Tải lại danh sách" disabled={busy} onClick={onClick}>
    <NavigationIcon name="refresh" />
  </button>;
}

export function RequestFacts({ items }: { items: Array<[string, ReactNode]> }) {
  const visibleItems = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  return visibleItems.length
    ? <dl className="team-request-facts">{visibleItems.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    : <p className="muted-copy">Không có thông tin trong hồ sơ.</p>;
}
