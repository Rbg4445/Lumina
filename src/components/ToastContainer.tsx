import React, { useEffect } from 'react';
import { useStore, ToastNotification } from '../store';
import { Icons } from './Icons';

export const ToastContainer: React.FC = () => {
  const toasts = useStore((s) => s.toasts);
  const removeToast = useStore((s) => s.removeToast);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={() => removeToast(toast.id)} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastNotification; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const bgColors = {
    info: 'bg-slate-900/90 border-blue-500/50 text-blue-100 shadow-blue-500/10',
    success: 'bg-slate-900/90 border-emerald-500/50 text-emerald-100 shadow-emerald-500/10',
    warning: 'bg-slate-900/90 border-amber-500/50 text-amber-100 shadow-amber-500/10',
    error: 'bg-slate-900/90 border-red-500/50 text-red-100 shadow-red-500/10',
  };

  const badgeColors = {
    info: 'bg-blue-500/20 text-blue-400',
    success: 'bg-emerald-500/20 text-emerald-400',
    warning: 'bg-amber-500/20 text-amber-400',
    error: 'bg-red-500/20 text-red-400',
  };

  return (
    <div
      className={`pointer-events-auto flex items-center justify-between p-4 rounded-xl border backdrop-blur-md shadow-lg transition-all duration-300 transform translate-y-0 animate-fade-in ${bgColors[toast.type]}`}
    >
      <div className="flex items-center gap-3">
        <span className={`p-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider ${badgeColors[toast.type]}`}>
          {toast.type}
        </span>
        <p className="text-sm font-medium leading-snug">{toast.message}</p>
      </div>
      <button
        onClick={onDismiss}
        className="ml-3 p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
      >
        <Icons.Close className="w-4 h-4" />
      </button>
    </div>
  );
};
