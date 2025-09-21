const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Configure CORS for containerized environment
const corsOptions = {
    origin: [
        'http://localhost:5173',  // Local development
        'http://frontend:5173',   // Docker container communication
        process.env.CORS_ORIGIN   // Environment-specific origin
    ].filter(Boolean),
    credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ message: 'Backend is running in Docker!' });
}); 

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
