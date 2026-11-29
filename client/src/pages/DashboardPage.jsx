import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  LogIn,
  Search,
  LogOut,
  ChevronDown,
  FolderGit2,
  Globe,
  RefreshCw,
  Clock,
  Loader2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { RoomCard } from '../components/RoomCard';
import { CreateRoomModal } from '../components/CreateRoomModal';
import { JoinRoomModal } from '../components/JoinRoomModal';
import { ToastContainer } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { extractApiError, getInitials } from '../utils/formatters';

export const DashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [myRooms, setMyRooms] = useState([]);
  const [publicRooms, setPublicRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const menuRef = useRef(null);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const fetchRooms = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const { data } = await api.get('/rooms');
        setMyRooms(data.data.myRooms || []);
        setPublicRooms(data.data.publicRooms || []);
      } catch (err) {
        pushToast(extractApiError(err, 'Failed to load coding rooms.'), 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    if (location.state?.notice) {
      pushToast(location.state.notice, 'info');
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate, pushToast]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCreateRoom = async (payload) => {
    const { data } = await api.post('/rooms', payload);
    const created = data.data.room;
    pushToast(`Created room "${created.title}" (${created.roomCode})`, 'success');
    navigate(`/room/${created.roomCode}`);
  };

  const handleJoinByCode = async (identifier) => {
    const { data } = await api.post(`/rooms/${encodeURIComponent(identifier)}/join`);
    const joined = data.data.room;
    navigate(`/room/${joined.roomCode}`);
  };

  const handleJoinCard = async (room) => {
    try {
      await api.post(`/rooms/${room.roomCode}/join`);
      navigate(`/room/${room.roomCode}`);
    } catch (err) {
      pushToast(extractApiError(err, 'Unable to join room.'), 'error');
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Delete room "${room.title}" (${room.roomCode})? This cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/rooms/${room._id}`);
      setMyRooms((prev) => prev.filter((r) => r._id !== room._id));
      pushToast(`Deleted room "${room.title}"`, 'info');
    } catch (err) {
      pushToast(extractApiError(err, 'Failed to delete room.'), 'error');
    }
  };

  const filterList = useCallback(
    (list) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.roomCode.toLowerCase().includes(q) ||
          r.language.toLowerCase().includes(q)
      );
    },
    [searchQuery]
  );

  const filteredMyRooms = useMemo(() => filterList(myRooms), [filterList, myRooms]);
  const filteredPublicRooms = useMemo(() => filterList(publicRooms), [filterList, publicRooms]);

  const recentlyAccessedRooms = useMemo(() => {
    return [...filteredMyRooms]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 3);
  }, [filteredMyRooms]);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6EDF3]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#1F293D] bg-[#0E131E]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo size="sm" />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setJoinModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] text-xs font-medium text-[#E6EDF3] transition-colors cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#2F81F7]" />
              Join Room
            </button>

            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#238636] hover:bg-[#2EA043] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Room
            </button>

            {/* Profile dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] transition-colors cursor-pointer"
              >
                <div className="h-7 w-7 rounded-full bg-[#2F81F7]/20 border border-[#2F81F7]/40 text-[#79C0FF] text-xs font-semibold flex items-center justify-center">
                  {getInitials(user?.name)}
                </div>
                <span className="hidden md:block text-xs font-medium text-[#E6EDF3] max-w-[120px] truncate">
                  {user?.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8B949E]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#111622] border border-[#2A344B] shadow-2xl py-2 z-40">
                  <div className="px-4 py-2.5 border-b border-[#1F293D]">
                    <p className="text-xs font-semibold text-[#E6EDF3] truncate">{user?.name}</p>
                    <p className="text-[11px] text-[#8B949E] truncate mt-0.5">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-xs text-[#FF7B72] hover:bg-[#F85149]/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Welcome Banner */}
        <section className="rounded-2xl bg-[#111622] border border-[#222B3E] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#3FB950]">
              <span className="h-2 w-2 rounded-full bg-[#3FB950]" />
              Workspace Ready
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#E6EDF3]">
              Welcome back, {user?.name?.split(' ')[0] || 'Developer'}
            </h1>
            <p className="text-sm text-[#8B949E]">
              Create a collaborative room, jump back into a recent workspace, or join a teammate using an invite code.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2F81F7] hover:bg-[#388BFD] text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create New Room
            </button>
            <button
              type="button"
              onClick={() => setJoinModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#161C2B] hover:bg-[#1D2538] border border-[#2A344B] text-xs font-semibold text-[#E6EDF3] transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4 text-[#3FB950]" />
              Join with Room ID
            </button>
          </div>
        </section>

        {/* Search & Refresh Bar */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#6E7681] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rooms by name, code, or language..."
              className="w-full rounded-xl bg-[#111622] border border-[#222B3E] pl-10 pr-4 py-2.5 text-sm text-[#E6EDF3] placeholder-[#6E7681] focus:outline-none focus:border-[#2F81F7]"
            />
          </div>

          <button
            type="button"
            onClick={() => fetchRooms(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2.5 rounded-xl bg-[#111622] hover:bg-[#161C2B] border border-[#222B3E] text-xs font-medium text-[#8B949E] hover:text-[#E6EDF3] transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </section>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#8B949E]">
            <Loader2 className="h-6 w-6 animate-spin text-[#2F81F7]" />
            <span>Loading your coding rooms...</span>
          </div>
        ) : (
          <>
            {/* Recently Accessed */}
            {recentlyAccessedRooms.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#2F81F7]" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C9D1D9]">
                    Recently Accessed
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {recentlyAccessedRooms.map((room) => (
                    <RoomCard
                      key={`recent-${room._id}`}
                      room={room}
                      currentUserId={user?._id}
                      onJoin={handleJoinCard}
                      onDelete={handleDeleteRoom}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* My Rooms */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FolderGit2 className="h-4 w-4 text-[#3FB950]" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C9D1D9]">
                    My Rooms
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[#161C2B] text-[11px] font-mono text-[#8B949E]">
                    {filteredMyRooms.length}
                  </span>
                </div>
              </div>

              {filteredMyRooms.length === 0 ? (
                <div className="rounded-2xl bg-[#111622] border border-dashed border-[#2A344B] p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-[#C9D1D9]">
                    {searchQuery
                      ? 'No rooms match your search filter.'
                      : 'You have not created or joined any coding rooms yet.'}
                  </p>
                  <p className="text-xs text-[#8B949E]">
                    Create a new room to start coding or join an existing session with a Room ID.
                  </p>
                  {!searchQuery && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setCreateModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#238636] hover:bg-[#2EA043] text-xs font-medium text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create First Room
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredMyRooms.map((room) => (
                    <RoomCard
                      key={room._id}
                      room={room}
                      currentUserId={user?._id}
                      onJoin={handleJoinCard}
                      onDelete={handleDeleteRoom}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Public Rooms */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#79C0FF]" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C9D1D9]">
                  Public Rooms
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#161C2B] text-[11px] font-mono text-[#8B949E]">
                  {filteredPublicRooms.length}
                </span>
              </div>

              {filteredPublicRooms.length === 0 ? (
                <div className="rounded-xl bg-[#111622] border border-[#1F293D] p-6 text-xs text-[#8B949E]">
                  No other public rooms available right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPublicRooms.map((room) => (
                    <RoomCard
                      key={room._id}
                      room={room}
                      currentUserId={user?._id}
                      onJoin={handleJoinCard}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <CreateRoomModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateRoom}
      />

      <JoinRoomModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        onJoin={handleJoinByCode}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};
