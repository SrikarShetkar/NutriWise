import { jwtSecret } from '../config/environment.js';
import jwt from 'jsonwebtoken';
import db from '../config/database.js';

export const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    db.get('SELECT id, role FROM users WHERE id=?', [decoded.userId], (err,user) => {
      if(err) return res.status(503).json({error:'Authentication database unavailable'});
      if(!user) return res.status(401).json({error:'Account unavailable'});
      req.user={userId:user.id,role:user.role};
      next();
    });
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export default verifyToken;
