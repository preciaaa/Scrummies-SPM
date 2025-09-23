// backend/server.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const userRoutes = require('./routes/profiles');
const taskRoutes = require('./routes/tasks');
const projectRoutes = require('./routes/projects');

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

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});


// // backend/server.js
// const express = require('express');
// const cors = require('cors');
// const { supabaseAdmin } = require('./lib/supabaseAdmin');

// const app = express();

// // Health check endpoint
// app.get('/api/health', (req, res) => {
//     res.json({ message: 'Backend is running in Docker!' });
// }); 

// // Example: Admin endpoint to get all users (bypasses RLS)
// app.get('/api/admin/users', async (req, res) => {
//   try {
//     const { data, error } = await supabaseAdmin
//       .from('users')
//       .select('*');
    
//     if (error) throw error;
    
//     res.json({ users: data });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });

// // Example: Complex business logic endpoint
// app.post('/api/process-user-data', async (req, res) => {
//   try {
//     // Complex operations that require server-side processing
//     const { data, error } = await supabaseAdmin
//       .from('user_analytics')
//       .insert(processedData);
    
//     if (error) throw error;
    
//     res.json({ success: true, data });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });


// // const express = require('express');
// // const cors = require('cors');
// // require('dotenv').config();

// // const app = express();
// // const PORT = process.env.PORT || 5000;

// // // Configure CORS for containerized environment
// // const corsOptions = {
// //     origin: [
// //         'http://localhost:5173',  // Local development
// //         'http://frontend:5173',   // Docker container communication
// //         process.env.CORS_ORIGIN   // Environment-specific origin
// //     ].filter(Boolean),
// //     credentials: true
// // };

// // app.use(cors(corsOptions));
// // app.use(express.json());

// // // Health check endpoint
// // app.get('/api/health', (req, res) => {
// //     res.json({ message: 'Backend is running in Docker!' });
// // }); 

// // app.listen(PORT, '0.0.0.0', () => {
// //     console.log(`Server running on port ${PORT}`);
// // });
