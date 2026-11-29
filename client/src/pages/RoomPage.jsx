import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Loader2,
  ShieldAlert,
  ArrowLeft,
  PanelLeft,
  PanelRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCollaboration } from '../hooks/useCollaboration';
import { RoomHeader } from '../components/workspace/RoomHeader';
import { FileExplorer } from '../components/workspace/FileExplorer';
import { CodeEditorPane } from '../components/workspace/CodeEditorPane';
import { RightSidebar } from '../components/workspace/RightSidebar';
import { OutputConsole } from '../components/workspace/OutputConsole';
import { RoomSettingsModal } from '../components/workspace/RoomSettingsModal';
import { LanguageSwitchModal } from '../components/workspace/LanguageSwitchModal';
import { ToastContainer } from '../components/Toast';
import { extractApiError } from '../utils/formatters';
import {
  buildConvertedFilename,
  getLanguageMeta,
  getStarterTemplate,
} from '../utils/languages';

const RoomWorkspace = ({ room, setRoom }) => {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [toasts, setToasts] = useState([]);
  const [showExplorer, setShowExplorer] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [stdin, setStdin] = useState('');
  const [executing, setExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [executionError, setExecutionError] = useState('');
  const [judge0Configured, setJudge0Configured] = useState(null);
  const [translationStatus, setTranslationStatus] = useState(null);
  const [pendingLanguageSwitch, setPendingLanguageSwitch] = useState(null);
  const [convertingLanguage, setConvertingLanguage] = useState(false);
  const [conversionError, setConversionError] = useState('');

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const handleKicked = useCallback(
    (reason) => {
      navigate('/dashboard', { replace: true, state: { notice: reason } });
    },
    [navigate]
  );

  const handleRoomDeleted = useCallback(() => {
    navigate('/dashboard', {
      replace: true,
      state: { notice: 'This room was deleted by its owner.' },
    });
  }, [navigate]);

  const {
    ydoc,
    awareness,
    synced,
    connectionStatus,
    files,
    activeFileId,
    setActiveFileId,
    participants,
    messages,
    lastSavedAt,
    saving,
    getFileText,
    notifyActiveFile,
    createFile,
    renameFile,
    deleteFile,
    switchFileLanguage,
    sendMessage,
    saveWorkspace,
  } = useCollaboration({
    room,
    user,
    token,
    onToast: pushToast,
    onKicked: handleKicked,
    onRoomDeleted: handleRoomDeleted,
  });

  const ownerId = room.owner?._id || room.owner;
  const isOwner = ownerId === user?._id;

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) || files[0] || null,
    [files, activeFileId]
  );

  useEffect(() => {
    api
      .get('/execute/status')
      .then(({ data }) => setJudge0Configured(Boolean(data.data?.configured)))
      .catch(() => setJudge0Configured(false));

    api
      .get('/ai/status')
      .then(({ data }) => setTranslationStatus(data.data || { configured: false, provider: null }))
      .catch(() => setTranslationStatus({ configured: false, provider: null }));
  }, []);

  // Ctrl+S / Cmd+S keyboard shortcut to save workspace snapshot
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveWorkspace();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveWorkspace]);

  const handleRequestLanguageChange = useCallback(
    (fileId, targetLanguage) => {
      const targetFile = files.find((f) => f.id === fileId);
      if (!targetFile || targetFile.language === targetLanguage) return;

      const otherNames = files.filter((f) => f.id !== fileId).map((f) => f.name);
      const nextName = buildConvertedFilename(targetFile.name, targetLanguage, otherNames);
      const currentCode = getFileText(fileId).toString();

      if (!currentCode.trim()) {
        const template = getStarterTemplate(targetLanguage);
        switchFileLanguage({
          fileId,
          targetLanguage,
          nextContent: template,
          nextName,
        });
        pushToast(
          `Switched to ${getLanguageMeta(targetLanguage).label} starter template (${nextName}).`,
          'success'
        );
        return;
      }

      setConversionError('');
      setPendingLanguageSwitch({
        fileId,
        sourceLanguage: targetFile.language,
        targetLanguage,
        currentName: targetFile.name,
        nextName,
        code: currentCode,
      });
    },
    [files, getFileText, switchFileLanguage, pushToast]
  );

  const handleConfirmLanguageConversion = async () => {
    if (!pendingLanguageSwitch) return;
    const { fileId, sourceLanguage, targetLanguage, nextName, code } = pendingLanguageSwitch;

    setConvertingLanguage(true);
    setConversionError('');
    try {
      const { data } = await api.post('/ai/convert', {
        sourceLanguage,
        targetLanguage,
        code,
        roomId: room._id,
      });

      const translatedCode = data.data?.translatedCode;
      if (!translatedCode || !translatedCode.trim()) {
        throw new Error('Translation returned empty code. Your original code was preserved.');
      }

      switchFileLanguage({
        fileId,
        targetLanguage,
        nextContent: translatedCode,
        nextName,
      });

      setPendingLanguageSwitch(null);
      pushToast(
        `Converted ${getLanguageMeta(sourceLanguage).label} to ${getLanguageMeta(targetLanguage).label} (${nextName}).`,
        'success'
      );
    } catch (err) {
      setConversionError(
        extractApiError(
          err,
          'Unable to convert code. Your existing code and language were preserved.'
        )
      );
    } finally {
      setConvertingLanguage(false);
    }
  };

  const handleReplaceWithStarterTemplate = () => {
    if (!pendingLanguageSwitch) return;
    const { fileId, targetLanguage, nextName } = pendingLanguageSwitch;
    const template = getStarterTemplate(targetLanguage);

    switchFileLanguage({
      fileId,
      targetLanguage,
      nextContent: template,
      nextName,
    });
    setPendingLanguageSwitch(null);
    setConversionError('');
    pushToast(
      `Loaded ${getLanguageMeta(targetLanguage).label} starter template (${nextName}).`,
      'info'
    );
  };

  const handleRunCode = async ({ language, code }) => {
    if (!code.trim()) {
      pushToast('Cannot execute an empty file.', 'error');
      return;
    }

    setConsoleCollapsed(false);
    setExecuting(true);
    setExecutionError('');
    setExecutionResult(null);

    try {
      const { data } = await api.post('/execute', {
        language,
        code,
        stdin,
        roomId: room._id,
      });
      setExecutionResult(data.data.result);
    } catch (err) {
      setExecutionError(extractApiError(err, 'Failed to execute code.'));
    } finally {
      setExecuting(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (isOwner) {
      navigate('/dashboard');
      return;
    }

    try {
      await api.post(`/rooms/${room._id}/leave`);
      navigate('/dashboard');
    } catch (err) {
      pushToast(extractApiError(err, 'Unable to leave room.'), 'error');
    }
  };

  const handleRemoveParticipant = async (participant) => {
    if (!window.confirm(`Remove ${participant.name} from this room?`)) return;
    try {
      const { data } = await api.delete(
        `/rooms/${room._id}/members/${participant.userId}`
      );
      setRoom(data.data.room);
      pushToast(`Removed ${participant.name} from the room.`, 'info');
    } catch (err) {
      pushToast(extractApiError(err, 'Failed to remove participant.'), 'error');
    }
  };

  const handleUpdateRoom = async (updates) => {
    const { data } = await api.patch(`/rooms/${room._id}`, updates);
    setRoom(data.data.room);
    pushToast('Room settings updated.', 'success');
  };

  const handleDeleteRoom = async () => {
    if (!window.confirm(`Permanently delete "${room.title}"? All files and chat will be lost.`)) {
      return;
    }
    try {
      await api.delete(`/rooms/${room._id}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      pushToast(extractApiError(err, 'Failed to delete room.'), 'error');
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0F17] text-[#E6EDF3]">
      <RoomHeader
        room={room}
        isOwner={isOwner}
        connectionStatus={connectionStatus}
        saving={saving}
        lastSavedAt={lastSavedAt}
        onCopyInvite={(fallbackLink) =>
          pushToast(
            fallbackLink
              ? `Invite link: ${fallbackLink}`
              : 'Invitation link copied to clipboard.',
            'success'
          )
        }
        onSave={saveWorkspace}
        onOpenSettings={() => setSettingsOpen(true)}
        onLeave={handleLeaveRoom}
        onBackToDashboard={() => navigate('/dashboard')}
      />

      {/* Mobile/Compact Panel Toggle Bar */}
      <div className="h-8 px-3 bg-[#111622] border-b border-[#1F293D] flex items-center justify-between text-[11px] text-[#8B949E]">
        <button
          type="button"
          onClick={() => setShowExplorer((v) => !v)}
          className="inline-flex items-center gap-1.5 hover:text-[#E6EDF3] cursor-pointer"
        >
          <PanelLeft className="h-3.5 w-3.5" />
          <span>{showExplorer ? 'Hide Explorer' : 'Show Explorer'}</span>
        </button>

        <span className="hidden sm:inline font-mono text-[11px] text-[#6E7681]">
          {activeFile ? `${activeFile.name} • ${activeFile.language}` : 'No file selected'}
        </span>

        <button
          type="button"
          onClick={() => setShowRightPanel((v) => !v)}
          className="inline-flex items-center gap-1.5 hover:text-[#E6EDF3] cursor-pointer"
        >
          <span>{showRightPanel ? 'Hide Collaboration' : 'Show Collaboration'}</span>
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main 3-Column IDE + Bottom Console */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {showExplorer && (
          <FileExplorer
            files={files}
            activeFileId={activeFile?.id}
            onSelectFile={setActiveFileId}
            onCreateFile={createFile}
            onRenameFile={renameFile}
            onDeleteFile={deleteFile}
          />
        )}

        {/* Center Editor + Console */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <CodeEditorPane
            files={files}
            activeFile={activeFile}
            ydoc={ydoc}
            awareness={awareness}
            synced={synced}
            getFileText={getFileText}
            onSelectFile={setActiveFileId}
            onChangeFileLanguage={handleRequestLanguageChange}
            onNotifyActiveFile={notifyActiveFile}
            onRunCode={handleRunCode}
            executing={executing}
          />

          <OutputConsole
            collapsed={consoleCollapsed}
            onToggleCollapse={() => setConsoleCollapsed((v) => !v)}
            stdin={stdin}
            onChangeStdin={setStdin}
            executionResult={executionResult}
            executionError={executionError}
            executing={executing}
            judge0Configured={judge0Configured}
            onClear={() => {
              setExecutionResult(null);
              setExecutionError('');
            }}
          />
        </div>

        {showRightPanel && (
          <RightSidebar
            participants={participants}
            messages={messages}
            currentUserId={user?._id}
            isOwner={isOwner}
            onSendMessage={sendMessage}
            onRemoveParticipant={handleRemoveParticipant}
          />
        )}
      </div>

      <RoomSettingsModal
        isOpen={settingsOpen}
        room={room}
        onClose={() => setSettingsOpen(false)}
        onUpdateRoom={handleUpdateRoom}
        onDeleteRoom={handleDeleteRoom}
      />

      <LanguageSwitchModal
        pendingSwitch={pendingLanguageSwitch}
        converting={convertingLanguage}
        error={conversionError}
        translationStatus={translationStatus}
        onConfirmConvert={handleConfirmLanguageConversion}
        onReplaceWithTemplate={handleReplaceWithStarterTemplate}
        onCancel={() => {
          if (!convertingLanguage) {
            setPendingLanguageSwitch(null);
            setConversionError('');
          }
        }}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};

export const RoomPage = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadAndJoin = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.post(`/rooms/${encodeURIComponent(roomId)}/join`);
        if (active) {
          setRoom(data.data.room);
        }
      } catch (err) {
        if (active) {
          setError(extractApiError(err, 'Unable to open this coding room.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAndJoin();
    return () => {
      active = false;
    };
  }, [roomId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex flex-col items-center justify-center gap-3 text-sm text-[#8B949E]">
        <Loader2 className="h-6 w-6 animate-spin text-[#2F81F7]" />
        <span>Joining coding room...</span>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#111622] border border-[#2A344B] p-7 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-xl bg-[#F85149]/10 border border-[#F85149]/30 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6 text-[#FF7B72]" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-[#E6EDF3]">Cannot Access Room</h1>
            <p className="text-xs text-[#8B949E] leading-relaxed">
              {error || 'This room does not exist or you do not have permission to join it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2F81F7] hover:bg-[#388BFD] text-xs font-medium text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <RoomWorkspace room={room} setRoom={setRoom} />;
};

