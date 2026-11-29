import { ArrowRight, Clock, Globe, Lock, Trash2, Users } from 'lucide-react';
import { getLanguageMeta } from '../utils/languages';
import { formatRelativeTime } from '../utils/formatters';

export const RoomCard = ({ room, currentUserId, onJoin, onDelete }) => {
  const lang = getLanguageMeta(room.language);
  const ownerId = room.owner?._id || room.owner;
  const isOwner = ownerId === currentUserId;
  const memberCount = room.members?.length || 1;
  const activeCount = room.activeParticipants || 0;

  return (
    <div className="group rounded-xl bg-[#111622] border border-[#222B3E] hover:border-[#33415C] p-5 flex flex-col justify-between gap-4 transition-all shadow-sm hover:shadow-lg">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#E6EDF3] truncate group-hover:text-white">
              {room.title}
            </h3>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#161C2B] border border-[#2A344B] font-mono text-[11px] text-[#79C0FF]">
                {room.roomCode}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#161C2B] border border-[#2A344B]"
                style={{ color: lang.color }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: lang.color }}
                />
                {lang.label}
              </span>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
              room.visibility === 'public'
                ? 'bg-[#3FB950]/10 border-[#3FB950]/30 text-[#3FB950]'
                : 'bg-[#2F81F7]/10 border-[#2F81F7]/30 text-[#79C0FF]'
            }`}
          >
            {room.visibility === 'public' ? (
              <Globe className="h-3 w-3" />
            ) : (
              <Lock className="h-3 w-3" />
            )}
            {room.visibility === 'public' ? 'Public' : 'Private'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-[#8B949E]">
          <div className="truncate">
            Owner:{' '}
            <span className="text-[#C9D1D9] font-medium">
              {isOwner ? 'You' : room.owner?.name || 'Developer'}
            </span>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#6E7681]" />
            <span>
              {activeCount > 0 ? (
                <span className="text-[#3FB950] font-medium">{activeCount} live</span>
              ) : (
                `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-[#1D2538]">
        <div className="flex items-center gap-1.5 text-[11px] text-[#6E7681]">
          <Clock className="h-3.5 w-3.5" />
          <span>Updated {formatRelativeTime(room.updatedAt)}</span>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(room)}
              title="Delete room"
              className="p-1.5 rounded-lg text-[#8B949E] hover:text-[#F85149] hover:bg-[#F85149]/10 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onJoin(room)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B2437] hover:bg-[#2F81F7] text-xs font-medium text-[#E6EDF3] hover:text-white border border-[#2A344B] hover:border-[#2F81F7] transition-colors cursor-pointer"
          >
            Join Room
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

