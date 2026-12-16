import { Router } from 'express';
import { listCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { protect, authorize } from '../middleware/auth.js';

const r = Router();

r.get('/', listCategories);

r.post('/', protect, authorize('admin', 'editor'), createCategory);

r.patch('/:id', protect, authorize('admin', 'editor'), updateCategory);

r.delete('/:id', protect, authorize('admin'), deleteCategory);

export default r;
