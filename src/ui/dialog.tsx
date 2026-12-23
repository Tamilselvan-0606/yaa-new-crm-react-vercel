// ui/dialog.tsx — themed replacement for window.alert / window.confirm (WEB_DESIGN_SYSTEM.md §10).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { ChevronRight, CircleCheck, CircleX, Info, LogOut, Trash2, TriangleAlert } from 'lucide-react';
import { Button } from './ui';

type Tone = 'info' | 'success' | 'warning' | 'danger';
export interface DialogButton { text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }
interface Request { id: number; title: string; message?: string; buttons: DialogButton[]; tone: Tone }

let queue: Request[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const update = (next: Request[]) => { queue = next; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function inferTone(title: string, buttons: DialogButton[]): Tone {
  if (buttons.some(b => b.style === 'destructive') || /error|fail|could ?n.t|denied/i.test(title)) return 'danger';
  if (/success|enabled|verified|saved/i.test(title)) return 'success';
  if (/required|validation|invalid|missing/i.test(title)) return 'warning';
  return 'info';
}

export const Dialog = {
  /** Dialogs raised while one is open wait their turn. */
  alert(title: string, message?: string, buttons: DialogButton[] = [{ text: 'OK' }], options: { tone?: Tone } = {}) {
    update([...queue, { id: nextId++, title, message, buttons, tone: options.tone ?? inferTone(title, buttons) }]);
  },

  /**
   * Promise form of a two-button decision, for replacing `window.confirm`.
   * Resolves true when the user takes the action, false on Cancel, Escape or a click outside.
   */
  confirm(title: string, message: string | undefined, options: { confirmText: string; cancelText?: string; destructive?: boolean }): Promise<boolean> {
    return new Promise(resolve => {
      Dialog.alert(title, message, [
        { text: options.cancelText ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: options.confirmText, style: options.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ]);
    });
  },
};

function press(request: Request, button?: DialogButton) {
  update(queue.filter(r => r.id !== request.id));
  button?.onPress?.();
}

/** Escape or a click outside takes Cancel, or closes a plain notice. A real decision stays open. */
function dismiss(request: Request) {
  const cancel = request.buttons.find(b => b.style === 'cancel');
  if (cancel) press(request, cancel);
  else if (request.buttons.length === 1 && !request.buttons[0].onPress) press(request);
}

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleX };
const TINT = { info: 'var(--tint)', success: 'var(--success-tint)', warning: 'var(--warning-tint)', danger: 'var(--danger-tint)' };
const COLOR = { info: 'var(--primary-text)', success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)' };

function iconFor({ title, buttons, tone }: Request) {
  if (!buttons.some(b => b.style === 'destructive')) return ICONS[tone];
  return /sign out|log ?out/i.test(title) ? LogOut : /delete|remove/i.test(title) ? Trash2 : TriangleAlert;
}

// `key` is declared because this project has no @types/react to add it implicitly.
function DialogCard({ request }: { request: Request; key?: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { title, message, buttons, tone } = request;
  const Icon = iconFor(request);
  const cancel = buttons.find(b => b.style === 'cancel');
  const asMenu = buttons.length > 2;

  // showModal traps focus and draws above every other open modal.
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      role="alertdialog"
      aria-labelledby="dialog-title"
      aria-describedby={message ? 'dialog-message' : undefined}
      onCancel={e => { e.preventDefault(); dismiss(request); }}
      // Browsers can force a dialog shut on a second Escape. Reopen it if a decision is still needed.
      onClose={() => ref.current?.showModal()}
      onClick={e => { if (e.target === ref.current) dismiss(request); }}
    >
      <div className="offset">
        <div className="dialog__card">
          {asMenu ? null : <span className="tile dialog__icon" style={{ background: TINT[tone], color: COLOR[tone] }} aria-hidden><Icon size={24} /></span>}
          <h2 id="dialog-title" className="t-h2">{title}</h2>
          {message ? <p id="dialog-message" className="dialog__message">{message}</p> : null}
          {asMenu ? (
            <>
              <div className="dialog__options">
                {buttons.filter(b => b !== cancel).map(b => (
                  <button key={b.text} type="button" className={b.style === 'destructive' ? 'is-danger' : undefined} onClick={() => press(request, b)}>
                    {b.text}<ChevronRight size={18} aria-hidden />
                  </button>
                ))}
              </div>
              {cancel ? <div className="dialog__row"><Button variant="neutral" onClick={() => press(request, cancel)}>{cancel.text}</Button></div> : null}
            </>
          ) : (
            <div className="dialog__row">
              {buttons.map(b => (
                <Button key={b.text} variant={b.style === 'cancel' ? 'neutral' : b.style === 'destructive' ? 'danger' : 'primary'} onClick={() => press(request, b)}>{b.text}</Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function DialogHost() {
  const request = useSyncExternalStore(subscribe, () => queue[0], () => undefined);
  return request ? <DialogCard key={request.id} request={request} /> : null;
}
