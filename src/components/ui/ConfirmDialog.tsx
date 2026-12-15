import { Modal } from "./Modal";
import { Button } from "./Button";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  error?: string;
  variant?: "danger" | "primary";
  secondaryConfirmLabel?: string;
  onSecondaryConfirm?: () => void;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "O'chirish",
  cancelLabel = "Bekor qilish",
  loading = false,
  error,
  variant = "danger",
  secondaryConfirmLabel,
  onSecondaryConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      disableClose={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          {secondaryConfirmLabel && onSecondaryConfirm ? (
            <Button
              variant="danger"
              onClick={onSecondaryConfirm}
              disabled={loading}
            >
              {loading ? "Bajarilmoqda..." : secondaryConfirmLabel}
            </Button>
          ) : (
            <Button
              variant={variant === "danger" ? "danger" : "primary"}
              onClick={onConfirm}
              disabled={loading}
            >
              {loading ? "Bajarilmoqda..." : confirmLabel}
            </Button>
          )}
        </>
      }
    >
      <p className="text-sm leading-6 text-[#475569]">{message}</p>
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      )}
    </Modal>
  );
}
