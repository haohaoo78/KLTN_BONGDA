import { useEffect, useState } from "react";
import { getPublicTeams, type PublicTeam } from "../api/competition";
import { ProfileLink } from "./ProfileLink";
import { PublicSportImage } from "./TeamPublicProfile";
import "./team-public.css";

const perPage = 20;
type Filters = { search: string; school: string; activity: "" | "active" | "inactive"; order: "NAME" | "CREATED_AT" };
type DirectoryView = { draft: Filters; applied: Filters; page: number };
const defaults: Filters = { search: "", school: "", activity: "", order: "CREATED_AT" };
const initialView: DirectoryView = { draft: defaults, applied: defaults, page: 0 };

export function TeamDirectory({ institutions, revision }: {
  institutions: Array<{ id: string; name: string }>;
  revision: number;
}) {
  const [view, setView] = useState<DirectoryView>(() => window.history.state?.teamDirectory ?? initialView);
  const [result, setResult] = useState<{ items: PublicTeam[]; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const { draft, applied, page } = view;

  function changeView(next: DirectoryView) {
    window.history.replaceState({ ...window.history.state, teamDirectory: next }, "");
    setView(next);
  }

  useEffect(() => {
    let current = true;
    setLoading(true);
    setFailed(false);
    getPublicTeams({
      search: applied.search, institutionId: applied.school, sortBy: applied.order,
      isActive: applied.activity ? applied.activity === "active" : undefined,
      limit: perPage, offset: page * perPage,
    }).then(data => {
      if (current) setResult(data);
    }).catch(() => {
      if (current) setFailed(true);
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [applied, page, retry, revision]);

  const schools = new Map(institutions.map(school => [school.id, school.name]));
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / perPage));
  const shownPage = Math.min(page + 1, pages);
  return <section className="team-directory-page" aria-label="Danh bạ đội bóng" aria-busy={loading}>
    <header className="team-directory-heading">
      <h1>Danh bạ đội bóng</h1>
      {result && !failed ? <p aria-live="polite">{result.total} đội bóng</p> : null}
    </header>
    <form className="team-directory-search" onSubmit={event => {
      event.preventDefault();
      changeView({ ...view, applied: { ...draft, search: draft.search.trim() }, page: 0 });
    }} data-navigation-ignore>
      <label>Tên đội bóng<input type="search" placeholder="Tìm tên đội hoặc CLB" maxLength={120} value={draft.search}
        onChange={event => changeView({ ...view, draft: { ...draft, search: event.target.value } })} /></label>
      <label>Trường học<select value={draft.school} onChange={event => changeView({ ...view, draft: { ...draft, school: event.target.value } })}>
        <option value="">Tất cả trường</option>
        {institutions.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
      </select></label>
      <label>Trạng thái<select value={draft.activity} onChange={event => changeView({ ...view, draft: { ...draft, activity: event.target.value as Filters["activity"] } })}>
        <option value="">Tất cả</option><option value="active">Đang hoạt động</option><option value="inactive">Tạm ngưng</option>
      </select></label>
      <label>Sắp xếp<select value={draft.order} onChange={event => changeView({ ...view, draft: { ...draft, order: event.target.value as Filters["order"] } })}>
        <option value="CREATED_AT">Mới cập nhật</option><option value="NAME">Tên A–Z</option>
      </select></label>
      <div className="team-directory-actions">
        <button type="submit" className="primary-button">Áp dụng</button>
        <button type="button" className="text-button" onClick={() => changeView(initialView)}>Xóa bộ lọc</button>
      </div>
    </form>
    {loading ? <p role="status" className="team-empty">Đang tải danh bạ…</p>
      : failed ? <p role="alert" className="team-empty">Không tải được danh bạ. <button className="text-button" onClick={() => setRetry(r => r + 1)}>Thử lại</button></p>
      : result?.items.length ? <ul className="team-directory-grid">
        {result.items.map(team => <li key={team.id}>
          <ProfileLink kind="teams" id={team.id} className="team-directory-card">
            <PublicSportImage name={team.name} url={team.logoUrl} />
            <span className="team-directory-identity">
              <strong>{team.name}</strong>
              <span>{team.institutionId ? schools.get(team.institutionId) ?? "Trường chưa công bố" : "Chưa liên kết trường"}</span>
              {team.unitName ? <small>{team.unitName}</small> : null}
              {!team.isActive ? <small className="team-inactive">Tạm ngưng</small> : null}
            </span>
            <span aria-hidden="true" className="team-list-arrow">›</span>
          </ProfileLink>
        </li>)}
      </ul> : <p className="team-empty">Không tìm thấy đội bóng phù hợp. Hãy thử đổi từ khóa hoặc bộ lọc.</p>}
    {!loading && !failed && result && (pages > 1 || page > 0) ? <nav className="team-directory-pages" aria-label="Phân trang danh bạ">
      <button className="button-secondary" disabled={page === 0} onClick={() => changeView({ ...view, page: shownPage - (page >= pages ? 1 : 2) })}>Trang trước</button>
      <span>Trang {shownPage}/{pages}</span>
      <button className="button-secondary" disabled={page + 1 >= pages} onClick={() => changeView({ ...view, page: page + 1 })}>Trang sau</button>
    </nav> : null}
  </section>;
}
