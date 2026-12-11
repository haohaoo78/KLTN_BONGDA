import { FormEvent, useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { UserProfilePublic, UserRole } from "@sfl/shared";
import {
  createStaffAccount,
  getUserById,
  getUserProfileHistory,
  listUsers,
  resendStaffActivation,
  updateUserAccount,
} from "../api/users";
import { getInstitutions, type Institution } from "../api/institutions";
import { ApiError } from "../api/client";
import { InstitutionSelector } from "./InstitutionSelector";
import { useDialog } from "./DialogProvider";
import { roleTitles } from "./accountNavigation";
import "./staff-account-management.css";

type StaffRole = "BTC" | "REFEREE";
type StatusFilter = "" | "pending" | "active" | "inactive" | "disabled";
type SortField = "fullName" | "email" | "createdAt";
type SortDirection = "asc" | "desc";

const directRoles: UserRole[] = ["ADMIN", "BTC", "REFEREE", "VIEWER"];
const applicationRoles: UserRole[] = ["TEAM_CAPTAIN", "PLAYER"];
const managedRoles = [...directRoles, ...applicationRoles];

const accountEditErrors: Record<string, string> = {
  EMAIL_VERIFICATION_REQUIRED: "Tài khoản cần xác minh email trước khi kích hoạt hoặc cấp quyền Trọng tài.",
  INSTITUTION_REQUIRED: "Hãy chọn trường phụ trách trước khi cấp quyền Ban tổ chức.",
  ROLE_APPLICATION_REQUIRED: "Quyền Đội trưởng và Cầu thủ cần hồ sơ được phê duyệt tại Duyệt yêu cầu.",
  LAST_ADMIN: "Hệ thống phải giữ ít nhất một Quản trị viên đang hoạt động và đã xác minh email.",
  LAST_BTC_ASSIGNMENT: "Hãy phân công Ban tổ chức khác cho trường trước khi thu hồi quyền hoặc chuyển trường.",
  SELF_ADMIN_CHANGE: "Không thể tự thu hồi quyền Quản trị viên hoặc khóa tài khoản của mình.",
};

const roleColors: Record<UserRole, { text: string; bg: string }> = {
  ADMIN: { text: "#0f5c6d", bg: "#dff7fb" },
  BTC: { text: "#7c2d12", bg: "#fde7d7" },
  TEAM_CAPTAIN: { text: "#14532d", bg: "#dcfce7" },
  PLAYER: { text: "#1d4ed8", bg: "#dbeafe" },
  REFEREE: { text: "#7c3aed", bg: "#ede9fe" },
  VIEWER: { text: "#4b5563", bg: "#f3f4f6" },
};

const statusColors = {
  active: { text: "#14532d", bg: "#dcfce7" },
  pending: { text: "#92400e", bg: "#fef3c7" },
  inactive: { text: "#991b1b", bg: "#fee2e2" },
  disabled: { text: "#4b5563", bg: "#e5e7eb" },
};

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN");
}

function getStatusMeta(account: UserProfilePublic) {
  if (account.accountStatus === "DISABLED") {
    return { label: "Đã vô hiệu hóa", key: "disabled" } as const;
  }
  if (account.accountStatus === "LOCKED") {
    return { label: "Bị khóa", key: "inactive" } as const;
  }
  if (!account.emailVerified) {
    return { label: "Chưa kích hoạt", key: "pending" } as const;
  }
  if (!account.isActive) {
    return { label: "Bị khóa", key: "inactive" } as const;
  }
  return { label: "Đang hoạt động", key: "active" } as const;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";
}

