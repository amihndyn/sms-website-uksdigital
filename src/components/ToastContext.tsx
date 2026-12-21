import { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  kind: ToastKind;
}

interface ToastContextValue {
  showToast: (title: string, description?: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((title: string, description?: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, title, description, kind }]);
    window.setTimeout(() => removeToast(id), 4200);
  }, [removeToast]);

  const iconFor = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-[#243B64] shrink-0" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-[#9E2118] shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-[#A16207] shrink-0" />;
      default:
        return <Info className="w-5 h-5 text-[#3D5A80] shrink-0" />;
    }
  };

  const borderFor = (kind: ToastKind) => {
    switch (kind) {
      case 'error':
        return 'border-[#EFC7C3] bg-[#FDF0EE]';
      case 'warning':
        return 'border-[#F0D7A7] bg-[#FEF6E6]';
      case 'success':
        return 'border-[#CDD6E5] bg-white';
      default:
        return 'border-[#E2E4E8] bg-white';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2rem))] no-print"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start gap-3 p-3.5 rounded-xl border shadow-sm transition-all ${borderFor(toast.kind)}`}
          >
            {iconFor(toast.kind)}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#243B64] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#646A74] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-[#646A74] hover:text-[#243B64] p-0.5 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
