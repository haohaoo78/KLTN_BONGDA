export const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";
export const NOTIFICATION_REALTIME_EVENT = "sfl:notification-created";

type ApiErrorBody = {
  error?: {
    message?: string;
    code?: string;
    details?: Record<string, unknown>;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, message: string, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const AuthApiError = ApiError;

function friendlyApiMessage(status: number, code: string | undefined, message: string, details?: Record<string, unknown>): string {
  if (code === "INVALID_CREDENTIALS") return "Email hoặc mật khẩu không chính xác.";
  if (code === "EMAIL_NOT_VERIFIED") return "Email chưa được xác minh. Hãy kiểm tra hộp thư của bạn.";
  if (code === "EMAIL_EXISTS" || code === "EMAIL_ALREADY_EXISTS") return "Email này đã được dùng. Hãy sử dụng tài khoản hiện có hoặc nhập email khác.";
  if (code === "BTC_ASSIGNMENT_REQUIRED") return "Trường cần ít nhất một BTC đã xác minh email và đang hoạt động trước khi kích hoạt.";
  if (code === "LAST_BTC_ASSIGNMENT") return "Đây là BTC hoạt động cuối cùng của trường. Hãy phân công BTC đã xác minh khác hoặc tạm khóa trường trước.";
  if (code === "INVALID_INSTITUTION_TYPE") return "Chỉ có thể phân công BTC cho trường đại học hoặc cao đẳng.";
  if (code === "TEAM_ROSTER_FULL") return "CLB đã đủ số thành viên tối đa nên chưa thể chấp thuận. Bạn vẫn có thể giữ yêu cầu ở trạng thái chờ hoặc từ chối kèm lý do.";
  if (code === "TEAM_NOT_ACCEPTING_MEMBERS") return "CLB vừa đủ thành viên nên không nhận yêu cầu mới. Vui lòng chọn CLB khác còn chỗ.";
  if (code === "PLAYER_ALREADY_IN_TEAM") return "Cầu thủ đã là thành viên của một CLB. Cầu thủ cần rời CLB hiện tại trước khi gia nhập CLB khác.";
  if (code === "REQUEST_ALREADY_REVIEWED") return "Yêu cầu không còn chờ xử lý. Tải lại hồ sơ để xem trạng thái mới nhất.";
  if (code === "TEAM_INACTIVE") return "CLB chưa hoạt động hoặc đã ngừng hoạt động nên không thể nhận thành viên.";
  if (status === 0) return "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.";
  if (status === 401) return "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.";
  if ((code?.startsWith("DEMO_RUNTIME_") || code === "DEMO_CLOCK_ACTIVE") && message) return message;
  if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
  if (status === 404) return "Không tìm thấy dữ liệu yêu cầu.";
  if (status === 408 || status === 429) return "Yêu cầu đang bận hoặc quá thời gian. Vui lòng thử lại sau.";
  if (code === "EMAIL_DELIVERY_DISABLED" && message) return message;
  if (code === "WITHDRAWAL_LOCAL_SYNC_PENDING") return "Quyết định đang chờ cập nhật hồ sơ và roster. Hãy quay lại yêu cầu và chọn Tiếp tục áp dụng quyết định; không cần gửi yêu cầu mới.";
  if (status >= 500) return "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.";
  if (code === "VALIDATION_ERROR") return "Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại các trường.";
  if (code === "TEAM_TOURNAMENT_DATE_CONFLICT") return "Không thể duyệt đội: đội này đã được duyệt ở một giải khác có lịch thi đấu trùng.";
  if (code === "TOURNAMENT_TEAM_LIMIT_REACHED") return "Đã đủ số đội tối đa được duyệt cho giải này.";
  if (code === "INSTITUTION_TEAM_LIMIT_REACHED") return "Trường của đội đã đủ chỉ tiêu được duyệt trong giải này.";
  if (code === "REGISTRATION_NOT_PENDING" || code === "REGISTRATION_ALREADY_DECIDED" || code === "REGISTRATION_DECISION_CONFLICT") {
    return "Hồ sơ đã được cập nhật bởi thao tác khác. Hãy tải lại danh sách và kiểm tra trạng thái trước khi quyết định tiếp.";
  }
  if (code === "REGISTRATION_DECISION_SYNC_PENDING") return "Quyết định đang được đồng bộ. Hãy tải lại danh sách sau ít phút.";
  if (code === "REGISTRATION_ROSTER_REQUIRED") return "Đội chưa gửi roster cho giải nên chưa thể duyệt hồ sơ.";
  if (code === "WITHDRAWAL_REQUIRES_COMPETITION_CHANGE_WORKFLOW") return "Không thể chấp thuận rút đội ở giai đoạn hiện tại vì có thể ảnh hưởng đến bốc thăm, bảng đấu hoặc lịch thi đấu. Bạn có thể từ chối yêu cầu và ghi rõ lý do.";
  if (code === "MINIMUM_TEAMS_NOT_MET") {
    const { remainingApprovedTeams, minimumTeams } = details ?? {};
    if (typeof remainingApprovedTeams === "number" && typeof minimumTeams === "number") {
      return `Nếu rút đội này, giải còn ${remainingApprovedTeams} đội đã duyệt; điều lệ yêu cầu tối thiểu ${minimumTeams} đội. Bạn có thể từ chối yêu cầu và ghi rõ lý do.`;
    }
    return "Không thể chấp thuận rút đội vì số đội còn lại sẽ thấp hơn mức tối thiểu của giải. Bạn có thể từ chối yêu cầu và ghi rõ lý do.";
  }
  if (code === "REGISTRATION_SCHOOL_REQUIRED") return "Hồ sơ chưa liên kết với trường nên không thể chấp thuận rút đội.";
  if (code === "WITHDRAWAL_REQUEST_ALREADY_DECIDED" || code === "WITHDRAWAL_REQUEST_NOT_PROCESSING") {
    return "Yêu cầu đã được xử lý hoặc đang áp dụng một quyết định khác. Hãy tải lại để xem trạng thái mới nhất.";
  }
  if (code === "COMPLAINT_WINDOW_CLOSED") return "Đã hết thời hạn khiếu nại theo điều lệ áp dụng cho trận này.";
  if (code === "APPEAL_WINDOW_CLOSED") return "Chưa có quyết định được công bố hoặc đã hết thời hạn kháng nghị theo điều lệ.";
  if (code === "APPEAL_ALREADY_SUBMITTED") return "Hồ sơ đã có kháng nghị. Hãy tải lại để theo dõi quyết định của BTC.";
  if (code === "COMPLAINT_ALREADY_DECIDED") return "BTC đã ban hành quyết định cho hồ sơ này. Hãy tải lại để xem kết quả.";
  if ((code?.startsWith("COMPLAINT_") || code === "APPEAL_INVALID") && message) return message;
  // Keep the authoritative scheduling reason (fixture, lock, resource or constraint)
  // instead of labelling every business rejection as a stale-data conflict.
  if (code && (code.startsWith("SCHEDULE_") || code.startsWith("PUBLISHED_SCHEDULE_")
    || ["OFFICIAL_VENUE_REQUIRED", "OFFICIAL_FIXTURE_REQUIRED", "PUBLISHED_FIXTURES_REQUIRED", "STALE_OFFICIAL_DIAGRAM", "VENUE_CONFLICT", "VENUE_UNAVAILABLE", "VENUE_NOT_ACTIVE"].includes(code))) {
    return message || "Lịch chưa đáp ứng điều kiện nghiệp vụ. Kiểm tra sân, thời gian và các trận liên quan.";
  }
  if (code && (code.startsWith("SQUAD_") || code.startsWith("REFEREE_") || code.startsWith("MATCH_RULES_") || code.startsWith("MATCH_OPERATION_") || code.startsWith("MATCH_LINEUPS_") || code.startsWith("MATCH_KICKOFF_") || code.startsWith("RULES_") || ["INVALID_OPERATION_RULES", "LAW_REFERENCE_REQUIRED", "EXTRA_TIME_NOT_ALLOWED", "EXTRA_TIME_REQUIRED", "SHOOTOUT_NOT_ALLOWED", "FINAL_AUTHORITY_REQUIRED", "PUBLISHED_SCHEDULE_REQUIRED", "PUBLISHED_REFEREE_ASSIGNMENT_REQUIRED"].includes(code)) && message) return message;
  if ((code?.startsWith("REPORT_") || code?.startsWith("DISCIPLINE_") || code?.startsWith("STANDINGS_") || code?.startsWith("CORRECTION_") || code?.startsWith("GROUP_") || code?.startsWith("HEAD_TO_HEAD_") || code?.startsWith("FAIR_PLAY_") || code?.startsWith("QUALIFICATION_")) && message) return message;
  // An invalid event chain is a business-rule rejection, not a stale version.
  if ((code === "EVENT_CHAIN_INVALID" || code === "EVENT_PERIOD_EXPIRED") && message) return message;
  if (status === 409) return "Dữ liệu đã thay đổi hoặc bị xung đột. Hãy tải lại rồi thử lại.";
  return message || "Không thể hoàn tất yêu cầu. Vui lòng thử lại.";
}

async function parseJson<T>(res: Response): Promise<T | undefined> {
  const text = await res.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    if (!res.ok) return undefined;
    throw new ApiError(502, friendlyApiMessage(502, "INVALID_SERVER_RESPONSE", ""), "INVALID_SERVER_RESPONSE");
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, friendlyApiMessage(0, "NETWORK_ERROR", ""), "NETWORK_ERROR");
  }

  if (!res.ok) {
    const body = await parseJson<ApiErrorBody>(res.clone());
    throw new ApiError(
      res.status,
      friendlyApiMessage(res.status, body?.error?.code, body?.error?.message ?? res.statusText, body?.error?.details),
      body?.error?.code,
      body?.error?.details,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await parseJson<T>(res)) as T;
}
