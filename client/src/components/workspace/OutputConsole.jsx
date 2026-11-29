import {
  Terminal,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Clock,
  Cpu,
} from 'lucide-react';

export const OutputConsole = ({
  collapsed,
  onToggleCollapse,
  stdin,
  onChangeStdin,
  executionResult,
  executionError,
  executing,
  judge0Configured,
  onClear,
}) => {
  const statusLabel = executing
    ? 'Running...'
    : executionError
    ? 'Error'
    : executionResult?.status?.description || 'Idle';

  const statusColor = executing
    ? 'text-[#D29922] bg-[#D29922]/10 border-[#D29922]/30'
    : executionError
    ? 'text-[#FF7B72] bg-[#F85149]/10 border-[#F85149]/30'
    : executionResult?.status?.id === 3
    ? 'text-[#3FB950] bg-[#3FB950]/10 border-[#3FB950]/30'
    : executionResult
    ? 'text-[#79C0FF] bg-[#2F81F7]/10 border-[#2F81F7]/30'
    : 'text-[#8B949E] bg-[#161C2B] border-[#222B3E]';

  return (
    <section
      className={`shrink-0 bg-[#0E131E] border-t border-[#1F293D] flex flex-col transition-all ${
        collapsed ? 'h-9' : 'h-52'
      }`}
    >
      {/* Console Header */}
      <div className="h-9 px-3 border-b border-[#1F293D] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#C9D1D9] hover:text-white cursor-pointer"
          >
            <Terminal className="h-3.5 w-3.5 text-[#3FB950]" />
            <span>Output Console</span>
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#8B949E]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#8B949E]" />
            )}
          </button>

          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${statusColor}`}
          >
            {statusLabel}
          </span>

          {executionResult?.time != null && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[#8B949E]">
              <Clock className="h-3 w-3" />
              {executionResult.time}s
            </span>
          )}

          {executionResult?.memory != null && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[#8B949E]">
              <Cpu className="h-3 w-3" />
              {executionResult.memory} KB
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {judge0Configured === false && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-[#D29922]">
              <AlertTriangle className="h-3 w-3" />
              Judge0 API key not configured
            </span>
          )}
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#161C2B] transition-colors cursor-pointer"
            title="Clear console"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Console Body */}
      {!collapsed && (
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1F293D]">
          {/* Output Stream */}
          <div className="md:col-span-2 p-3 overflow-y-auto font-mono text-xs bg-[#0B0F17]">
            {judge0Configured === false && !executionError && !executionResult && (
              <div className="rounded-lg bg-[#D29922]/10 border border-[#D29922]/30 p-3 text-[#E3B341] space-y-1 font-sans">
                <div className="flex items-center gap-1.5 font-semibold text-xs">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Optional Judge0 Execution Service Not Configured
                </div>
                <p className="text-[11px] leading-relaxed text-[#C9D1D9]">
                  To execute C++, Java, Python, TypeScript, or JavaScript remotely, configure{' '}
                  <code className="font-mono text-[#E6EDF3]">JUDGE0_API_URL</code> and{' '}
                  <code className="font-mono text-[#E6EDF3]">JUDGE0_API_KEY</code> in{' '}
                  <code className="font-mono text-[#E6EDF3]">server/.env</code>.
                </p>
              </div>
            )}

            {executionError && (
              <pre className="whitespace-pre-wrap text-[#FF7B72]">{executionError}</pre>
            )}

            {executionResult && (
              <div className="space-y-2">
                {executionResult.compileOutput && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#D29922] mb-0.5">
                      Compiler Output
                    </div>
                    <pre className="whitespace-pre-wrap text-[#E3B341]">
                      {executionResult.compileOutput}
                    </pre>
                  </div>
                )}

                {executionResult.stdout && (
                  <pre className="whitespace-pre-wrap text-[#E6EDF3]">
                    {executionResult.stdout}
                  </pre>
                )}

                {executionResult.stderr && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#F85149] mb-0.5">
                      Standard Error
                    </div>
                    <pre className="whitespace-pre-wrap text-[#FF7B72]">
                      {executionResult.stderr}
                    </pre>
                  </div>
                )}

                {!executionResult.stdout &&
                  !executionResult.stderr &&
                  !executionResult.compileOutput && (
                    <span className="text-[#6E7681]">
                      Program finished with no output ({executionResult.status?.description}).
                    </span>
                  )}
              </div>
            )}

            {!executionError && !executionResult && judge0Configured !== false && (
              <span className="text-[#6E7681]">
                Click &ldquo;Run&rdquo; in the editor toolbar to execute the active file via Judge0.
              </span>
            )}
          </div>

          {/* Standard Input */}
          <div className="p-2.5 flex flex-col bg-[#0E131E]">
            <label
              htmlFor="stdin-input"
              className="text-[10px] font-semibold uppercase tracking-wider text-[#8B949E] mb-1.5"
            >
              Standard Input (stdin)
            </label>
            <textarea
              id="stdin-input"
              value={stdin}
              onChange={(e) => onChangeStdin(e.target.value)}
              placeholder="Optional input passed to your program..."
              className="flex-1 w-full resize-none rounded-lg bg-[#0B0F17] border border-[#222B3E] p-2 font-mono text-xs text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7]"
            />
          </div>
        </div>
      )}
    </section>
  );
};

