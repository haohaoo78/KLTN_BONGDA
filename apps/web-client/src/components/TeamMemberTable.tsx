import { useId } from "react";
import type { Player } from "../api/competition";
import { playerPositionLabel } from "../utils/playerSchedulePresentation";
import { ProfileLink } from "./ProfileLink";

type Props = {
  players: Player[];
  canManage: boolean;
  busy: boolean;
  onEdit: (player: Player) => void;
  onDelete: (player: Player) => void;
};

export function TeamMemberTable({ players, canManage, busy, onEdit, onDelete }: Props) {
  const titleId = useId();
  return (
    <section className="club-roster" aria-labelledby={titleId}>
      <header className="club-roster-heading">
        <h3 id={titleId}>Danh sách thành viên</h3>
        <span>{players.length} thành viên</span>
      </header>
      <table className="club-roster-table" aria-labelledby={titleId}>
        <thead>
          <tr>
            <th scope="col">Cầu thủ</th>
            <th scope="col">Vị trí</th>
            <th scope="col">Số áo</th>
            {canManage ? <>
              <th scope="col">Mã sinh viên</th>
              <th scope="col">Minh chứng</th>
              <th scope="col" className="club-roster-action-cell">Thao tác</th>
            </> : null}
          </tr>
        </thead>
        <tbody>
          {players.map(player => {
            const name = player.fullName?.trim() || "Cầu thủ chưa cập nhật tên";
            const initials = player.fullName?.trim().split(/\s+/).slice(-2).map(word => word.slice(0, 1).toUpperCase()).join("");
            return (
              <tr key={player.id}>
                <th scope="row">
                  <div className="club-roster-identity">
                    <span className="club-roster-avatar" aria-hidden="true">{initials || "–"}</span>
                    <div>
                      <ProfileLink kind="players" id={player.id}>{name}</ProfileLink>
                      <small>{player.isCaptain ? "Đội trưởng" : "Thành viên"}</small>
                    </div>
                  </div>
                </th>
                <td data-label="Vị trí">{player.position ? <span className="club-roster-position">{playerPositionLabel(player.position)}</span> : <span className="club-roster-muted">Chưa cập nhật</span>}</td>
                <td data-label="Số áo" className="club-roster-number">{player.jerseyNumber ?? "—"}</td>
                {canManage ? <>
                  <td data-label="Mã sinh viên" className="club-roster-number">{player.studentId || "—"}</td>
                  <td data-label="Minh chứng">
                    {player.evidenceUrl ? <a href={player.evidenceUrl} target="_blank" rel="noreferrer">Xem minh chứng</a> : <span className="club-roster-muted">Chưa có</span>}
                  </td>
                  <td className="club-roster-action-cell">
                    <div className="club-roster-actions">
                      <button className="secondary-button" type="button" aria-label={`Chỉnh sửa ${name}`} aria-haspopup="dialog" disabled={busy} onClick={() => onEdit(player)}>Chỉnh sửa</button>
                      {!player.userId || player.leftAt ? <button className="text-button danger-text" type="button" aria-label={`Xóa ${name}`} aria-haspopup="dialog" disabled={busy} onClick={() => onDelete(player)}>Xóa</button> : null}
                    </div>
                  </td>
                </> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {canManage && players.some(player => player.userId && !player.leftAt) ? (
        <p className="club-roster-note">Thành viên có tài khoản cần gửi yêu cầu rời đội thay vì bị xóa trực tiếp.</p>
      ) : null}
    </section>
  );
}
