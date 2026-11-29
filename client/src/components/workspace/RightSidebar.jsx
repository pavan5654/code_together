import { useEffect, useRef, useState } from 'react';
import {
  Users,
  MessageSquare,
  Send,
  Crown,
  UserMinus,
} from 'lucide-react';
import { formatClockTime, getInitials } from '../../utils/formatters';

export const RightSidebar = ({
  participants,
  messages,
  currentUserId,
  isOwner,
  onSendMessage,
  onRemoveParticipant,
}) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setError('');
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setText('');
    } catch (err) {
      setError(err.message || 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="w-80 shrink-0 bg-[#111622] border-l border-[#1F293D] flex flex-col min-h-0">
      {/* Participants Section */}
      <div className="border-b border-[#1F293D] flex flex-col max-h-[42%]">
        <div className="h-10 px-3.5 border-b border-[#1F293D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8B949E]">
            <Users className="h-3.5 w-3.5 text-[#3FB950]" />
            <span>Participants</span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#3FB950]/15 text-[#3FB950] font-mono text-[11px] font-semibold">
            {participants.length} online
          </span>
        </div>

        <div className="overflow-y-auto p-2.5 space-y-1.5">
          {participants.length === 0 ? (
            <p className="text-xs text-[#6E7681] px-2 py-2">Connecting participants...</p>
          ) : (
            participants.map((p) => {
              const isMe = String(p.userId) === String(currentUserId || '');
              return (
                <div
                  key={p.userId}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0B0F17]/70 border border-[#1F293D]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-[#0B0F17]"
                        style={{ backgroundColor: p.color || '#2F81F7' }}
                      >
                        {getInitials(p.name)}
                      </div>
                      <span
                        className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#3FB950] ring-2 ring-[#111622]"
                        title="Online"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-[#E6EDF3] truncate">
                          {p.name}
                          {isMe && <span className="text-[#8B949E] font-normal"> (you)</span>}
                        </span>
                        {p.role === 'owner' && (
                          <Crown className="h-3 w-3 text-[#D29922] shrink-0" title="Room owner" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#6E7681] font-mono truncate">
                        {p.activeFileName ? `Editing ${p.activeFileName}` : 'Active in room'}
                      </p>
                    </div>
                  </div>

                  {isOwner && !isMe && p.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => onRemoveParticipant(p)}
                      title={`Remove ${p.name}`}
                      className="p-1.5 rounded-md text-[#8B949E] hover:text-[#F85149] hover:bg-[#F85149]/10 transition-colors cursor-pointer shrink-0"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Section */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="h-10 px-3.5 border-b border-[#1F293D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8B949E]">
            <MessageSquare className="h-3.5 w-3.5 text-[#2F81F7]" />
            <span>Room Chat</span>
          </div>
          <span className="text-[11px] text-[#6E7681] font-mono">{messages.length}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 space-y-2">
              <MessageSquare className="h-6 w-6 text-[#33415C]" />
              <p className="text-xs font-medium text-[#8B949E]">No messages yet</p>
              <p className="text-[11px] text-[#6E7681]">
                Start a conversation with teammates in this room.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const senderId = String(msg.senderId || msg.sender?._id || msg.sender || '');
              const isMe = Boolean(currentUserId) && senderId === String(currentUserId);
              const senderName = msg.senderName || msg.sender?.name || 'Developer';
              return (
                <div
                  key={msg._id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[11px] font-medium text-[#8B949E]">
                      {isMe ? 'You' : senderName}
                    </span>
                    <span className="text-[10px] text-[#6E7681]">
                      {formatClockTime(msg.createdAt)}
                    </span>
                  </div>
                  <div
                    className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed break-words ${
                      isMe
                        ? 'bg-[#1D3557] text-[#E6EDF3] border border-[#2F81F7]/30'
                        : 'bg-[#161C2B] text-[#E6EDF3] border border-[#222B3E]'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSend} className="p-2.5 border-t border-[#1F293D] bg-[#0E131E]">
          {error && <p className="text-[11px] text-[#FF7B72] mb-1.5 px-1">{error}</p>}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              placeholder="Message room..."
              className="flex-1 min-w-0 rounded-lg bg-[#0B0F17] border border-[#2A344B] px-3 py-2 text-xs text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7]"
            />
            <button
              type="submit"
              disabled={!text.trim() || sending}
              className="p-2 rounded-lg bg-[#2F81F7] hover:bg-[#388BFD] disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Send chat message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
};

