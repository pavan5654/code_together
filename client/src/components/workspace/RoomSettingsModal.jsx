import { useEffect, useState } from 'react';
import { X, Loader2, Trash2, Globe, Lock } from 'lucide-react';
import { LANGUAGES } from '../../utils/languages';
import { extractApiError } from '../../utils/formatters';

export const RoomSettingsModal = ({
  isOpen,
  room,
  onClose,
  onUpdateRoom,
  onDeleteRoom,
}) => {
  const [title, setTitle] = useState(room?.title || '');
  const [language, setLanguage] = useState(room?.language || 'javascript');
  const [visibility, setVisibility] = useState(room?.visibility || 'private');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (room) {
      setTitle(room.title || '');
      setLanguage(room.language || 'javascript');
      setVisibility(room.visibility || 'private');
    }
  }, [room, isOpen]);

  if (!isOpen || !room) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onUpdateRoom({ title: title.trim(), language, visibility });
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update room settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111622] border border-[#2A344B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F293D]">
          <div>
            <h2 className="text-base font-semibold text-[#E6EDF3]">Room Settings</h2>
            <p className="text-xs text-[#8B949E] mt-0.5 font-mono">{room.roomCode}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1D2538] cursor-pointer"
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
            <label htmlFor="edit-room-title" className="block text-xs font-medium text-[#C9D1D9]">
              Room Title
            </label>
            <input
              id="edit-room-title"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] px-3.5 py-2 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-room-lang" className="block text-xs font-medium text-[#C9D1D9]">
              Primary Language
            </label>
            <select
              id="edit-room-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F17] border border-[#2A344B] px-3.5 py-2 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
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
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                  visibility === 'private'
                    ? 'bg-[#161F33] border-[#2F81F7] text-[#E6EDF3]'
                    : 'bg-[#0B0F17] border-[#222B3E] text-[#8B949E]'
                }`}
              >
                <Lock className="h-3.5 w-3.5 text-[#2F81F7]" />
                Private
              </button>
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                  visibility === 'public'
                    ? 'bg-[#13231D] border-[#3FB950] text-[#E6EDF3]'
                    : 'bg-[#0B0F17] border-[#222B3E] text-[#8B949E]'
                }`}
              >
                <Globe className="h-3.5 w-3.5 text-[#3FB950]" />
                Public
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#1F293D]">
            <button
              type="button"
              onClick={onDeleteRoom}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#FF7B72] hover:bg-[#F85149]/10 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Room
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#8B949E] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F81F7] hover:bg-[#388BFD] text-xs font-medium text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

