// src/routes/transactionRoutes.js

const express = require('express');
const authMiddleware = require('../middleware/auth');
const {
  createTransaction,
  getTransactions,
  updateTransaction,
  deleteTransaction,
  getStats,
} = require('../controllers/transactionController');

const router = express.Router();

// Protect all transaction routes
router.use(authMiddleware);

router.post('/', createTransaction);
router.get('/', getTransactions);
router.get('/stats', getStats);
router.put('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

module.exports = router;

