import { Router } from 'express';
import { addFavorite, removeFavorite, setLike } from '../controllers/interactionController.js';
import { protect } from '../middleware/auth.js';

const r = Router();

r.put('/:newsId/favorite', protect, addFavorite);

r.delete('/:newsId/favorite', protect, removeFavorite);

r.put('/:newsId/like', protect, setLike);

export default r;
