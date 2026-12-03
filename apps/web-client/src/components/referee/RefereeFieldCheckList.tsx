import { useState } from "react";
import type { FieldCheck, MatchSquad } from "@sfl/shared";
import { fieldCheckRows, fieldCheckProgress, fieldPositionLabel, fieldStatusLabels, type FieldPlayer } from "../../utils/fieldCheckPresentation";

type Check = (playerId: string, status: FieldCheck["status"], reason?: string) => Promise<boolean>;
const reasons = ["Sai số áo", "Thông tin không khớp", "Không đủ điều kiện thi đấu", "Đang bị treo giò", "Vấn đề về trang phục", "Chưa có mặt tại sân", "Lý do khác"];

function PlayerRow({ row, editable, busy, onCheck }: { row: ReturnType<typeof fieldCheckRows>[number]; editable: boolean; busy: boolean; onCheck: Check }) {
  const { player, check, lockedReason } = row;
  const [editing, setEditing] = useState<FieldCheck["status"] | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  function start(status: FieldCheck["status"]) {
    setEditing(status); setError("");
    setReason(lockedReason || (check?.status === status ? check.reason : null) || (status === "MISMATCH" ? "Thông tin không khớp" : "Không đủ điều kiện thi đấu"));
  }
  async function save() {
    if (!editing) return;
    if (!reason.trim()) { setError("Nhập lý do cụ thể của cầu thủ."); return; }
    if (await onCheck(player.playerId, editing, reason.trim())) setEditing(null);
  }
  return <li className={`rf-check-player ${row.group === "issues" ? "has-issue" : ""}`} data-player-id={player.playerId}>
    <div className="rf-check-identity"><span className="rf-shirt">{player.jerseyNumber ?? "—"}</span><div><strong>{player.fullName}</strong><small>{fieldPositionLabel(player.position)} · {player.isStarting ? "Xuất phát" : "Dự bị"}</small></div><span className={`rf-check-status is-${row.group}`}>{lockedReason ? "Không đủ điều kiện" : check ? fieldStatusLabels[check.status] : "Chưa kiểm tra"}</span></div>
    {lockedReason || check?.reason ? <p className="rf-check-reason">{lockedReason || check?.reason}</p> : null}
    {editable ? <div className="rf-check-actions" aria-label={`Kiểm tra ${player.fullName}`}>
      <button type="button" className={`rf-button ${check?.status === "PRESENT_VALID" && !lockedReason ? "is-selected" : ""}`} disabled={busy || Boolean(lockedReason)} title={lockedReason || undefined} onClick={() => { setEditing(null); void onCheck(player.playerId, "PRESENT_VALID"); }}>✓ Có mặt</button>
      <button type="button" className={`rf-button ${check?.status === "ABSENT" ? "is-selected" : ""}`} disabled={busy} onClick={() => { setEditing(null); void onCheck(player.playerId, "ABSENT", "Chưa có mặt tại sân"); }}>Vắng mặt</button>
      <button type="button" className={`rf-button ${check?.status === "MISMATCH" ? "is-selected" : ""}`} disabled={busy} onClick={() => start("MISMATCH")}>Có vấn đề</button>
      <button type="button" className={`rf-button ${check?.status === "INELIGIBLE" ? "is-selected" : ""}`} disabled={busy} onClick={() => start("INELIGIBLE")}>Không đủ điều kiện</button>
    </div> : null}
    {editable && editing ? <div className="rf-check-reason-editor">
      <label>Lý do · {fieldStatusLabels[editing]}<select aria-label={`Chọn lý do ${player.fullName}`} value={reasons.includes(reason) ? reason : "Lý do khác"} disabled={busy} onChange={event => setReason(event.target.value === "Lý do khác" ? "" : event.target.value)}>{reasons.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>Nội dung cụ thể<textarea aria-label={`Lý do ${player.fullName}`} maxLength={500} value={reason} disabled={busy} aria-invalid={Boolean(error)} onChange={event => { setReason(event.target.value); setError(""); }}/>{error ? <small className="rf-inline-error" role="alert">{error}</small> : null}</label>
      <div><button className="rf-button primary" type="button" disabled={busy} onClick={() => void save()}>Lưu kiểm tra</button><button className="rf-button" type="button" disabled={busy} onClick={() => setEditing(null)}>Hủy</button></div>
    </div> : null}
  </li>;
}

export function RefereeFieldCheckList({ players, squad, editable, busy, onCheck }: { players: FieldPlayer[]; squad: MatchSquad; editable: boolean; busy: boolean; onCheck: Check }) {
  const rows = fieldCheckRows(players, squad), progress = fieldCheckProgress(players, squad);
  const stats = [["Tổng", progress.total], ["Chưa kiểm tra", progress.unchecked], ["Có mặt hợp lệ", progress.valid], ["Vắng mặt", progress.absent], ["Vấn đề / không hợp lệ", progress.problems], ["Xuất phát hợp lệ", progress.starters]] as const;
  return <div className="rf-field-check-list">
    <dl className="rf-check-progress" aria-label="Tiến độ kiểm tra của đội">{stats.map(([label, value]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl>
    <progress className="rf-check-meter" aria-label="Số cầu thủ đã kiểm tra" value={progress.total - progress.unchecked} max={progress.total || 1}/>
    {([['unchecked', 'Chưa kiểm tra'], ['issues', 'Cần xử lý'], ['valid', 'Đã xác nhận hợp lệ']] as const).map(([group, label]) => {
      const items = rows.filter(row => row.group === group);
      return <details key={group} className={`rf-check-group is-${group}`} open><summary>{label}<span>{items.length}</span>{group === "valid" ? <small>Thu gọn / mở lại để kiểm tra lại</small> : null}</summary>
        {items.length ? <ul>{items.map(row => <PlayerRow key={row.player.playerId} row={row} editable={editable} busy={busy} onCheck={onCheck}/>)}</ul> : <p className="rf-check-empty">{group === "unchecked" ? "Không còn cầu thủ chưa kiểm tra." : group === "issues" ? "Chưa có vấn đề được ghi nhận." : "Chưa xác nhận cầu thủ nào."}</p>}
      </details>;
    })}
    {!editable ? <p className="rf-check-lock">Chỉ xem kết quả kiểm tra. Quyền thao tác phụ thuộc phân công, trạng thái trận và thời gian cho phép.</p> : <p className="rf-check-lock">Có thể chọn lại trạng thái để sửa thao tác nhầm. Vắng mặt không đồng nghĩa phải thay cầu thủ.</p>}
  </div>;
}
