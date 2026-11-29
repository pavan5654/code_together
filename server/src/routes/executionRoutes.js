import { Router } from 'express';
import { run, status } from '../controllers/executionController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { executeLimiter } from '../middleware/rateLimiter.js';
import { executeCodeSchema } from '../utils/validators.js';

const router = Router();

router.use(protect);

router.get('/status', status);
router.post('/', executeLimiter, validate(executeCodeSchema), run);

export default router;

