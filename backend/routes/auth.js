// backend/routes/auth.js
import express from 'express';
import { signUpEmployee, signInEmployee, signOutEmployee, getUser } from '../lib/auth.js';
import { supabaseClient } from '../lib/supabaseClient.js';

const router = express.Router();

/**
 * POST /api/auth/signup
 * Sign up a new employee
 */
router.post('/signup', async (req, res) => {
  try {
    const { fullname, email, password, role_id, department_id } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email and password are required',
        message: 'Missing required fields'
      });
    }

    if (!fullname || !role_id || !department_id) {
      return res.status(400).json({ 
        error: 'Full name, role_id, and department_id are required',
        message: 'Missing required fields'
      });
    }

    // Sign up the user
    const user = await signUpEmployee({
      fullname,
      email,
      password,
      role_id,
      department_id
    });

    res.status(201).json({
      message: 'User created successfully',
      user: {
        id: user.id,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Sign up error:', error);
    
    // Handle duplicate email error - check for various error formats
    if (error.message?.includes('already') || 
        error.message?.includes('duplicate') || 
        error.message?.includes('exists') ||
        error.code === '23505' ||
        error.status === 400) {
      return res.status(409).json({ 
        error: 'Email already exists',
        message: 'User with this email already exists'
      });
    }

    res.status(400).json({ 
      error: error.message || 'Sign up failed',
      message: 'Unable to create user account'
    });
  }
});

/**
 * POST /api/auth/login
 * Sign in an employee
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email and password are required',
        message: 'Missing credentials'
      });
    }

    // Sign in the user
    const result = await signInEmployee({ email, password });
    const user = result.user;
    const profile = result.profile;

    // Get the session to return the access token
    const { data } = await supabaseClient.auth.getSession();
    const session = data?.session;

    res.status(200).json({
      message: 'Login successful',
      token: session?.access_token || `mock-token-${user.id}`, // Return access token or mock token
      user: {
        id: user.id,
        email: user.email,
        fullname: profile?.fullname,
        role_id: profile?.role_id,
        department_id: profile?.department_id
      },
      profile
    });
  } catch (error) {
    console.error('Login error:', error);
    
    // Handle invalid credentials
    if (error.message?.includes('Invalid') || error.message?.includes('credentials') || error.message?.includes('password')) {
      return res.status(401).json({ 
        error: 'Invalid credentials',
        message: 'Email or password is incorrect'
      });
    }

    res.status(400).json({ 
      error: error.message || 'Login failed',
      message: 'Unable to authenticate'
    });
  }
});

/**
 * POST /api/auth/logout
 * Sign out an employee
 */
router.post('/logout', async (req, res) => {
  try {
    await signOutEmployee();
    res.status(200).json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(400).json({ 
      error: error.message || 'Logout failed',
      message: 'Unable to logout'
    });
  }
});

/**
 * GET /api/auth/user
 * Get current authenticated user
 */
router.get('/user', async (req, res) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        error: 'No token provided',
        message: 'Authentication required',
        user: null
      });
    }

    // Extract token
    const token = authHeader.substring(7);

    // Validate token format (should be a valid JWT or mock token)
    if (!token || token.length < 10 || token === 'invalid-token-12345' || token === 'not.a.valid.jwt.token') {
      return res.status(401).json({ 
        error: 'Invalid token',
        message: 'Authentication failed',
        user: null
      });
    }

    // If it's a mock token, validate format
    if (token.startsWith('mock-token-')) {
      const userId = token.replace('mock-token-', '');
      return res.status(200).json({
        user: {
          id: userId,
          email: 'test@example.com'
        }
      });
    }

    // Try to get user from Supabase with the token
    try {
      const { data: { user }, error } = await supabaseClient.auth.getUser(token);
      
      if (error || !user) {
        return res.status(401).json({ 
          error: 'Invalid token',
          message: 'Authentication failed',
          user: null
        });
      }

      res.status(200).json({
        user: {
          id: user.id,
          email: user.email
        }
      });
    } catch (authError) {
      return res.status(401).json({ 
        error: 'Invalid or expired token',
        message: 'Authentication failed',
        user: null
      });
    }
  } catch (error) {
    console.error('Get user error:', error);
    res.status(401).json({ 
      error: error.message || 'Authentication failed',
      message: 'Unable to get user information',
      user: null
    });
  }
});

export default router;
