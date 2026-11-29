export const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', ext: 'js', badge: 'JS', color: '#F7DF1E' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts', badge: 'TS', color: '#3178C6' },
  { id: 'python', label: 'Python', ext: 'py', badge: 'PY', color: '#3776AB' },
  { id: 'cpp', label: 'C++', ext: 'cpp', badge: 'C++', color: '#00599C' },
  { id: 'c', label: 'C', ext: 'c', badge: 'C', color: '#A8B9CC' },
  { id: 'java', label: 'Java', ext: 'java', badge: 'JAVA', color: '#ED8B00' },
];

export const EXTRA_LANGUAGES = [
  { id: 'json', label: 'JSON', ext: 'json', badge: 'JSON', color: '#8B949E' },
  { id: 'markdown', label: 'Markdown', ext: 'md', badge: 'MD', color: '#79C0FF' },
  { id: 'html', label: 'HTML', ext: 'html', badge: 'HTML', color: '#E34C26' },
  { id: 'css', label: 'CSS', ext: 'css', badge: 'CSS', color: '#563D7C' },
  { id: 'plaintext', label: 'Plain Text', ext: 'txt', badge: 'TXT', color: '#8B949E' },
];

export const ALL_EDITOR_LANGUAGES = [...LANGUAGES, ...EXTRA_LANGUAGES];

export const EXECUTABLE_LANGUAGES = ['javascript', 'typescript', 'python', 'cpp', 'c', 'java'];

export const EDITOR_THEMES = [
  { id: 'codetogether-dark', label: 'CodeTogether Dark' },
  { id: 'vs-dark', label: 'VS Code Dark' },
  { id: 'hc-black', label: 'High Contrast Dark' },
  { id: 'vs', label: 'Light' },
];

export const STARTER_TEMPLATES = {
  javascript: `// Welcome to CodeTogether!\n// Collaborate in real time with your team.\n\nfunction greet(name) {\n  return \`Hello, \${name}! Ready to build together.\`;\n}\n\nconsole.log(greet('Developer'));\n`,
  typescript: `// Welcome to CodeTogether (TypeScript)\n\ninterface Participant {\n  name: string;\n  role: 'owner' | 'editor';\n}\n\nfunction greet(user: Participant): string {\n  return \`Hello, \${user.name} (\${user.role})!\`;\n}\n\nconsole.log(greet({ name: 'Developer', role: 'owner' }));\n`,
  python: `# Welcome to CodeTogether!\n# Collaborate in real time with your team.\n\ndef greet(name: str) -> str:\n    return f"Hello, {name}! Ready to build together."\n\nif __name__ == "__main__":\n    print(greet("Developer"))\n`,
  cpp: `#include <iostream>\n#include <string>\n\nint main() {\n    std::string name = "Developer";\n    std::cout << "Hello, " << name << "! Ready to build together." << std::endl;\n    return 0;\n}\n`,
  c: `#include <stdio.h>\n\nint main(void) {\n    const char *name = "Developer";\n    printf("Hello, %s! Ready to build together.\\n", name);\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        String name = "Developer";\n        System.out.println("Hello, " + name + "! Ready to build together.");\n    }\n}\n`,
  json: `{\n  "name": "codetogether-workspace",\n  "version": "1.0.0"\n}\n`,
  markdown: `# Notes\n\nWrite collaborative documentation here.\n`,
  html: `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <title>CodeTogether</title>\n  </head>\n  <body>\n    <h1>Hello, Developer!</h1>\n  </body>\n</html>\n`,
  css: `body {\n  font-family: system-ui, sans-serif;\n  background-color: #0b0f17;\n  color: #e6edf3;\n}\n`,
  plaintext: '',
};

export const getStarterTemplate = (langId) => STARTER_TEMPLATES[langId] ?? '';

export const getLanguageMeta = (langId) =>
  ALL_EDITOR_LANGUAGES.find((l) => l.id === langId) || {
    id: langId || 'plaintext',
    label: langId || 'Plain Text',
    ext: 'txt',
    badge: (langId || 'TXT').slice(0, 4).toUpperCase(),
    color: '#8B949E',
  };

export const inferLanguageFromName = (filename = '') => {
  const ext = filename.split('.').pop()?.toLowerCase();
  const map = {
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    py: 'python',
    c: 'c',
    cpp: 'cpp',
    cc: 'cpp',
    cxx: 'cpp',
    h: 'cpp',
    hpp: 'cpp',
    java: 'java',
    json: 'json',
    md: 'markdown',
    html: 'html',
    css: 'css',
    sql: 'sql',
  };
  return map[ext] || 'plaintext';
};

export const buildConvertedFilename = (currentName = 'main', targetLanguage, otherFileNames = []) => {
  const meta = getLanguageMeta(targetLanguage);
  const targetExt = meta.ext || 'txt';

  const trimmed = currentName.trim() || 'main';
  const dotIndex = trimmed.lastIndexOf('.');
  let stem = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;

  if (targetLanguage === 'java') {
    if (stem.toLowerCase() === 'main' || stem.toLowerCase() === 'index') {
      stem = 'Main';
    } else {
      stem = stem.charAt(0).toUpperCase() + stem.slice(1);
    }
  } else if (stem === 'Main') {
    stem = 'main';
  }

  const taken = new Set(otherFileNames.map((n) => n.toLowerCase()));
  let candidate = `${stem}.${targetExt}`;
  let counter = 2;
  while (taken.has(candidate.toLowerCase())) {
    candidate = `${stem}-${counter}.${targetExt}`;
    counter += 1;
  }

  return candidate;
};
