const express = require('express');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const router  = express.Router();

const auth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
};

// GET /api/dashboard/stats
router.get('/stats', auth, async (req, res) => {
  try {
    const [[{ total_products }]] = await db.query(
      'SELECT COUNT(*) AS total_products FROM products WHERE is_active=1'
    );
    const [[{ total_stock_value }]] = await db.query(
      'SELECT SUM(quantity * unit_price) AS total_stock_value FROM products WHERE is_active=1'
    );
    const [[{ low_stock_count }]] = await db.query(
      'SELECT COUNT(*) AS low_stock_count FROM products WHERE is_active=1 AND quantity <= reorder_level'
    );
    const [[{ pending_orders }]] = await db.query(
      "SELECT COUNT(*) AS pending_orders FROM purchase_orders WHERE status='pending'"
    );
    const [[{ total_categories }]] = await db.query('SELECT COUNT(*) AS total_categories FROM categories');
    const [[{ total_suppliers }]] = await db.query('SELECT COUNT(*) AS total_suppliers FROM suppliers');

    res.json({ total_products, total_stock_value: total_stock_value || 0, low_stock_count, pending_orders, total_categories, total_suppliers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// GET /api/dashboard/recent  - last 10 transactions
router.get('/recent', auth, async (req, res) => {
  const [rows] = await db.query(`
    SELECT t.*, p.name AS product_name, p.sku, u.full_name AS performed_by_name
    FROM inventory_transactions t
    JOIN products p ON t.product_id = p.id
    LEFT JOIN users u ON t.performed_by = u.id
    ORDER BY t.created_at DESC
    LIMIT 10
  `);
  res.json(rows);
});

// GET /api/dashboard/category-breakdown
router.get('/category-breakdown', auth, async (req, res) => {
  const [rows] = await db.query(`
    SELECT c.name, COUNT(p.id) AS product_count, SUM(p.quantity) AS total_qty
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id AND p.is_active=1
    GROUP BY c.id, c.name
    ORDER BY total_qty DESC
  `);
  res.json(rows);
});

module.exports = router;
