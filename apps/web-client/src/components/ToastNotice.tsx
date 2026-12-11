import { useEffect, useRef } from "react";

type Props = {
  error: string | null;
  notice: string | null;
  warning?: boolean;
  onDismiss: () => void;
};

export function ToastNotice({ error, notice, warning = false, onDismiss }: Props) {
  const message = error ?? notice;
  const isError = Boolean(error);
  const dismissRef = useRef(onDismiss);

  useEffect(() => { dismissRef.current = onDismiss; }, [onDismiss]);

  useEffect(() => {
    if (!message || isError || warning) return;
    const timer = window.setTimeout(() => dismissRef.current(), 3800);
    return () => window.clearTimeout(timer);
  }, [isError, message, warning]);

  if (!message) return null;
  return (
    <div className={`toast-notice ${isError ? "toast-error" : warning ? "toast-warning" : "toast-success"}`} role={isError ? "alert" : "status"} aria-live={isError ? "assertive" : "polite"}>
      <span className="toast-icon" aria-hidden="true">{isError || warning ? "!" : "✓"}</span>
      <span className="toast-copy"><strong>{isError ? "Không thể hoàn tất" : warning ? "Cần gửi lại email" : "Thao tác thành công"}</strong><span>{message}</span></span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Đóng thông báo">×</button>
    </div>
  );
}
