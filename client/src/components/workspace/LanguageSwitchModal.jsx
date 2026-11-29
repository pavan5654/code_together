import { ArrowRight, AlertTriangle, Loader2, Sparkles, X } from 'lucide-react';
import { getLanguageMeta } from '../../utils/languages';

export const LanguageSwitchModal = ({
  pendingSwitch,
  converting,
  error,
  translationStatus,
  onConfirmConvert,
  onReplaceWithTemplate,
  onCancel,
}) => {
  if (!pendingSwitch) return null;

  const sourceMeta = getLanguageMeta(pendingSwitch.sourceLanguage);
  const targetMeta = getLanguageMeta(pendingSwitch.targetLanguage);
  const serviceConfigured = translationStatus?.configured !== false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111622] border border-[#2A344B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F293D]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#2F81F7]" />
            <h2 className="text-base font-semibold text-[#E6EDF3]">
              Convert Code to {targetMeta.label}?
            </h2>
          </div>
          <button
            type="button"
            disabled={converting}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1D2538] disabled:opacity-40 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0F17] border border-[#222B3E] px-3.5 py-3 text-xs">
            <div className="min-w-0">
              <div className="text-[11px] text-[#8B949E]">Current</div>
              <div className="font-mono font-medium text-[#E6EDF3] truncate">
                {pendingSwitch.currentName} ({sourceMeta.label})
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#2F81F7] shrink-0" />
            <div className="min-w-0 text-right">
              <div className="text-[11px] text-[#8B949E]">Target</div>
              <div className="font-mono font-medium text-[#3FB950] truncate">
                {pendingSwitch.nextName} ({targetMeta.label})
              </div>
            </div>
          </div>

          <p className="text-xs text-[#C9D1D9] leading-relaxed">
            The active file contains existing code. Converting will translate your logic,
            input/output behavior, and file extension to{' '}
            <span className="font-semibold text-[#E6EDF3]">{targetMeta.label}</span> and sync the
            updated file with all collaborators.
          </p>

          {!serviceConfigured && (
            <div className="rounded-lg bg-[#D29922]/10 border border-[#D29922]/30 p-3 text-xs text-[#E3B341] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Translation service is not configured
              </div>
              <p className="text-[11px] leading-relaxed text-[#C9D1D9]">
                Set <code className="font-mono text-[#E6EDF3]">GEMINI_API_KEY</code> in{' '}
                <code className="font-mono text-[#E6EDF3]">server/.env</code> to enable automatic
                Gemini code translation. Your existing code will not be overwritten.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-[#F85149]/10 border border-[#F85149]/30 px-3.5 py-2.5 text-xs text-[#FF7B72] leading-relaxed">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={converting}
                onClick={onCancel}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#C9D1D9] bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancel (Keep Current Code)
              </button>
              <button
                type="button"
                disabled={converting}
                onClick={onConfirmConvert}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F81F7] hover:bg-[#388BFD] disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                {converting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Converting...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Convert to {targetMeta.label}
                  </>
                )}
              </button>
            </div>

            <div className="pt-2 border-t border-[#1F293D] flex items-center justify-between text-[11px] text-[#8B949E]">
              <span>Want to start fresh instead?</span>
              <button
                type="button"
                disabled={converting}
                onClick={onReplaceWithTemplate}
                className="text-[#D29922] hover:text-[#E3B341] hover:underline disabled:opacity-50 cursor-pointer"
              >
                Replace with {targetMeta.label} starter template
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

