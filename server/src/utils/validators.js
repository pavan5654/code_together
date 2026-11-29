import { z } from 'zod';

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .max(128, 'Password is too long'),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const createRoomSchema = {
  body: z.object({
    title: z.string().trim().min(2, 'Room name must be at least 2 characters').max(80),
    language: z
      .enum(['javascript', 'typescript', 'python', 'cpp', 'c', 'java'])
      .default('javascript'),
    visibility: z.enum(['public', 'private']).default('private'),
  }),
};

export const updateRoomSchema = {
  body: z
    .object({
      title: z.string().trim().min(2).max(80).optional(),
      language: z.enum(['javascript', 'typescript', 'python', 'cpp', 'c', 'java']).optional(),
      visibility: z.enum(['public', 'private']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update the room',
    }),
};

export const workspaceFileSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1, 'Filename is required').max(120),
  language: z.string().trim().min(1).max(40).default('plaintext'),
  content: z.string().max(500000, 'File content exceeds size limit').default(''),
});

export const updateWorkspaceSchema = {
  body: z.object({
    files: z.array(workspaceFileSchema).min(1, 'Workspace must contain at least one file').max(50),
    activeFile: z.string().trim().min(1).max(100).optional(),
    snapshot: z.string().optional(),
  }),
};

export const executeCodeSchema = {
  body: z.object({
    language: z.enum(['javascript', 'typescript', 'python', 'cpp', 'c', 'java']),
    code: z.string().min(1, 'Code cannot be empty').max(100000, 'Code size exceeds limit'),
    stdin: z.string().max(20000).optional().default(''),
    roomId: z.string().trim().optional(),
  }),
};

const TRANSLATABLE_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'cpp',
  'c',
  'java',
  'json',
  'markdown',
  'html',
  'css',
  'plaintext',
];

export const translateCodeSchema = {
  body: z.object({
    sourceLanguage: z.enum(TRANSLATABLE_LANGUAGES),
    targetLanguage: z.enum(TRANSLATABLE_LANGUAGES),
    code: z.string().min(1, 'Code cannot be empty').max(100000, 'Code size exceeds limit'),
    roomId: z.string().trim().optional(),
  }),
};

