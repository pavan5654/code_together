import { Router } from 'express';
import { translate, status } from '../controllers/translationController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { executeLimiter } from '../middleware/rateLimiter.js';
import { translateCodeSchema } from '../utils/validators.js';

const router = Router();

router.use(protect);

router.get('/status', status);
router.post('/', executeLimiter, validate(translateCodeSchema), translate);
router.post('/convert', executeLimiter, validate(translateCodeSchema), translate);

export default router;
