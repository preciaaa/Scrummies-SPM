// backend/app.js
import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/profiles.js';
import taskRoutes from './routes/tasks.js';
import projectRoutes from './routes/projects.js';
import reportRoutes from './routes/reports.js';
import commentRoutes from './routes/comments.js';
import notificationRoutes from './routes/notifications.js';
import activityRoutes from './routes/activity.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ message: 'Backend is running!' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profiles', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/activities', activityRoutes);

export default app;
