import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ICONS = {
  success: <CheckCircle2 className="h-4 w-4 text-[#3FB950] shrink-0" />,
  error: <AlertCircle className="h-4 w-4 text-[#F85149] shrink-0" />,
  info: <Info className="h-4 w-4 text-[#2F81F7] shrink-0" />,
};

export const ToastContainer = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-2.5 rounded-lg bg-[#161C2B] border border-[#2A344B] px-3.5 py-2.5 shadow-xl text-xs text-[#E6EDF3]"
        >
          {ICONS[toast.type] || ICONS.info}
          <span className="flex-1 leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-[#8B949E] hover:text-[#E6EDF3] transition-colors"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

