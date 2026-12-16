import { Router } from 'express';
import { stats } from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const r = Router();

r.get('/stats', protect, authorize('admin'), stats);

export default r;
