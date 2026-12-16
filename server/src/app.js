import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'node:path';
import authRoutes from './routes/authRoutes.js';
import newsRoutes from './routes/newsRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import interactionRoutes from './routes/interactionRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import { notFound, errorHandler } from './middleware/errors.js';

const app = express();

app.use(helmet({
  crossOriginResourcePolicy: {
    policy: 'cross-origin'
  }
}));

app.use(cors({
  origin: process.env.CLIENT_ORIGIN?.split(',') || 'http://localhost:5173',
  credentials: true
}));

app.use(compression());

app.use(express.json({
  limit: '2mb'
}));

app.use(express.urlencoded({
  extended: true
}));

app.use(cookieParser());

app.use(morgan('dev'));

app.use('/uploads', express.static(path.resolve('uploads')));

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
}), authRoutes);

app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  service: 'news-portal-api',
  time: new Date().toISOString()
}));

app.use('/api/news', newsRoutes);

app.use('/api/categories', categoryRoutes);

app.use('/api/comments', commentRoutes);

app.use('/api/users', userRoutes);

app.use('/api/interactions', interactionRoutes);

app.use('/api/admin', adminRoutes);

app.use('/api/analytics', analyticsRoutes);

try {
  const spec = YAML.load('./openapi.yaml');
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
} catch (e) {
  console.warn('Swagger spec not loaded:', e.message);
}

app.use(notFound);

app.use(errorHandler);

export default app;
