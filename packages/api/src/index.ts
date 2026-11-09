import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import healthRouter from './routes/health';
import authRouter from './routes/auth';
import reportsRouter from './routes/reports';
import metaRouter from './routes/meta';
import usersRouter from './routes/users';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

app.use('/health', healthRouter);
app.use('/auth', authRouter);
app.use('/reports', reportsRouter);
app.use('/meta', metaRouter);
app.use('/users', usersRouter);

app.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'WardSignal API is running',
    version: '1.0.0',
    documentation: {
      health: 'GET /health',
      auth: 'POST /auth/register, POST /auth/login, GET /auth/me',
      reports: 'GET /reports, POST /reports, GET /reports/:id, PATCH /reports/:id/status',
      meta: 'GET /meta/categories, GET /meta/departments, GET /meta/stats'
    }
  });
});

app.listen(PORT, () => {
  console.log(`🚀 WardSignal API listening on port ${PORT}`);
});
