import { useState } from 'react';
import { X, Lock, Globe, Loader2, Plus } from 'lucide-react';
import { LANGUAGES } from '../utils/languages';
import { extractApiError } from '../utils/formatters';

export const CreateRoomModal = ({ isOpen, onClose, onCreate }) => {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [visibility, setVisibility] = useState('private');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Room name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({ title: title.trim(), language, visibility });
      setTitle('');
      setLanguage('javascript');
      setVisibility('private');
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Failed to create coding room.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111622] border border-[#2A344B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F293D]">
          <div>
            <h2 className="text-base font-semibold text-[#E6EDF3]">Create Coding Room</h2>
            <p className="text-xs text-[#8B949E] mt-0.5">
              Start a new real-time collaborative workspace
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
            <label htmlFor="room-title" className="block text-xs font-medium text-[#C9D1D9]">
              Room Name
            </label>
            <input
              id="room-title"
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Auth API Refactor or Mock Interview"
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] px-3.5 py-2.5 text-sm text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7]"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="room-language" className="block text-xs font-medium text-[#C9D1D9]">
              Default Language
            </label>
            <select
              id="room-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] px-3.5 py-2.5 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#C9D1D9]">Visibility</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  visibility === 'private'
                    ? 'bg-[#161F33] border-[#2F81F7] text-[#E6EDF3]'
                    : 'bg-[#0B0F17] border-[#222B3E] text-[#8B949E] hover:border-[#33415C]'
                }`}
              >
                <Lock className="h-4 w-4 mt-0.5 text-[#2F81F7] shrink-0" />
                <div>
                  <div className="text-xs font-medium">Private</div>
                  <div className="text-[11px] text-[#8B949E]">Invite code only</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  visibility === 'public'
                    ? 'bg-[#13231D] border-[#3FB950] text-[#E6EDF3]'
                    : 'bg-[#0B0F17] border-[#222B3E] text-[#8B949E] hover:border-[#33415C]'
                }`}
              >
                <Globe className="h-4 w-4 mt-0.5 text-[#3FB950] shrink-0" />
                <div>
                  <div className="text-xs font-medium">Public</div>
                  <div className="text-[11px] text-[#8B949E]">Listed on dashboard</div>
                </div>
              </button>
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#238636] hover:bg-[#2EA043] disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  Create Room
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

