import crypto from 'crypto';

export const SUPPORTED_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', extension: 'js' },
  { id: 'typescript', label: 'TypeScript', extension: 'ts' },
  { id: 'python', label: 'Python', extension: 'py' },
  { id: 'cpp', label: 'C++', extension: 'cpp' },
  { id: 'c', label: 'C', extension: 'c' },
  { id: 'java', label: 'Java', extension: 'java' },
  { id: 'json', label: 'JSON', extension: 'json' },
  { id: 'markdown', label: 'Markdown', extension: 'md' },
];

const TEMPLATES = {
  javascript: {
    name: 'index.js',
    language: 'javascript',
    content: `// Welcome to CodeTogether!\n// Collaborate in real time with your team.\n\nfunction greet(name) {\n  return \`Hello, \${name}! Ready to build together.\`;\n}\n\nconsole.log(greet('Developer'));\n`,
  },
  typescript: {
    name: 'index.ts',
    language: 'typescript',
    content: `// Welcome to CodeTogether (TypeScript)\n\ninterface Participant {\n  name: string;\n  role: 'owner' | 'editor';\n}\n\nfunction greet(user: Participant): string {\n  return \`Hello, \${user.name} (\${user.role})!\`;\n}\n\nconsole.log(greet({ name: 'Developer', role: 'owner' }));\n`,
  },
  python: {
    name: 'main.py',
    language: 'python',
    content: `# Welcome to CodeTogether!\n# Collaborate in real time with your team.\n\ndef greet(name: str) -> str:\n    return f"Hello, {name}! Ready to build together."\n\nif __name__ == "__main__":\n    print(greet("Developer"))\n`,
  },
  cpp: {
    name: 'main.cpp',
    language: 'cpp',
    content: `#include <iostream>\n#include <string>\n\nint main() {\n    std::string name = "Developer";\n    std::cout << "Hello, " << name << "! Ready to build together." << std::endl;\n    return 0;\n}\n`,
  },
  c: {
    name: 'main.c',
    language: 'c',
    content: `#include <stdio.h>\n\nint main(void) {\n    const char *name = "Developer";\n    printf("Hello, %s! Ready to build together.\\n", name);\n    return 0;\n}\n`,
  },
  java: {
    name: 'Main.java',
    language: 'java',
    content: `public class Main {\n    public static void main(String[] args) {\n        String name = "Developer";\n        System.out.println("Hello, " + name + "! Ready to build together.");\n    }\n}\n`,
  },
};

export const createInitialFiles = (language = 'javascript', roomTitle = 'Project') => {
  const starter = TEMPLATES[language] || TEMPLATES.javascript;
  const mainFileId = crypto.randomUUID();
  const readmeId = crypto.randomUUID();

  return {
    activeFile: mainFileId,
    files: [
      {
        id: mainFileId,
        name: starter.name,
        language: starter.language,
        content: starter.content,
      },
      {
        id: readmeId,
        name: 'README.md',
        language: 'markdown',
        content: `# ${roomTitle}\n\nCreated in **CodeTogether**.\n\n- Share the Room ID or invite link with collaborators.\n- Edit files together with conflict-free Yjs syncing.\n- Use \`Save\` to persist a workspace snapshot to MongoDB.\n`,
      },
    ],
  };
};

export const inferLanguageFromFilename = (filename = '') => {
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

