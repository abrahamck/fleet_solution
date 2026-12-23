import type { ReactNode } from 'react';
import { BaseDialog } from './BaseDialog';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string | ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isSubmitting?: boolean;
  errorMessage?: string | null;
  zIndexLevel?: 1 | 2;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog built on BaseDialog.
 * Surfaces server errors (such as 409 Conflict for Invariant I-005)
 * inside a prominent role="alert" banner without dismissing the dialog.
 */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isSubmitting = false,
  errorMessage = null,
  zIndexLevel = 1,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const iconClass =
    variant === 'danger'
      ? 'bi bi-exclamation-triangle-fill text-danger'
      : 'bi bi-question-circle-fill';

  const confirmButtonClass =
    variant === 'danger' ? 'btn btn-danger' : 'btn btn-primary';

  return (
    <BaseDialog
      isOpen={isOpen}
      title={title}
      iconClass={iconClass}
      size="md"
      isSubmitting={isSubmitting}
      zIndexLevel={zIndexLevel}
      onClose={onCancel}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary px-4 py-2"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${confirmButtonClass} px-4 py-2 d-inline-flex align-items-center gap-2`}
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span
                className="spinner-border spinner-border-sm"
                role="status"
                aria-hidden="true"
              />
            ) : null}
            <span>{confirmLabel}</span>
          </button>
        </>
      }
    >
      {errorMessage ? (
        <div
          className="alert alert-modern alert-modern-danger mb-3 animate-fade-in"
          role="alert"
        >
          <i className="bi bi-exclamation-triangle-fill fs-5" aria-hidden="true" />
          <div>{errorMessage}</div>
        </div>
      ) : null}

      {typeof message === 'string' ? (
        <p className="mb-0 text-dark">{message}</p>
      ) : (
        <div>{message}</div>
      )}
    </BaseDialog>
  );
}
