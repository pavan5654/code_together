import * as Y from 'yjs';
import { Room } from '../models/Room.js';
import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';
import { findRoomByIdentifier, isRoomMember } from './roomService.js';
import { createInitialFiles } from '../utils/starterTemplates.js';

const buildSnapshotFromFiles = (files) => {
  const ydoc = new Y.Doc();
  const metaMap = ydoc.getMap('filesMeta');

  files.forEach((file, index) => {
    const ytext = ydoc.getText(`file:${file.id}`);
    if (file.content) {
      ytext.insert(0, file.content);
    }
    metaMap.set(file.id, {
      id: file.id,
      name: file.name,
      language: file.language,
      order: index,
    });
  });

  return Buffer.from(Y.encodeStateAsUpdate(ydoc));
};

export const getWorkspace = async (identifier, userId) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomMember(room, userId)) {
    throw new AppError('You must be a member of this room to access its workspace.', 403, 'FORBIDDEN');
  }

  let workspace = await Workspace.findOne({ roomId: room._id });
  if (!workspace) {
    const initial = createInitialFiles(room.language, room.title);
    workspace = await Workspace.create({
      roomId: room._id,
      files: initial.files,
      activeFile: initial.activeFile,
      snapshot: buildSnapshotFromFiles(initial.files),
    });
  }

  return workspace;
};

export const saveWorkspace = async (identifier, userId, payload) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomMember(room, userId)) {
    throw new AppError('You must be a member of this room to save its workspace.', 403, 'FORBIDDEN');
  }

  const normalizedFiles = payload.files.map((file) => ({
    id: file.id,
    name: file.name.trim(),
    language: file.language || 'plaintext',
    content: file.content ?? '',
    updatedAt: new Date(),
  }));

  const activeFile =
    payload.activeFile && normalizedFiles.some((f) => f.id === payload.activeFile)
      ? payload.activeFile
      : normalizedFiles[0]?.id || '';

  let snapshotBuffer = null;
  if (payload.snapshot) {
    snapshotBuffer = Buffer.from(payload.snapshot, 'base64');
  } else {
    snapshotBuffer = buildSnapshotFromFiles(normalizedFiles);
  }

  const workspace = await Workspace.findOneAndUpdate(
    { roomId: room._id },
    {
      $set: {
        files: normalizedFiles,
        activeFile,
        snapshot: snapshotBuffer,
      },
    },
    { new: true, upsert: true, runValidators: true }
  );

  await Room.updateOne({ _id: room._id }, { $set: { updatedAt: new Date() } });

  return workspace;
};

