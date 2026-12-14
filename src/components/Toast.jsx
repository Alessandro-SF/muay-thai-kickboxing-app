import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleCheck, CircleAlert, Info, X } from 'lucide-react';

const ToastContext = createContext({ toast: () => {} });

const STYLES = {
  success: { icon: CircleCheck, cls: 'text-emerald-400' },
  error: { icon: CircleAlert, cls: 'text-red-400' },
  info: { icon: Info, cls: 'text-sky-400' },
};

/** Lightweight toast notifications (success / error / info). */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback(
    (message, { type = 'success', duration = 3500 } = {}) => {
      const id = nextId.current++;
      setItems((list) => [...list.slice(-2), { id, message, type }]);
      if (duration) setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss],
  );
  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite" role="status">
        {items.map((t) => {
          const { icon: Icon, cls } = STYLES[t.type] ?? STYLES.info;
          return (
            <div key={t.id} className="card pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 bg-ink-800 p-3.5 shadow-2xl shadow-black/60" data-testid="toast">
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cls}`} aria-hidden="true" />
              <p className="flex-1 text-sm">{t.message}</p>
              <button type="button" onClick={() => dismiss(t.id)} className="text-white/50 hover:text-white" aria-label="Dismiss notification">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
