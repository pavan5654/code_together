import { useState } from 'react';
import {
  FileCode2,
  FilePlus,
  Pencil,
  Trash2,
  Check,
  X,
  FolderOpen,
} from 'lucide-react';
import { getLanguageMeta } from '../../utils/languages';

export const FileExplorer = ({
  files,
  activeFileId,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
}) => {
  const [creating, setCreating] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const created = onCreateFile(newFileName);
    if (created) {
      setNewFileName('');
      setCreating(false);
    }
  };

  const handleRenameSubmit = (e, fileId) => {
    e.preventDefault();
    if (!renameValue.trim()) return;
    const ok = onRenameFile(fileId, renameValue);
    if (ok) {
      setRenamingId(null);
      setRenameValue('');
    }
  };

  return (
    <aside className="w-60 shrink-0 bg-[#111622] border-r border-[#1F293D] flex flex-col select-none">
      <div className="h-10 px-3 border-b border-[#1F293D] flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8B949E]">
          <FolderOpen className="h-3.5 w-3.5 text-[#2F81F7]" />
          <span>Explorer</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setNewFileName('');
          }}
          title="Add file"
          className="p-1 rounded-md text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1D2538] transition-colors cursor-pointer"
        >
          <FilePlus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {creating && (
          <form onSubmit={handleCreateSubmit} className="flex items-center gap-1 px-1.5 py-1">
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="utils.js"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Escape') setCreating(false);
              }}
              className="flex-1 min-w-0 rounded bg-[#0B0F17] border border-[#2F81F7] px-2 py-1 text-xs font-mono text-[#E6EDF3] focus:outline-none"
            />
            <button
              type="submit"
              className="p-1 text-[#3FB950] hover:bg-[#1D2538] rounded cursor-pointer"
              title="Create"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="p-1 text-[#8B949E] hover:bg-[#1D2538] rounded cursor-pointer"
              title="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        {files.map((file) => {
          const isActive = file.id === activeFileId;
          const lang = getLanguageMeta(file.language);

          if (renamingId === file.id) {
            return (
              <form
                key={file.id}
                onSubmit={(e) => handleRenameSubmit(e, file.id)}
                className="flex items-center gap-1 px-1.5 py-1"
              >
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setRenamingId(null);
                  }}
                  className="flex-1 min-w-0 rounded bg-[#0B0F17] border border-[#2F81F7] px-2 py-1 text-xs font-mono text-[#E6EDF3] focus:outline-none"
                />
                <button
                  type="submit"
                  className="p-1 text-[#3FB950] hover:bg-[#1D2538] rounded cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingId(null)}
                  className="p-1 text-[#8B949E] hover:bg-[#1D2538] rounded cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            );
          }

          return (
            <div
              key={file.id}
              onClick={() => onSelectFile(file.id)}
              className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#1B2437] text-[#E6EDF3] border border-[#2A344B]'
                  : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#161C2B] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileCode2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: lang.color }}
                />
                <span className="truncate font-mono text-[12px]">{file.name}</span>
              </div>

              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingId(file.id);
                    setRenameValue(file.name);
                  }}
                  title="Rename file"
                  className="p-1 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#222B3E] cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteFile(file.id);
                    }}
                    title="Delete file"
                    className="p-1 rounded text-[#8B949E] hover:text-[#F85149] hover:bg-[#F85149]/10 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

