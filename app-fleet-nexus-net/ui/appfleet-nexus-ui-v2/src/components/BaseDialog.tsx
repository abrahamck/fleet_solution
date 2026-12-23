import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from 'react';

export interface BaseDialogProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  iconClass?: string;
  size?: 'md' | 'lg' | 'xl';
  isSubmitting?: boolean;
  zIndexLevel?: 1 | 2;
  onClose: () => void;
  headerExtra?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

interface DialogStackEntry {
  id: string;
  zIndexLevel: 1 | 2;
  order: number;
}

const openDialogStack: DialogStackEntry[] = [];
let nextDialogOrder = 1;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function pushDialogToStack(id: string, zIndexLevel: 1 | 2): void {
  const existingIndex = openDialogStack.findIndex((entry) => entry.id === id);
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1);
  }
  openDialogStack.push({ id, zIndexLevel, order: nextDialogOrder });
  nextDialogOrder += 1;

  if (typeof document !== 'undefined') {
    document.body.classList.add('modal-open');
  }
}

function removeDialogFromStack(id: string): void {
  const existingIndex = openDialogStack.findIndex((entry) => entry.id === id);
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1);
  }

  if (typeof document !== 'undefined' && openDialogStack.length === 0) {
    document.body.classList.remove('modal-open');
  }
}

function isTopmostDialog(id: string): boolean {
  if (openDialogStack.length === 0) {
    return false;
  }

  let topmost = openDialogStack[0];
  for (let i = 1; i < openDialogStack.length; i += 1) {
    const candidate = openDialogStack[i];
    if (
      candidate.zIndexLevel > topmost.zIndexLevel ||
      (candidate.zIndexLevel === topmost.zIndexLevel &&
        candidate.order > topmost.order)
    ) {
      topmost = candidate;
    }
  }

  return topmost.id === id;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
  return Array.from(nodes).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      el.tabIndex >= 0,
  );
}

/**
 * Accessible APG Modal Dialog composite supporting 2-level dialog stacking
 * (M4-002 + INV-006), topmost-only Tab focus trapping, Escape handling,
 * body scroll lock, and trigger focus restoration.
 */
export function BaseDialog({
  isOpen,
  title,
  subtitle,
  iconClass,
  size = 'lg',
  isSubmitting = false,
  zIndexLevel = 1,
  onClose,
  headerExtra,
  footer,
  children,
}: BaseDialogProps) {
  const dialogId = useId();
  const titleId = `${dialogId}-title`;
  const subtitleId = `${dialogId}-subtitle`;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const isSubmittingRef = useRef(isSubmitting);

  onCloseRef.current = onClose;
  isSubmittingRef.current = isSubmitting;

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    pushDialogToStack(dialogId, zIndexLevel);

    const dialogEl = dialogRef.current;
    if (dialogEl && isTopmostDialog(dialogId)) {
      const focusables = getFocusableElements(dialogEl);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        dialogEl.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(dialogId)) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!isSubmittingRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (event.key === 'Tab') {
        const currentDialog = dialogRef.current;
        if (!currentDialog) {
          return;
        }

        const focusables = getFocusableElements(currentDialog);
        if (focusables.length === 0) {
          event.preventDefault();
          currentDialog.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;

        if (!active || !currentDialog.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey) {
          if (active === first || active === currentDialog) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      removeDialogFromStack(dialogId);

      const previousTarget = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (previousTarget && previousTarget.isConnected) {
        previousTarget.focus();
      }
    };
  }, [isOpen, dialogId, zIndexLevel]);

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <div
        className={`modal-backdrop-fade modal-backdrop-level-${zIndexLevel}`}
        aria-hidden="true"
      />
      <div
        className={`modal-wrapper animate-fade-in modal-dialog-level-${zIndexLevel}`}
      >
        <div
          ref={dialogRef}
          className={`modal-dialog-custom modal-size-${size}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={subtitle ? subtitleId : undefined}
          tabIndex={-1}
        >
          <div className="modal-content-custom">
            <div className="modal-header-custom">
              <div className="d-flex align-items-center">
                {iconClass ? (
                  <div className="modal-header-icon-box" aria-hidden="true">
                    <i className={iconClass} />
                  </div>
                ) : null}
                <div>
                  <h2 id={titleId} className="modal-title-custom">
                    {title}
                  </h2>
                  {subtitle ? (
                    <p id={subtitleId} className="modal-subtitle-custom">
                      {subtitle}
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                className="btn-close-custom"
                onClick={onClose}
                aria-label="Close"
                disabled={isSubmitting}
                title="Close dialog"
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>

            {headerExtra}

            <div className="modal-body-custom">{children}</div>

            <div className="modal-footer-custom">{footer}</div>
          </div>
        </div>
      </div>
    </>
  );
}
