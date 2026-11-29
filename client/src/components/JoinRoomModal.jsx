import { useState } from 'react';
import { X, LogIn, Loader2, Link2 } from 'lucide-react';
import { extractApiError } from '../utils/formatters';

const extractCodeFromInput = (input) => {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('/room/')) {
      const parts = trimmed.split('/room/');
      return parts[1].split(/[?#/\s]/)[0].trim();
    }
  } catch {
    // Fallback to raw input
  }
  return trimmed;
};

export const JoinRoomModal = ({ isOpen, onClose, onJoin }) => {
  const [roomInput, setRoomInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const identifier = extractCodeFromInput(roomInput);
    if (!identifier) {
      setError('Enter a Room ID or invitation link.');
      return;
    }

    setSubmitting(true);
    try {
      await onJoin(identifier);
      setRoomInput('');
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to join room. Verify the Room ID or invite link.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111622] border border-[#2A344B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F293D]">
          <div>
            <h2 className="text-base font-semibold text-[#E6EDF3]">Join a Coding Room</h2>
            <p className="text-xs text-[#8B949E] mt-0.5">
              Paste a Room ID (e.g., K7M9P2X4) or invitation URL
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1D2538] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg bg-[#F85149]/10 border border-[#F85149]/30 px-3 py-2 text-xs text-[#FF7B72]">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="join-room-input" className="block text-xs font-medium text-[#C9D1D9]">
              Room ID or Invitation Link
            </label>
            <div className="relative">
              <Link2 className="h-4 w-4 text-[#6E7681] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="join-room-input"
                type="text"
                required
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="K7M9P2X4 or http://localhost:5173/room/K7M9P2X4"
                className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] pl-9 pr-3.5 py-2.5 text-sm font-mono text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7]"
                autoFocus
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1D2538] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F81F7] hover:bg-[#388BFD] disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Joining...
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5" />
                  Join Room
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

