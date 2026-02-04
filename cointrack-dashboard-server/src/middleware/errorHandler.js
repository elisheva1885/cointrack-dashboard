// src/middleware/errorHandler.js

const { sendError } = require('../utils/response');

// Global error handler
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error('Unhandled error:', err);
  return sendError(res, 'Internal server error', 500, err.message);
};

module.exports = errorHandler;

