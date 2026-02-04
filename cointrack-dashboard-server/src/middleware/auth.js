// src/middleware/auth.js

const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/response');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('JWT_SECRET is not defined in .env');
}

const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'No authorization token provided', 401);
    }

    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = { id: decoded.id, email: decoded.email };
      return next();
    } catch (err) {
      return sendError(res, 'Invalid or expired token', 401);
    }
  } catch (err) {
    return sendError(res, 'Authentication error', 401, err.message);
  }
};

module.exports = authMiddleware;

