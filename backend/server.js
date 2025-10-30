// backend/server.js
import dotenv from 'dotenv';
dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env' });

import './lib/recurringTasks.js';
import './lib/dueTasks.js';
import express from 'express';
import cors from 'cors';
import userRoutes from './routes/profiles.js';
import taskRoutes from './routes/tasks.js';
import projectRoutes from './routes/projects.js';
import reportRoutes from './routes/reports.js';
import commentRoutes from './routes/comments.js';
import notificationRoutes from './routes/notifications.js';
import app from './app.js';

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});
