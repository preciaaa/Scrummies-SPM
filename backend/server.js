// backend/server.js
import dotenv from 'dotenv';
dotenv.config();

import './lib/recurringTasks.js';
import app from './app.js';

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});
