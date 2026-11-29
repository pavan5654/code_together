import {
  createRoom,
  listRoomsForUser,
  getRoomDetails,
  joinRoom,
  updateRoomDetails,
  leaveRoom,
  removeParticipant,
  deleteRoom,
  getRoomMessages,
} from '../services/roomService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getActiveParticipantCount, disconnectRoomUser, broadcastRoomDeleted } from '../services/collaborationService.js';

const attachPresenceCount = (roomDoc) => {
  const room = roomDoc.toJSON ? roomDoc.toJSON() : roomDoc;
  return {
    ...room,
    activeParticipants: getActiveParticipantCount(room._id.toString()),
  };
};

export const create = asyncHandler(async (req, res) => {
  const room = await createRoom({
    ...req.body,
    ownerId: req.user._id,
  });
  res.status(201).json({
    success: true,
    data: { room: attachPresenceCount(room) },
  });
});

export const list = asyncHandler(async (req, res) => {
  const { myRooms, publicRooms } = await listRoomsForUser(req.user._id);
  res.status(200).json({
    success: true,
    data: {
      myRooms: myRooms.map(attachPresenceCount),
      publicRooms: publicRooms.map(attachPresenceCount),
    },
  });
});

export const getById = asyncHandler(async (req, res) => {
  const room = await getRoomDetails(req.params.roomId, req.user._id);
  res.status(200).json({
    success: true,
    data: { room: attachPresenceCount(room) },
  });
});

export const join = asyncHandler(async (req, res) => {
  const room = await joinRoom(req.params.roomId, req.user._id);
  res.status(200).json({
    success: true,
    data: { room: attachPresenceCount(room) },
  });
});

export const update = asyncHandler(async (req, res) => {
  const room = await updateRoomDetails(req.params.roomId, req.user._id, req.body);
  res.status(200).json({
    success: true,
    data: { room: attachPresenceCount(room) },
  });
});

export const leave = asyncHandler(async (req, res) => {
  const result = await leaveRoom(req.params.roomId, req.user._id);
  disconnectRoomUser(result.roomId, req.user._id.toString(), 'You left the room.');
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  const room = await removeParticipant(req.params.roomId, req.user._id, req.params.userId);
  disconnectRoomUser(
    room._id.toString(),
    req.params.userId,
    'You were removed from the room by the owner.'
  );
  res.status(200).json({
    success: true,
    data: { room: attachPresenceCount(room) },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteRoom(req.params.roomId, req.user._id);
  broadcastRoomDeleted(result.roomId);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getMessages = asyncHandler(async (req, res) => {
  const messages = await getRoomMessages(req.params.roomId, req.user._id);
  res.status(200).json({
    success: true,
    data: { messages },
  });
});

