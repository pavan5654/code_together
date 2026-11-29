import { useEffect, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import { MonacoBinding } from 'y-monaco';
import { Play, Palette, Code, WrapText, Loader2 } from 'lucide-react';
import {
  EDITOR_THEMES,
  EXECUTABLE_LANGUAGES,
  LANGUAGES,
  getLanguageMeta,
} from '../../utils/languages';

// Bundle Monaco locally so it never fails on offline/CDN environments
loader.config({ monaco });

const defineCustomTheme = (monacoInstance) => {
  monacoInstance.editor.defineTheme('codetogether-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6E7681', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'FF7B72' },
      { token: 'string', foreground: 'A5D6FF' },
      { token: 'number', foreground: '79C0FF' },
      { token: 'type', foreground: 'FFA657' },
    ],
    colors: {
      'editor.background': '#0B0F17',
      'editor.foreground': '#E6EDF3',
      'editor.lineHighlightBackground': '#131A29',
      'editorLineNumber.foreground': '#485263',
      'editorLineNumber.activeForeground': '#E6EDF3',
      'editor.selectionBackground': '#2F81F744',
      'editorCursor.foreground': '#2F81F7',
      'editorIndentGuide.background': '#1D2538',
      'editorIndentGuide.activeBackground': '#2F81F766',
    },
  });
};

export const CodeEditorPane = ({
  files,
  activeFile,
  ydoc,
  awareness,
  synced,
  getFileText,
  onSelectFile,
  onChangeFileLanguage,
  onNotifyActiveFile,
  onRunCode,
  executing,
}) => {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const bindingRef = useRef(null);

  const [theme, setTheme] = useState('codetogether-dark');
  const [wordWrap, setWordWrap] = useState('on');
  const [editorReady, setEditorReady] = useState(false);

  const handleEditorDidMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;
    defineCustomTheme(monacoInstance);
    monacoInstance.editor.setTheme(theme);
    setEditorReady(true);
  };

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(theme);
    }
  }, [theme]);

  // Attach/re-attach Yjs MonacoBinding whenever activeFile or sync state changes
  useEffect(() => {
    const editor = editorRef.current;
    const monacoInstance = monacoRef.current;
    if (!editorReady || !editor || !monacoInstance || !activeFile) return undefined;

    if (bindingRef.current) {
      bindingRef.current.destroy();
      bindingRef.current = null;
    }

    const ytext = getFileText(activeFile.id);
    const modelUri = monacoInstance.Uri.parse(`inmemory://codetogether/${activeFile.id}`);
    let model = monacoInstance.editor.getModel(modelUri);
    const monacoLanguage = activeFile.language || 'plaintext';

    if (!model) {
      model = monacoInstance.editor.createModel(ytext.toString(), monacoLanguage, modelUri);
    } else {
      monacoInstance.editor.setModelLanguage(model, monacoLanguage);
    }

    editor.setModel(model);

    const binding = new MonacoBinding(ytext, model, new Set([editor]), awareness);
    bindingRef.current = binding;

    onNotifyActiveFile?.(activeFile.name);

    return () => {
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
    };
  }, [editorReady, activeFile?.id, activeFile?.language, activeFile?.name, ydoc, awareness, synced, getFileText, onNotifyActiveFile]);

  // Clean up models on unmount
  useEffect(() => {
    return () => {
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
      if (monacoRef.current) {
        monacoRef.current.editor.getModels().forEach((m) => m.dispose());
      }
    };
  }, []);

  const canRun = activeFile && EXECUTABLE_LANGUAGES.includes(activeFile.language);

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#0B0F17]">
      {/* Tab Bar & Editor Controls */}
      <div className="h-10 shrink-0 bg-[#111622] border-b border-[#1F293D] flex items-center justify-between gap-2 px-2">
        {/* Open File Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          {files.map((file) => {
            const isActive = file.id === activeFile?.id;
            const lang = getLanguageMeta(file.language);
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => onSelectFile(file.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0B0F17] text-[#E6EDF3] border border-[#2A344B]'
                    : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#161C2B]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: lang.color }}
                />
                <span>{file.name}</span>
              </button>
            );
          })}
        </div>

        {/* Editor Toolbar */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeFile && (
            <div className="hidden sm:flex items-center gap-1 bg-[#0B0F17] border border-[#222B3E] rounded-md px-2 py-1">
              <Code className="h-3 w-3 text-[#8B949E]" />
              <select
                value={activeFile.language}
                onChange={(e) => onChangeFileLanguage(activeFile.id, e.target.value)}
                aria-label="Editor language"
                className="bg-transparent text-[11px] text-[#C9D1D9] focus:outline-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#111622]">
                    {l.label}
                  </option>
                ))}
                <option value="json" className="bg-[#111622]">
                  JSON
                </option>
                <option value="markdown" className="bg-[#111622]">
                  Markdown
                </option>
                <option value="html" className="bg-[#111622]">
                  HTML
                </option>
                <option value="css" className="bg-[#111622]">
                  CSS
                </option>
                <option value="plaintext" className="bg-[#111622]">
                  Plain Text
                </option>
              </select>
            </div>
          )}

          <div className="hidden md:flex items-center gap-1 bg-[#0B0F17] border border-[#222B3E] rounded-md px-2 py-1">
            <Palette className="h-3 w-3 text-[#8B949E]" />
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              aria-label="Editor theme"
              className="bg-transparent text-[11px] text-[#C9D1D9] focus:outline-none cursor-pointer"
            >
              {EDITOR_THEMES.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#111622]">
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setWordWrap((w) => (w === 'on' ? 'off' : 'on'))}
            title={`Word wrap: ${wordWrap}`}
            className={`p-1.5 rounded-md border text-xs transition-colors cursor-pointer ${
              wordWrap === 'on'
                ? 'bg-[#1B2437] border-[#2A344B] text-[#79C0FF]'
                : 'bg-[#0B0F17] border-[#222B3E] text-[#8B949E]'
            }`}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!canRun || executing}
            onClick={() => {
              const code = activeFile ? getFileText(activeFile.id).toString() : '';
              onRunCode({ language: activeFile?.language, code });
            }}
            title={
              canRun
                ? `Run ${activeFile?.name} via Judge0`
                : 'Select a JS, TS, Python, C++, C, or Java file to run'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#2F81F7] hover:bg-[#388BFD] disabled:opacity-40 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            {executing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>Run</span>
          </button>
        </div>
      </div>

      {/* Monaco Editor Surface */}
      <div className="flex-1 min-h-0 relative">
        {!activeFile ? (
          <div className="h-full flex items-center justify-center text-xs text-[#8B949E]">
            Select or create a file in the Explorer to start coding.
          </div>
        ) : (
          <Editor
            height="100%"
            theme={theme}
            onMount={handleEditorDidMount}
            loading={
              <div className="h-full flex items-center justify-center text-xs text-[#8B949E]">
                Loading Monaco Editor...
              </div>
            }
            options={{
              fontSize: 14,
              fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
              fontLigatures: true,
              lineNumbers: 'on',
              tabSize: 2,
              insertSpaces: true,
              automaticLayout: true,
              minimap: { enabled: true },
              scrollBeyondLastLine: false,
              smoothScrolling: true,
              cursorBlinking: 'smooth',
              padding: { top: 12, bottom: 12 },
              wordWrap,
              bracketPairColorization: { enabled: true },
              renderWhitespace: 'selection',
            }}
          />
        )}
      </div>
    </div>
  );
};

