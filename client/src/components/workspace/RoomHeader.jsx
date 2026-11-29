import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Lock,
  LogOut,
  Save,
  Settings,
  Loader2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Logo } from '../Logo';
import { formatRelativeTime, getInviteLink } from '../../utils/formatters';

export const RoomHeader = ({
  room,
  isOwner,
  connectionStatus,
  saving,
  lastSavedAt,
  onCopyInvite,
  onSave,
  onOpenSettings,
  onLeave,
  onBackToDashboard,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const link = getInviteLink(room.roomCode);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onCopyInvite?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopyInvite?.(link);
    }
  };

  const statusMeta = {
    connected: {
      label: 'Live',
      dot: 'bg-[#3FB950]',
      text: 'text-[#3FB950]',
      bg: 'bg-[#3FB950]/10 border-[#3FB950]/30',
      Icon: Wifi,
    },
    connecting: {
      label: 'Connecting...',
      dot: 'bg-[#D29922] animate-pulse',
      text: 'text-[#D29922]',
      bg: 'bg-[#D29922]/10 border-[#D29922]/30',
      Icon: Wifi,
    },
    reconnecting: {
      label: 'Reconnecting...',
      dot: 'bg-[#D29922] animate-pulse',
      text: 'text-[#D29922]',
      bg: 'bg-[#D29922]/10 border-[#D29922]/30',
      Icon: Wifi,
    },
    disconnected: {
      label: 'Disconnected',
      dot: 'bg-[#F85149]',
      text: 'text-[#FF7B72]',
      bg: 'bg-[#F85149]/10 border-[#F85149]/30',
      Icon: WifiOff,
    },
  }[connectionStatus] || {
    label: 'Connecting...',
    dot: 'bg-[#D29922]',
    text: 'text-[#D29922]',
    bg: 'bg-[#D29922]/10 border-[#D29922]/30',
    Icon: Wifi,
  };

  return (
    <header className="h-[52px] shrink-0 bg-[#0E131E] border-b border-[#1F293D] px-3 sm:px-4 flex items-center justify-between gap-3">
      {/* Left: Logo + Room Identity */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBackToDashboard}
          title="Back to Dashboard"
          className="p-1.5 rounded-lg text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#161C2B] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="hidden md:block">
          <Logo size="sm" />
        </div>

        <div className="h-5 w-px bg-[#1F293D] hidden md:block" />

        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm font-semibold text-[#E6EDF3] truncate max-w-[140px] sm:max-w-[240px]">
            {room.title}
          </h1>

          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161C2B] border border-[#2A344B] font-mono text-[11px] text-[#79C0FF]">
            {room.roomCode}
          </span>

          <span
            className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-[#161C2B] border border-[#222B3E] text-[#8B949E]"
            title={`Room is ${room.visibility}`}
          >
            {room.visibility === 'public' ? (
              <Globe className="h-3 w-3 text-[#3FB950]" />
            ) : (
              <Lock className="h-3 w-3 text-[#2F81F7]" />
            )}
            {room.visibility}
          </span>
        </div>
      </div>

      {/* Right: Connection Status, Invite, Save, Settings, Leave */}
      <div className="flex items-center gap-2 shrink-0">
        {lastSavedAt && (
          <span className="hidden xl:inline text-[11px] text-[#6E7681] mr-1">
            Saved {formatRelativeTime(lastSavedAt)}
          </span>
        )}

        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${statusMeta.bg} ${statusMeta.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
          <span className="hidden sm:inline">{statusMeta.label}</span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] text-xs font-medium text-[#E6EDF3] transition-colors cursor-pointer"
          title="Copy invitation link"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#3FB950]" />
              <span className="hidden sm:inline text-[#3FB950]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#79C0FF]" />
              <span className="hidden sm:inline">Invite</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          title="Save workspace snapshot (Ctrl+S)"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#238636] hover:bg-[#2EA043] disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">Save</span>
        </button>

        {isOwner && (
          <button
            type="button"
            onClick={onOpenSettings}
            title="Room Settings"
            className="p-1.5 rounded-lg bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] text-[#8B949E] hover:text-[#E6EDF3] transition-colors cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onLeave}
          title={isOwner ? 'Return to dashboard (or manage room)' : 'Leave room'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161C2B] hover:bg-[#F85149]/15 border border-[#2A344B] hover:border-[#F85149]/40 text-xs font-medium text-[#C9D1D9] hover:text-[#FF7B72] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </header>
  );
};
