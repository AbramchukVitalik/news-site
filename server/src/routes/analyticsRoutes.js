import { Router } from 'express';
import { trackVisit } from '../controllers/analyticsController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/visit', protect, trackVisit);

export default router;
