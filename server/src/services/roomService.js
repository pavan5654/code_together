import mongoose from 'mongoose';
import * as Y from 'yjs';
import { Room } from '../models/Room.js';
import { Workspace } from '../models/Workspace.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { AppError } from '../utils/AppError.js';
import { generateRoomCode } from '../utils/roomCode.js';
import { createInitialFiles } from '../utils/starterTemplates.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const findRoomByIdentifier = async (identifier) => {
  const value = String(identifier || '').trim();
  if (!value) {
    throw new AppError('Room identifier is required.', 400, 'INVALID_ROOM_ID');
  }

  let room = null;
  if (OBJECT_ID_REGEX.test(value)) {
    room = await Room.findById(value);
  }
  if (!room) {
    room = await Room.findOne({ roomCode: value.toUpperCase() });
  }
  if (!room) {
    throw new AppError('Coding room not found.', 404, 'ROOM_NOT_FOUND');
  }
  return room;
};

export const isRoomMember = (room, userId) => {
  const target = userId.toString();
  if (room.owner.toString() === target) return true;
  return room.members.some((m) => {
    const memberId = m.user?._id ? m.user._id.toString() : m.user.toString();
    return memberId === target;
  });
};

export const isRoomOwner = (room, userId) => {
  const ownerId = room.owner?._id ? room.owner._id.toString() : room.owner.toString();
  return ownerId === userId.toString();
};

const populateRoomQuery = (query) =>
  query
    .populate('owner', 'name email createdAt')
    .populate('members.user', 'name email createdAt');

const generateUniqueRoomCode = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateRoomCode(8);
    const exists = await Room.exists({ roomCode: candidate });
    if (!exists) return candidate;
  }
  throw new AppError('Unable to generate a unique room code.', 500, 'ROOM_CODE_ERROR');
};

const createSeededSnapshot = (files) => {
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

export const createRoom = async ({ title, language, visibility, ownerId }) => {
  const roomCode = await generateUniqueRoomCode();
  const room = await Room.create({
    roomCode,
    title: title.trim(),
    owner: ownerId,
    members: [
      {
        user: ownerId,
        role: 'owner',
        joinedAt: new Date(),
        lastAccessedAt: new Date(),
      },
    ],
    language,
    visibility,
  });

  const initial = createInitialFiles(language, title.trim());
  const snapshot = createSeededSnapshot(initial.files);

  await Workspace.create({
    roomId: room._id,
    files: initial.files,
    activeFile: initial.activeFile,
    snapshot,
  });

  const populated = await populateRoomQuery(Room.findById(room._id));
  return populated;
};

export const listRoomsForUser = async (userId) => {
  const myRooms = await populateRoomQuery(
    Room.find({ 'members.user': userId }).sort({ updatedAt: -1 }).limit(50)
  );

  const publicRooms = await populateRoomQuery(
    Room.find({
      visibility: 'public',
      'members.user': { $ne: userId },
    })
      .sort({ updatedAt: -1 })
      .limit(20)
  );

  return { myRooms, publicRooms };
};

export const getRoomDetails = async (identifier, userId) => {
  const baseRoom = await findRoomByIdentifier(identifier);
  const member = isRoomMember(baseRoom, userId);

  if (baseRoom.visibility === 'private' && !member) {
    throw new AppError('You do not have permission to access this private room.', 403, 'FORBIDDEN');
  }

  if (member) {
    await Room.updateOne(
      { _id: baseRoom._id, 'members.user': userId },
      { $set: { 'members.$.lastAccessedAt': new Date() } }
    );
  }

  return populateRoomQuery(Room.findById(baseRoom._id));
};

export const joinRoom = async (identifier, userId) => {
  const value = String(identifier || '').trim();
  const room = await findRoomByIdentifier(value);
  const alreadyMember = isRoomMember(room, userId);

  if (!alreadyMember) {
    const joinedViaCode = value.toUpperCase() === room.roomCode;
    if (room.visibility === 'private' && !joinedViaCode) {
      throw new AppError(
        'This room is private. Join using a valid room invite code or link.',
        403,
        'FORBIDDEN'
      );
    }

    room.members.push({
      user: new mongoose.Types.ObjectId(userId),
      role: 'editor',
      joinedAt: new Date(),
      lastAccessedAt: new Date(),
    });
    await room.save();
  } else {
    await Room.updateOne(
      { _id: room._id, 'members.user': userId },
      { $set: { 'members.$.lastAccessedAt': new Date() } }
    );
  }

  return populateRoomQuery(Room.findById(room._id));
};

export const updateRoomDetails = async (identifier, userId, updates) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomOwner(room, userId)) {
    throw new AppError('Only the room owner can update room settings.', 403, 'FORBIDDEN');
  }

  if (updates.title !== undefined) room.title = updates.title.trim();
  if (updates.language !== undefined) room.language = updates.language;
  if (updates.visibility !== undefined) room.visibility = updates.visibility;

  await room.save();
  return populateRoomQuery(Room.findById(room._id));
};

export const leaveRoom = async (identifier, userId) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomMember(room, userId)) {
    throw new AppError('You are not a member of this room.', 400, 'NOT_A_MEMBER');
  }

  if (isRoomOwner(room, userId)) {
    throw new AppError(
      'Room owners cannot leave their own room. Delete the room instead.',
      400,
      'OWNER_CANNOT_LEAVE'
    );
  }

  room.members = room.members.filter((m) => m.user.toString() !== userId.toString());
  await room.save();
  return { roomId: room._id.toString(), roomCode: room.roomCode };
};

export const removeParticipant = async (identifier, ownerId, targetUserId) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomOwner(room, ownerId)) {
    throw new AppError('Only the room owner can remove participants.', 403, 'FORBIDDEN');
  }

  if (ownerId.toString() === targetUserId.toString()) {
    throw new AppError('Owner cannot remove themselves from the room.', 400, 'INVALID_OPERATION');
  }

  const existed = room.members.some((m) => m.user.toString() === targetUserId.toString());
  if (!existed) {
    throw new AppError('Participant is not a member of this room.', 404, 'MEMBER_NOT_FOUND');
  }

  room.members = room.members.filter((m) => m.user.toString() !== targetUserId.toString());
  await room.save();

  return populateRoomQuery(Room.findById(room._id));
};

export const deleteRoom = async (identifier, userId) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomOwner(room, userId)) {
    throw new AppError('Only the room owner can delete this room.', 403, 'FORBIDDEN');
  }

  await Promise.all([
    Workspace.deleteOne({ roomId: room._id }),
    ChatMessage.deleteMany({ roomId: room._id }),
    Room.deleteOne({ _id: room._id }),
  ]);

  return { roomId: room._id.toString(), roomCode: room.roomCode };
};

export const getRoomMessages = async (identifier, userId, limit = 100) => {
  const room = await findRoomByIdentifier(identifier);
  if (!isRoomMember(room, userId)) {
    throw new AppError('Room membership is required to view messages.', 403, 'FORBIDDEN');
  }

  const messages = await ChatMessage.find({ roomId: room._id })
    .sort({ createdAt: 1 })
    .limit(limit)
    .populate('sender', 'name email');

  return messages.map((doc) => {
    const obj = doc.toJSON();
    const senderId = obj.sender?._id ? obj.sender._id.toString() : obj.sender?.toString() || '';
    const senderName = obj.sender?.name || obj.senderName || 'Developer';
    return {
      ...obj,
      senderId,
      senderName,
    };
  });
};

