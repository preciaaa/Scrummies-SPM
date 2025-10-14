// backend/server.js
import dotenv from 'dotenv';
dotenv.config();

import './lib/recurringTasks.js';
import express from 'express';
import cors from 'cors';
import userRoutes from './routes/profiles.js';
import taskRoutes from './routes/tasks.js';
import projectRoutes from './routes/projects.js';
import reportRoutes from './routes/reports.js';
import commentRoutes from './routes/comments.js';
import notificationRoutes from './routes/notifications.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
    res.json({ message: 'Backend is running!' });
});

// Use routes
app.use('/api/profiles', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/notifications', notificationRoutes);

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});