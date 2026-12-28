import { registrationFields } from '../config/policy.js';
import { jwtSecret } from '../config/environment.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/database.js';

export const register = async (req, res) => {
  const { username, email, password, role } = registrationFields(req.body);

  try {
    // Normalize email (trim and lowercase)
    const normalizedEmail = email?.trim().toLowerCase();
    const normalizedUsername = username?.trim();

    // Check if user already exists
    db.get('SELECT * FROM users WHERE email = ? OR username = ?', [normalizedEmail, normalizedUsername], async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (user) {
        return res.status(409).json({ error: user.email === normalizedEmail ? 'Email already registered' : 'Username already taken' });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert new user
      db.run(
        'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
        [normalizedUsername, normalizedEmail, hashedPassword, role],
        function(err) {
          if (['SQLITE_CONSTRAINT','23505'].includes(err?.code)) {
            return res.status(409).json({ error: 'Username or email already registered' });
          }
          if (err) {
            return res.status(500).json({ error: 'Failed to create user' });
          }

          const token = jwt.sign({ userId: this.lastID, role }, jwtSecret, {
            expiresIn: '7d',
          });

          res.status(201).json({
            message: 'User registered successfully',
            userId: this.lastID,
            token,
            role,
          });
        }
      );
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    // Normalize email (trim and lowercase)
    const normalizedEmail = email?.trim().toLowerCase();

    db.get('SELECT * FROM users WHERE email = ?', [normalizedEmail], async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign({ userId: user.id, role: user.role }, jwtSecret, {
        expiresIn: '7d',
      });

      res.json({
        message: 'Login successful',
        userId: user.id,
        token,
        role: user.role,
        username: user.username,
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const logout = (req, res) => {
  res.json({ message: 'Logout successful' });
};

export default { register, login, logout };
