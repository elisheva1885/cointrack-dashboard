// src/controllers/transactionController.js

const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { sendSuccess, sendError } = require('../utils/response');

// POST /api/transactions - Create transaction
const createTransaction = async (req, res) => {
  try {
    const { amount, type, category, date, description } = req.body || {};

    if (amount == null || !type || !category || !date) {
      return sendError(res, 'amount, type, category, and date are required', 400);
    }

    const transaction = await Transaction.create({
      user: req.user.id,
      amount,
      type,
      category,
      date: new Date(date),
      description: description || '',
    });

    return sendSuccess(res, transaction, 'Transaction created', 201);
  } catch (err) {
    return sendError(res, 'Failed to create transaction', 500, err.message);
  }
};

// GET /api/transactions - List with filters & sort
// Query params: type, startDate, endDate, search, sort
const getTransactions = async (req, res) => {
  try {
    const { type, startDate, endDate, search, sort } = req.query;

    const filter = {
      user: req.user.id,
    };

    if (type && ['INCOME', 'EXPENSE'].includes(type)) {
      filter.type = type;
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        filter.date.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i'); // case-insensitive fuzzy
      filter.$or = [{ category: regex }, { description: regex }];
    }

    let sortOption = { date: -1 }; // default: newest first
    if (sort) {
      switch (sort) {
        case 'date_asc':
          sortOption = { date: 1 };
          break;
        case 'date_desc':
          sortOption = { date: -1 };
          break;
        case 'amount_asc':
          sortOption = { amount: 1 };
          break;
        case 'amount_desc':
          sortOption = { amount: -1 };
          break;
        default:
          break;
      }
    }

    const transactions = await Transaction.find(filter).sort(sortOption);

    return sendSuccess(res, transactions, 'Transactions fetched');
  } catch (err) {
    return sendError(res, 'Failed to fetch transactions', 500, err.message);
  }
};

// PUT /api/transactions/:id - Update transaction (own data only)
const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await Transaction.findOne({ _id: id, user: req.user.id });
    if (!transaction) {
      return sendError(res, 'Transaction not found', 404);
    }

    const updatableFields = ['amount', 'type', 'category', 'date', 'description'];
    updatableFields.forEach((field) => {
      if (req.body[field] != null) {
        if (field === 'date') {
          transaction[field] = new Date(req.body[field]);
        } else {
          transaction[field] = req.body[field];
        }
      }
    });

    await transaction.save();

    return sendSuccess(res, transaction, 'Transaction updated');
  } catch (err) {
    return sendError(res, 'Failed to update transaction', 500, err.message);
  }
};

// DELETE /api/transactions/:id - Delete transaction (own data only)
const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await Transaction.findOneAndDelete({ _id: id, user: req.user.id });
    if (!transaction) {
      return sendError(res, 'Transaction not found', 404);
    }

    return sendSuccess(res, null, 'Transaction deleted');
  } catch (err) {
    return sendError(res, 'Failed to delete transaction', 500, err.message);
  }
};

// GET /api/transactions/stats - Stats with aggregation
const getStats = async (req, res) => {
  try {
    const { type, startDate, endDate } = req.query;

    const matchStage = {
      user: new mongoose.Types.ObjectId(req.user.id),
    };

    if (type && ['INCOME', 'EXPENSE'].includes(type)) {
      matchStage.type = type;
    }

    if (startDate || endDate) {
      matchStage.date = {};
      if (startDate) {
        matchStage.date.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        matchStage.date.$lte = end;
      }
    }

    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const pipeline = [
      { $match: matchStage },
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                totalIncome: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'INCOME'] }, '$amount', 0],
                  },
                },
                totalExpense: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'EXPENSE'] }, '$amount', 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalIncome: 1,
                totalExpense: 1,
                balance: { $subtract: ['$totalIncome', '$totalExpense'] },
              },
            },
          ],
          byCategory: [
            {
              $group: {
                _id: '$category',
                totalAmount: { $sum: '$amount' },
                totalIncome: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'INCOME'] }, '$amount', 0],
                  },
                },
                totalExpense: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'EXPENSE'] }, '$amount', 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                category: '$_id',
                totalAmount: 1,
                totalIncome: 1,
                totalExpense: 1,
              },
            },
            { $sort: { category: 1 } },
          ],
          monthly: [
            {
              $match: {
                date: { $gte: sixMonthsAgo },
              },
            },
            {
              $group: {
                _id: {
                  year: { $year: '$date' },
                  month: { $month: '$date' },
                },
                totalIncome: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'INCOME'] }, '$amount', 0],
                  },
                },
                totalExpense: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'EXPENSE'] }, '$amount', 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                year: '$_id.year',
                month: '$_id.month',
                totalIncome: 1,
                totalExpense: 1,
                balance: { $subtract: ['$totalIncome', '$totalExpense'] },
              },
            },
            { $sort: { year: 1, month: 1 } },
          ],
        },
      },
    ];

    const [result] = await Transaction.aggregate(pipeline);

    const overall = (result && result.overall && result.overall[0]) || {
      totalIncome: 0,
      totalExpense: 0,
      balance: 0,
    };

    const statsResponse = {
      totals: overall,
      byCategory: result.byCategory || [],
      monthly: result.monthly || [],
    };

    return sendSuccess(res, statsResponse, 'Stats calculated');
  } catch (err) {
    return sendError(res, 'Failed to calculate stats', 500, err.message);
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  updateTransaction,
  deleteTransaction,
  getStats,
};

