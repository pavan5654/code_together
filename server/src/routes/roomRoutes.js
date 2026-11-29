import { Router } from 'express';
import {
  create,
  list,
  getById,
  join,
  update,
  leave,
  removeMember,
  remove,
  getMessages,
} from '../controllers/roomController.js';
import { fetchWorkspace, updateWorkspace } from '../controllers/workspaceController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createRoomSchema,
  updateRoomSchema,
  updateWorkspaceSchema,
} from '../utils/validators.js';

const router = Router();

router.use(protect);

router.post('/', validate(createRoomSchema), create);
router.get('/', list);
router.get('/:roomId', getById);
router.patch('/:roomId', validate(updateRoomSchema), update);
router.delete('/:roomId', remove);

router.post('/:roomId/join', join);
router.post('/:roomId/leave', leave);
router.delete('/:roomId/members/:userId', removeMember);

router.get('/:roomId/workspace', fetchWorkspace);
router.put('/:roomId/workspace', validate(updateWorkspaceSchema), updateWorkspace);

router.get('/:roomId/messages', getMessages);

export default router;