export function StaffAccountManager({ onOpenRoleApplications }: { onOpenRoleApplications: () => void }) {
  const { confirm, prompt } = useDialog();
  const [accounts, setAccounts] = useState<UserProfilePublic[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, active: 0, locked: 0, pending: 0, disabled: 0 });
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [offset, setOffset] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [searchInput, setSearchInput] = useState("");
  const [roleInput, setRoleInput] = useState<UserRole | "">("");
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [institutionInput, setInstitutionInput] = useState("");
  const [createdFromInput, setCreatedFromInput] = useState("");
  const [createdToInput, setCreatedToInput] = useState("");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    role: "" as UserRole | "",
    status: "" as StatusFilter,
    institutionId: "",
    createdFrom: "",
    createdTo: "",
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<UserProfilePublic | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<Array<{ id: number; changedAt: string; changes: Record<string, unknown> }>>([]);
  const [saveDraft, setSaveDraft] = useState<{
    fullName: string;
    phone: string;
    studentId: string;
    institutionId: string;
    roles: UserRole[];
    accountStatus: "ACTIVE" | "LOCKED" | "DISABLED";
    statusReason: string;
  } | null>(null);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  useEffect(() => {
    if (!createOpen && !detailOpen && !editingAccountId) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const dialog = document.querySelector<HTMLElement>(".account-dialog-backdrop [role=dialog]");
    dialog?.querySelector<HTMLElement>("input, button")?.focus();
    function keyboard(event:KeyboardEvent) {
      if(event.key === "Escape") { event.preventDefault(); if(busy)return; setCreateOpen(false); setDetailOpen(false); setSelectedAccount(null); setSelectedHistory([]); setEditingAccountId(null); setSaveDraft(null); }
      if(event.key !== "Tab" || !dialog)return;
      const controls = [...dialog.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]")].filter(element=>element.getClientRects().length>0);
      const first=controls[0],last=controls.at(-1);
      if(event.shiftKey && (document.activeElement===first || !dialog.contains(document.activeElement))) {event.preventDefault();last?.focus();}
      else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
    }
    document.addEventListener("keydown",keyboard);
    return ()=>{document.body.style.overflow=previousOverflow;document.removeEventListener("keydown",keyboard);previousFocus?.focus();};
  }, [createOpen, detailOpen, editingAccountId, busy]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("BTC");
  const [institutionId, setInstitutionId] = useState("");

  const displayAccounts = accounts;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.floor(offset / pageSize) + 1;

  const loadAccounts = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await listUsers({
        search: filters.search || undefined,
        role: (filters.role as UserRole) || undefined,
        status: (filters.status as "pending" | "active" | "inactive" | "disabled") || undefined,
        institutionId: filters.institutionId || undefined,
        createdFrom: filters.createdFrom || undefined,
        createdTo: filters.createdTo || undefined,
        sortBy: sortField,
        sortDirection,
        limit: pageSize,
        offset,
      });
      setAccounts(result.users);
      setTotal(result.pagination.total);
      setStats(result.statistics);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không tải được dữ liệu tài khoản.");
    } finally {
      setBusy(false);
    }
  }, [filters, offset, pageSize, sortDirection, sortField]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    let active = true;
    getInstitutions()
      .then(({ institutions: result }) => {
        if (active) setInstitutions(result);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Không tải được danh mục trường.");
      });
    return () => { active = false; };
  }, []);

  const activeFilterList = useMemo(() => {
    const list: string[] = [];
    if (filters.search) list.push(`Từ khóa: ${filters.search}`);
    if (filters.role) list.push(`Vai trò: ${roleTitles[filters.role]}`);
    if (filters.status) {
      const label = filters.status === "active" ? "Đang hoạt động" :
        filters.status === "pending" ? "Chưa xác minh" :
          filters.status === "disabled" ? "Đã vô hiệu hóa" : "Bị khóa";
      list.push(`Trạng thái: ${label}`);
    }
    if (filters.institutionId) {
      list.push(`Trường: ${institutions.find((item) => item.id === filters.institutionId)?.name ?? "Trường đã chọn"}`);
    }
    if (filters.createdFrom || filters.createdTo) {
      list.push(`Ngày tạo: ${filters.createdFrom || "đầu"} – ${filters.createdTo || "nay"}`);
    }
    return list;
  }, [filters, institutions]);
  const showFilterReset = activeFilterList.length>0 || filtersExpanded
    || Boolean(searchInput || roleInput || statusInput || institutionInput || createdFromInput || createdToInput);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createStaffAccount({
        email: email.trim(),
        fullName: fullName.trim(),
        role,
        institutionId: role === "BTC" ? institutionId : undefined,
      });
      setEmail("");
      setFullName("");
      setInstitutionId("");
      setCreateOpen(false);
      setNotice(`Đã tạo tài khoản ${role === "BTC" ? "Ban tổ chức" : "Trọng tài"} và gửi email kích hoạt.`);
      setOffset(0);
      setFilters({ search: "", role: "", status: "", institutionId: "", createdFrom: "", createdTo: "" });
      setSearchInput("");
      setRoleInput("");
      setStatusInput("");
      setInstitutionInput("");
      setCreatedFromInput("");
      setCreatedToInput("");
      void loadAccounts();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Không thể tạo tài khoản.");
    } finally {
      setBusy(false);
    }
  }

  async function openDetail(account: UserProfilePublic) {
    setDetailLoading(true);
    setDetailOpen(true);
    setError(null);
    try {
      const [userResult, historyResult] = await Promise.all([
        getUserById(account.userId),
        getUserProfileHistory(account.userId),
      ]);
      setSelectedAccount(userResult.user);
      setSelectedHistory(historyResult.history);
    } catch (viewError) {
      setSelectedAccount(null);
      setSelectedHistory([]);
      setError(viewError instanceof Error ? viewError.message : "Không thể mở thông tin tài khoản.");
    } finally {
      setDetailLoading(false);
    }
  }

  function openEdit(account: UserProfilePublic) {
    setEditError(null);
    setEditingAccountId(account.userId);
    setSaveDraft({
      fullName: account.fullName,
      phone: account.profileData?.phone ?? "",
      studentId: account.studentId ?? "",
      institutionId: account.institutionId ?? "",
      roles: [...account.roles],
      accountStatus: account.accountStatus ?? (account.isActive ? "ACTIVE" : "LOCKED"),
      statusReason: "",
    });
  }

  const editedAccount = accounts.find((account) => account.userId === editingAccountId);
  const assignedApplicationRoles = applicationRoles.filter(role => editedAccount?.roles.includes(role));
  const restorableApplicationRoles = applicationRoles.filter(role => !editedAccount?.roles.includes(role));

  function renderRoleOption(role: UserRole) {
    return <label key={role}>
      <input type="checkbox" checked={saveDraft?.roles.includes(role) ?? false} onChange={(event) => {
        const checked = event.target.checked;
        setSaveDraft(current => current ? {
          ...current,
          roles: checked ? [...current.roles, role] : current.roles.filter(candidate => candidate !== role),
        } : current);
      }} />
      <span>{roleTitles[role]}</span>
    </label>;
  }

  async function saveEditedAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingAccountId || !saveDraft) return;
    setEditError(null);
    const trimmedName = saveDraft.fullName.trim();
    if (!trimmedName) {
      setEditError("Họ tên không được để trống.");
      return;
    }
    if (!saveDraft.roles.length) {
      setEditError("Tài khoản phải có ít nhất một vai trò.");
      return;
    }
    if (saveDraft.roles.includes("BTC") && !saveDraft.institutionId) {
      setEditError(accountEditErrors.INSTITUTION_REQUIRED);
      return;
    }
    if (saveDraft.accountStatus !== "ACTIVE" && !saveDraft.statusReason.trim()) {
      setEditError("Cần ghi lý do khi khóa hoặc vô hiệu hóa tài khoản.");
      return;
    }
    const original = editedAccount;
    if (!original) {
      setEditError("Không còn thông tin tài khoản gốc để xác nhận thay đổi. Hãy mở lại tài khoản.");
      return;
    }
    const added = saveDraft.roles.filter(role => !original.roles.includes(role));
    const removed = original.roles.filter(role => !saveDraft.roles.includes(role));
    const statusChanged = original.accountStatus !== saveDraft.accountStatus;
    if (statusChanged || added.length || removed.length) {
      const changes = [
        added.length ? `Cấp quyền: ${added.map(role => roleTitles[role]).join(", ")}.` : "",
        removed.length ? `Thu hồi quyền: ${removed.map(role => roleTitles[role]).join(", ")}.` : "",
        statusChanged && saveDraft.accountStatus === "ACTIVE" ? "Mở khóa tài khoản, giữ nguyên trạng thái xác minh email." : "",
        statusChanged && saveDraft.accountStatus === "LOCKED" ? "Khóa tài khoản; người dùng không thể tiếp tục đăng nhập." : "",
        statusChanged && saveDraft.accountStatus === "DISABLED" ? "Vô hiệu hóa tài khoản; dữ liệu lịch sử được giữ lại." : "",
      ].filter(Boolean);
      if (!await confirm({ title: `Xác nhận thay đổi tài khoản ${original.fullName}?`, description: changes.join(" "), confirmLabel: "Xác nhận thay đổi",
        danger: removed.length > 0 || (statusChanged && saveDraft.accountStatus !== "ACTIVE") })) return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updateResult = await updateUserAccount(editingAccountId, {
        fullName: trimmedName,
        studentId: saveDraft.studentId || null,
        roles: saveDraft.roles,
        institutionId: saveDraft.institutionId || null,
        accountStatus: saveDraft.accountStatus,
        statusReason: saveDraft.statusReason.trim() || null,
        profileData: { phone: saveDraft.phone.trim() || null },
      });
      setNotice(updateResult.notificationWarning ?? "Đã lưu thay đổi tài khoản.");
      setEditingAccountId(null);
      setSaveDraft(null);
      if (offset === 0) await loadAccounts();
      else setOffset(0);
    } catch (updateError) {
      const reason = updateError instanceof ApiError && updateError.code ? accountEditErrors[updateError.code] : undefined;
      setEditError(reason ?? (updateError instanceof Error ? updateError.message : "Không thể lưu tài khoản."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleLock(account: UserProfilePublic) {
    if (account.accountStatus === "DISABLED") {
      setError("Tài khoản đã vô hiệu hóa. Hãy dùng quy trình khôi phục riêng nếu cần.");
      return;
    }
    const nextState = !account.isActive;
    if (nextState && !account.emailVerified) {
      setError("Không thể mở khóa: tài khoản chưa xác minh email.");
      return;
    }
    if (!await confirm({
      title: nextState ? `Mở khóa ${account.fullName}?` : `Khóa ${account.fullName}?`,
      description: nextState ? "Trạng thái xác minh email và vai trò sẽ được giữ nguyên." : "Các phiên đăng nhập hiện tại sẽ không còn hợp lệ ở lần kiểm tra tiếp theo.",
      confirmLabel: nextState ? "Mở khóa" : "Khóa tài khoản",
      danger: !nextState,
    })) return;
    const reason = nextState ? "" : await prompt({ title: "Lý do khóa tài khoản", description: `Ghi lý do để lưu vào lịch sử quản trị của ${account.email}.`, label: "Lý do", required: true, confirmLabel: "Tiếp tục" });
    if (reason === null) return;
    const trimmedReason = reason.trim();
    if (!nextState && !trimmedReason) {
      setError("Lý do khóa tài khoản là bắt buộc.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updateResult = await updateUserAccount(account.userId, {
        accountStatus: nextState ? "ACTIVE" : "LOCKED",
        statusReason: nextState ? null : trimmedReason,
      });
      setNotice(updateResult.notificationWarning ??
        (nextState ? `Đã mở khóa tài khoản ${account.email}.` : `Đã khóa tài khoản ${account.email}.`));
      setOffset(0);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Không thể cập nhật trạng thái tài khoản.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSoftDelete(account: UserProfilePublic) {
    if (!await confirm({ title: `Vô hiệu hóa ${account.fullName}?`, description: `Tài khoản ${account.email} sẽ không thể đăng nhập; dữ liệu lịch sử được giữ lại.`, confirmLabel: "Vô hiệu hóa", danger: true })) return;
    const reason = await prompt({ title: "Lý do vô hiệu hóa", description: "Lý do sẽ được lưu cùng lịch sử quản trị.", label: "Lý do", required: true, confirmLabel: "Tiếp tục" });
    if (reason === null) return;
    if (!reason.trim()) {
      setError("Lý do vô hiệu hóa là bắt buộc.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updateResult = await updateUserAccount(account.userId, {
        accountStatus: "DISABLED",
        statusReason: reason.trim(),
      });
      setNotice(updateResult.notificationWarning ??
        `Đã vô hiệu hóa tài khoản ${account.email}; dữ liệu lịch sử được giữ nguyên.`);
      setOffset(0);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Không thể vô hiệu hóa tài khoản.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResendActivation(account: UserProfilePublic) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await resendStaffActivation(account.userId);
      setNotice(result.message);
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Không thể gửi lại email kích hoạt.");
    } finally {
      setBusy(false);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createdFromInput && createdToInput && createdFromInput > createdToInput) {
      setError("Ngày bắt đầu không được sau ngày kết thúc.");
      return;
    }
    setFilters({
      search: searchInput.trim(), role: roleInput, status: statusInput,
      institutionId: institutionInput, createdFrom: createdFromInput, createdTo: createdToInput,
    });
    setOffset(0);
    setFiltersExpanded(false);
  }

  function toggleSort(field: SortField) {
    setSortField(field);
    setSortDirection(direction => sortField === field && direction === "asc" ? "desc" : "asc");
  }

  return (
    <section className="panel data-panel account-management" aria-label="Danh sách tài khoản">
      <div className="account-list-heading">
        <strong aria-live="polite">{activeFilterList.length ? `${total} / ${stats.total}` : stats.total} tài khoản</strong>
        <button className="primary-button" type="button" onClick={() => setCreateOpen(true)}>+ Tạo tài khoản</button>
      </div>

      <dl className="account-status-summary" aria-label="Tổng hợp trạng thái tài khoản">
        <div><dt>Đang hoạt động</dt><dd>{stats.active}</dd></div>
        <div><dt>Bị khóa</dt><dd>{stats.locked}</dd></div>
        <div><dt>Chưa kích hoạt</dt><dd>{stats.pending}</dd></div>
        <div><dt>Đã vô hiệu hóa</dt><dd>{stats.disabled}</dd></div>
      </dl>

      <form className="account-list-filters" role="search" aria-label="Lọc tài khoản" onSubmit={applyFilters}>
        <div className="account-quick-search">
          <label className="field">Tìm kiếm
            <input type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Họ tên, email hoặc MSSV / mã tài khoản" />
          </label>
          <button className="primary-button" type="submit">Lọc</button>
          <button className="button-secondary account-filters-toggle" type="button" aria-expanded={filtersExpanded}
            aria-controls="account-advanced-filters" onClick={() => setFiltersExpanded(open => !open)}>Bộ lọc</button>
        </div>
        <div className="account-advanced-filters" id="account-advanced-filters" data-expanded={filtersExpanded}>
          <label className="field">Vai trò
            <select value={roleInput} onChange={(event) => setRoleInput(event.target.value as UserRole | "")}>
              <option value="">Tất cả</option>
              {managedRoles.map((roleName) => <option value={roleName} key={roleName}>{roleTitles[roleName]}</option>)}
            </select>
          </label>
          <label className="field">Trạng thái
            <select value={statusInput} onChange={(event) => setStatusInput(event.target.value as StatusFilter)}>
              <option value="">Tất cả</option>
              <option value="active">Đang hoạt động</option>
              <option value="pending">Chưa kích hoạt</option>
              <option value="inactive">Bị khóa</option>
              <option value="disabled">Đã vô hiệu hóa</option>
            </select>
          </label>
          <label className="field">Trường học
            <select value={institutionInput} onChange={(event) => setInstitutionInput(event.target.value)}>
              <option value="">Tất cả trường</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>{institution.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Tạo từ ngày
            <input type="date" value={createdFromInput} onChange={(event) => setCreatedFromInput(event.target.value)} />
          </label>
          <label className="field">Đến ngày
            <input type="date" value={createdToInput} onChange={(event) => setCreatedToInput(event.target.value)} />
          </label>
          <div className="account-mobile-sort" aria-label="Sắp xếp danh sách">
            <button type="button" className="text-button" onClick={() => toggleSort("fullName")}>Tên {sortField==="fullName"&&(sortDirection==="asc"?"↑":"↓")}</button>
            <button type="button" className="text-button" onClick={() => toggleSort("createdAt")}>Ngày tạo {sortField==="createdAt"&&(sortDirection==="asc"?"↑":"↓")}</button>
          </div>
        </div>

        <div className="account-active-filters" data-active={showFilterReset}>
          {activeFilterList.map(item=><span key={item}>{item}</span>)}
          <button className="text-button" type="button" onClick={() => {
            setSearchInput(""); setRoleInput(""); setStatusInput(""); setInstitutionInput("");
            setCreatedFromInput(""); setCreatedToInput("");
            setFilters({ search: "", role: "", status: "", institutionId: "", createdFrom: "", createdTo: "" });
            setOffset(0);
          }}>Đặt lại</button>
        </div>
      </form>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {notice ? <p className="form-help" role="status">{notice}</p> : null}

      {busy && !accounts.length ? <p role="status">Đang tải dữ liệu…</p> : !displayAccounts.length ? (
        <div className="empty-state"><h3>Không tìm thấy tài khoản</h3><p>Thay đổi bộ lọc hoặc tạo tài khoản mới.</p></div>
      ) : (
        <div className="account-table-wrap" aria-busy={busy}>
          <table className="staff-account-table" role="table" aria-label="Danh sách tài khoản">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader" aria-sort={sortField === "fullName" ? (sortDirection === "asc" ? "ascending" : "descending") : undefined}>
                  <button className="account-sort-button" type="button" onClick={()=>toggleSort("fullName")}>Tài khoản {sortField === "fullName" ? (sortDirection === "asc" ? "↑" : "↓") : ""}</button>
                </th>
                <th scope="col" role="columnheader">Trường</th>
                <th scope="col" role="columnheader">Vai trò</th>
                <th scope="col" role="columnheader" aria-sort={sortField === "createdAt" ? (sortDirection === "asc" ? "ascending" : "descending") : undefined}>
                  <button className="account-sort-button" type="button" onClick={()=>toggleSort("createdAt")}>Ngày tạo {sortField === "createdAt" ? (sortDirection === "asc" ? "↑" : "↓") : ""}</button>
                </th>
                <th scope="col" role="columnheader">Trạng thái</th>
                <th scope="col" role="columnheader">Thao tác</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {displayAccounts.map(account => {
                const status = getStatusMeta(account);
                const canChangeStatus = account.accountStatus !== "DISABLED";
                const canResend = !account.emailVerified && (account.roles.includes("BTC") || account.roles.includes("REFEREE"));
                return (
                  <tr key={account.userId} role="row">
                    <td className="account-identity-cell" role="cell">
                      <div className="account-row-identity">
                        <span className="account-initials" aria-hidden="true">{getInitials(account.fullName)}</span>
                        <div>
                          <strong>{account.fullName}</strong>
                          <small className="account-email">{account.email}</small>
                          {account.studentId&&<small className="account-student-id">Định danh: {account.studentId}</small>}
                        </div>
                      </div>
                    </td>
                    <td className="account-school-cell" role="cell"><span className="account-cell-label">Trường</span>{institutions.find(item=>item.id===account.institutionId)?.name??"—"}</td>
                    <td className="account-roles-cell" role="cell">
                      <span className="account-cell-label">Vai trò</span>
                      <div className="account-row-roles">
                        {account.roles.length ? account.roles.map((roleName) => (
                          <span key={roleName} className="account-row-badge" style={{color:roleColors[roleName].text,background:roleColors[roleName].bg}}>
                            {roleTitles[roleName]}
                          </span>
                        )) : <span style={{ color: "#5d6d68" }}>—</span>}
                      </div>
                    </td>
                    <td className="account-date-cell" role="cell"><span className="account-cell-label">Ngày tạo</span>{formatDate(account.createdAt)}</td>
                    <td className="account-state-cell" role="cell">
                      <span className="account-row-badge" style={{color:statusColors[status.key].text,background:statusColors[status.key].bg}}>
                        {status.label}
                      </span>
                    </td>
                    <td className="account-actions-cell" role="cell">
                      <div className="account-row-actions">
                        <button className="text-button" type="button" onClick={() => void openDetail(account)}>Xem</button>
                        <button className="text-button" type="button" onClick={() => openEdit(account)}>Sửa</button>
                        {(canChangeStatus||canResend)&&<details className="account-more-actions">
                          <summary>Thêm</summary>
                          <div>
                            {canChangeStatus&&<button className="text-button" type="button" onClick={()=>void handleToggleLock(account)}>{account.isActive?"Khóa":"Mở khóa"}</button>}
                            {canChangeStatus&&<button className="text-button danger-text-button" type="button" onClick={()=>void handleSoftDelete(account)}>Vô hiệu hóa</button>}
                            {canResend&&<button className="text-button" type="button" onClick={()=>void handleResendActivation(account)}>Gửi lại email kích hoạt</button>}
                          </div>
                        </details>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>Hiển thị</span>
          <select aria-label="Số tài khoản mỗi trang" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setOffset(0); }}>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span>mỗi trang</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="text-button" type="button" disabled={offset === 0} onClick={() => setOffset((value) => Math.max(0, value - pageSize))}>Trước</button>
          <span>{currentPage}/{totalPages}</span>
          <button className="text-button" type="button" disabled={offset + pageSize >= total} onClick={() => setOffset((value) => value + pageSize)}>Sau</button>
        </div>
      </div>

      {createOpen ? (
        <div className="account-dialog-backdrop" style={overlayStyle} onClick={() => setCreateOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Tạo tài khoản" style={drawerStyle} onClick={(event) => event.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Tạo tài khoản</h3>
              <button className="text-button" type="button" onClick={() => setCreateOpen(false)}>Đóng</button>
            </div>
            <form className="form-grid" onSubmit={(event) => void handleCreate(event)}>
              <label className="field">Họ và tên<input value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label>
              <label className="field">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
              <label className="field">Vai trò<select value={role} onChange={(event) => { setRole(event.target.value as StaffRole); setInstitutionId(""); }}>
                <option value="BTC">Ban tổ chức (BTC)</option>
                <option value="REFEREE">Trọng tài</option>
              </select></label>
              {role === "BTC" ? <InstitutionSelector label="Trường phụ trách" value={institutionId} onChange={setInstitutionId} required /> : null}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button className="text-button" type="button" onClick={() => setCreateOpen(false)}>Hủy</button>
                <button className="primary-button" type="submit" disabled={busy}>{busy ? "Đang xử lý..." : "Tạo tài khoản"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editingAccountId && saveDraft ? (
        <div className="account-dialog-backdrop" style={overlayStyle} onClick={() => { setEditingAccountId(null); setSaveDraft(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Chỉnh sửa tài khoản" className="account-edit-dialog" style={drawerStyle} onClick={(event) => event.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Chỉnh sửa tài khoản</h3>
              <button className="text-button" type="button" onClick={() => { setEditingAccountId(null); setSaveDraft(null); }}>Đóng</button>
            </div>
            <form className="form-grid account-edit-form" onSubmit={(event) => void saveEditedAccount(event)}>
              <label className="field">Họ tên<input value={saveDraft.fullName} onChange={(event) => setSaveDraft((current) => current ? { ...current, fullName: event.target.value } : current)} required /></label>
              <label className="field">Số điện thoại<input value={saveDraft.phone} onChange={(event) => setSaveDraft((current) => current ? { ...current, phone: event.target.value } : current)} /></label>
              <label className="field">MSSV / Mã định danh<input value={saveDraft.studentId} onChange={(event) => setSaveDraft((current) => current ? { ...current, studentId: event.target.value } : current)} /></label>
              <InstitutionSelector
                label="Trường học / phạm vi BTC"
                value={saveDraft.institutionId}
                onChange={(value) => setSaveDraft((current) => current ? { ...current, institutionId: value } : current)}
                required={saveDraft.roles.includes("BTC")}
              />
              <fieldset className="account-edit-roles">
                <legend>Vai trò cấp trực tiếp</legend>
                <div className="account-role-options">{directRoles.map(renderRoleOption)}</div>
              </fieldset>
              <fieldset className="account-edit-roles account-application-roles">
                <legend>Đội trưởng và Cầu thủ</legend>
                <p className="form-help">
                  Muốn cấp lần đầu, hãy duyệt hồ sơ đăng ký của tài khoản.{" "}
                  <button className="text-button" type="button" onClick={onOpenRoleApplications}>Mở Duyệt yêu cầu →</button>
                </p>
                {assignedApplicationRoles.length > 0 && (
                  <div className="account-role-options">{assignedApplicationRoles.map(renderRoleOption)}</div>
                )}
                {restorableApplicationRoles.length > 0 && (
                  <details className="account-role-restore">
                    <summary>Khôi phục quyền đã được duyệt</summary>
                    <p className="form-help">Chỉ dùng khi tài khoản từng được duyệt vai trò này và quyền đã bị gỡ.</p>
                    <div className="account-role-options">{restorableApplicationRoles.map(renderRoleOption)}</div>
                  </details>
                )}
              </fieldset>
              <label className="field">Trạng thái tài khoản
                <select value={saveDraft.accountStatus} onChange={(event) => setSaveDraft((current) => current ? { ...current, accountStatus: event.target.value as "ACTIVE" | "LOCKED" | "DISABLED" } : current)}>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="LOCKED">Bị khóa</option>
                  <option value="DISABLED">Đã vô hiệu hóa</option>
                </select>
              </label>
              {saveDraft.accountStatus !== "ACTIVE" ? (
                <label className="field field-wide">Lý do khóa / vô hiệu hóa
                  <textarea value={saveDraft.statusReason} maxLength={500} required onChange={(event) => setSaveDraft((current) => current ? { ...current, statusReason: event.target.value } : current)} />
                </label>
              ) : null}
              {editError ? <p className="form-error field-wide" role="alert">{editError}</p> : null}
              <div className="account-edit-footer">
                <button className="text-button" type="button" onClick={() => { setEditingAccountId(null); setSaveDraft(null); }}>Hủy</button>
                <button className="primary-button" type="submit" disabled={busy}>{busy ? "Đang lưu..." : "Lưu thay đổi"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {detailOpen && selectedAccount ? (
        <div className="account-dialog-backdrop" style={overlayStyle} onClick={() => { setDetailOpen(false); setSelectedAccount(null); setSelectedHistory([]); }}>
          <div role="dialog" aria-modal="true" aria-label="Thông tin chi tiết tài khoản" style={{ ...drawerStyle, width: "min(720px, calc(100vw - 28px))" }} onClick={(event) => event.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 14 }}>
              <div>
                <div className="eyebrow">THÔNG TIN CHI TIẾT</div>
                <h3 style={{ margin: 0 }}>{selectedAccount.fullName}</h3>
              </div>
              <button className="text-button" type="button" onClick={() => { setDetailOpen(false); setSelectedAccount(null); setSelectedHistory([]); }}>Đóng</button>
            </div>

            {detailLoading ? <p>Đang tải thông tin...</p> : (
              <div style={{ display: "grid", gap: 18 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                  <div style={infoCardStyle}><strong>Email</strong><span>{selectedAccount.email}</span></div>
                  <div style={infoCardStyle}><strong>Trạng thái xác minh</strong><span>{selectedAccount.emailVerified ? "Đã xác minh" : "Chưa xác minh"}</span></div>
                  <div style={infoCardStyle}><strong>Số điện thoại</strong><span>{selectedAccount.profileData?.phone ?? "—"}</span></div>
                  <div style={infoCardStyle}><strong>MSSV / định danh</strong><span>{selectedAccount.studentId ?? "—"}</span></div>
                  <div style={infoCardStyle}><strong>Trường</strong><span>{institutions.find((item) => item.id === selectedAccount.institutionId)?.name ?? "—"}</span></div>
                  <div style={infoCardStyle}><strong>Trạng thái</strong><span>{getStatusMeta(selectedAccount).label}</span></div>
                  <div style={infoCardStyle}><strong>Vai trò</strong><span>{selectedAccount.roles.map(role=>roleTitles[role]).join(", ") || "—"}</span></div>
                  <div style={infoCardStyle}><strong>Ngày tạo</strong><span>{formatDate(selectedAccount.createdAt)}</span></div>
                  <div style={infoCardStyle}><strong>Cập nhật gần nhất</strong><span>{formatDate(selectedAccount.updatedAt)}</span></div>
                </div>

                <div>
                  <h4 style={{ margin: "0 0 10px" }}>Lịch sử thay đổi</h4>
                  {selectedHistory.length ? (
                    <div style={{ display: "grid", gap: 8 }}>
                      {selectedHistory.map((entry) => (
                        <div key={entry.id} style={{ border: "1px solid #e2e8e8", borderRadius: 10, background: "#f8faf9", padding: 10 }}>
                          <div style={{ fontWeight: 600 }}>{new Date(entry.changedAt).toLocaleString("vi-VN")}</div>
                          <pre style={{ margin: "8px 0 0", whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{JSON.stringify(entry.changes, null, 2)}</pre>
                        </div>
                      ))}
                    </div>
                  ) : <p style={{ margin: 0, color: "#5f6d68" }}>Chưa có lịch sử thay đổi.</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}

const overlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(20, 26, 25, 0.46)",
  display: "grid",
  placeItems: "center",
  zIndex: 1200,
};

const drawerStyle: CSSProperties = {
  width: "min(640px, calc(100vw - 28px))",
  maxHeight: "86vh",
  overflowY: "auto",
  background: "#fff",
  borderRadius: 18,
  padding: 20,
  boxShadow: "0 12px 40px rgba(20, 20, 20, 0.15)",
};

const infoCardStyle: CSSProperties = {
  border: "1px solid #e4efe9",
  borderRadius: 6,
  background: "#f8faf9",
  padding: 10,
  display: "grid",
  gap: 4,
};
