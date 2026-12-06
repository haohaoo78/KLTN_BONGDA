import "./registration-supplement.css";

type SupplementPlayer = { playerId: string; playerName: string | null; studentId: string | null };

export function RegistrationSupplementFields({ players, notes, onChange }: {
  players: SupplementPlayer[];
  notes: Record<string, string>;
  onChange: (notes: Record<string, string>) => void;
}) {
  const available = players.filter(player => !(player.playerId in notes));
  if (!players.length) return null;
  return <fieldset className="registration-supplement-players">
    <legend>Nội dung theo cầu thủ</legend>
    <label className="field">Thêm cầu thủ cần bổ sung
      <select value="" disabled={!available.length} onChange={event => {
        if (event.target.value) onChange({ ...notes, [event.target.value]: "" });
      }}>
        <option value="">{available.length ? "Chọn cầu thủ trong hồ sơ" : "Đã chọn tất cả cầu thủ"}</option>
        {available.map(player => <option key={player.playerId} value={player.playerId}>
          {player.playerName ?? "Cầu thủ"}{player.studentId ? ` · ${player.studentId}` : ""}
        </option>)}
      </select>
    </label>
    {players.filter(player => player.playerId in notes).map(player => <div className="registration-supplement-player" key={player.playerId}>
      <label className="field"><span><strong>{player.playerName ?? "Cầu thủ"}</strong>{player.studentId ? ` · ${player.studentId}` : ""}</span>
        <textarea rows={2} maxLength={300} required value={notes[player.playerId]} placeholder="Ghi rõ thông tin hoặc giấy tờ cần bổ sung"
          onChange={event => onChange({ ...notes, [player.playerId]: event.target.value })} />
      </label>
      <button type="button" className="text-button" aria-label={`Bỏ ghi chú cho ${player.playerName ?? "cầu thủ"}`} onClick={() => {
        const next = { ...notes };
        delete next[player.playerId];
        onChange(next);
      }}>Bỏ</button>
    </div>)}
  </fieldset>;
}
