import { Router } from 'express';
import { listComments, createComment, updateComment, deleteComment, adminComments, moderateComment } from '../controllers/commentController.js';
import { protect, authorize, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/news/:newsId', optionalAuth, listComments);

router.post('/', protect, createComment);

router.get('/admin/all', protect, authorize('admin', 'moderator'), adminComments);

router.patch('/:id/moderation', protect, authorize('admin', 'moderator'), moderateComment);

router.patch('/:id', protect, updateComment);

router.delete('/:id', protect, deleteComment);

export default router;
