"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Info } from "lucide-react";

export type ConfirmOptions = {
  title: string;
  message: ReactNode;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "neutral";
  busyLabel?: string;
};

type PendingConfirm = ConfirmOptions & {
  resolve: (value: boolean) => void;
};

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error("useConfirm must be used within ConfirmProvider");
  }
  return confirm;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...options, resolve });
    });
  }, []);

  const close = useCallback((value: boolean) => {
    setPending((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {mounted && pending ? (
        <ConfirmDialog
          open
          title={pending.title}
          message={pending.message}
          detail={pending.detail}
          confirmLabel={pending.confirmLabel}
          cancelLabel={pending.cancelLabel}
          tone={pending.tone}
          busyLabel={pending.busyLabel}
          onCancel={() => close(false)}
          onConfirm={() => close(true)}
        />
      ) : null}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  open,
  title,
  message,
  detail,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  busyLabel = "Working…",
  onCancel,
  onConfirm,
}: ConfirmOptions & {
  open: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const isDanger = tone === "danger";
  const Icon = isDanger ? AlertTriangle : Info;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTarget = isDanger ? cancelRef.current : confirmRef.current;
    focusTarget?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onCancel, isDanger]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="confirm-scrim" role="presentation">
      <button
        type="button"
        className="confirm-scrim-hit"
        aria-label="Dismiss dialog"
        disabled={busy}
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={detail ? "confirm-dialog-body confirm-dialog-detail" : "confirm-dialog-body"}
        className={`confirm-panel confirm-pop ${isDanger ? "confirm-panel-danger" : "confirm-panel-neutral"}`}
      >
        <span className="confirm-accent" aria-hidden />
        <div className={`confirm-icon ${isDanger ? "confirm-icon-danger" : "confirm-icon-neutral"}`} aria-hidden>
          <Icon size={22} strokeWidth={1.75} />
        </div>
        <div className="confirm-copy">
          <p id="confirm-dialog-title" className="confirm-title">
            {title}
          </p>
          <div id="confirm-dialog-body" className="confirm-message">
            {message}
          </div>
          {detail ? (
            <p id="confirm-dialog-detail" className="confirm-detail">
              {detail}
            </p>
          ) : null}
        </div>
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="btn-ghost w-full sm:w-auto" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`w-full sm:w-auto ${isDanger ? "btn-stamp" : "btn-ink"}`}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export const DELETE_FILE_DETAIL =
  "This removes the stored file plus any OCR results, briefs, chat history, and practice sets tied to it.";
