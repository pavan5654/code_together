import { translateCode, getTranslationStatus } from '../services/translationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { findRoomByIdentifier, isRoomMember } from '../services/roomService.js';
import { AppError } from '../utils/AppError.js';

export const status = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: getTranslationStatus(),
  });
});

export const translate = asyncHandler(async (req, res) => {
  if (req.body.roomId) {
    const room = await findRoomByIdentifier(req.body.roomId);
    if (!isRoomMember(room, req.user._id)) {
      throw new AppError('Room membership is required to translate room code.', 403, 'FORBIDDEN');
    }
  }

  const result = await translateCode(req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

