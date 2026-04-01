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

// GET /api/inventory  - transaction history (paginated)
router.get('/', auth, async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const [rows] = await db.query(`
      SELECT t.*, p.name AS product_name, p.sku, u.full_name AS performed_by_name
      FROM inventory_transactions t
      JOIN products p ON t.product_id = p.id
      LEFT JOIN users u ON t.performed_by = u.id
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);

    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM inventory_transactions');
    res.json({ data: rows, total, page, limit });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

// GET /api/inventory/low-stock
router.get('/low-stock', auth, async (req, res) => {
  const [rows] = await db.query(`
    SELECT p.*, c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.is_active = 1 AND p.quantity <= p.reorder_level
    ORDER BY (p.quantity / p.reorder_level) ASC
  `);
  res.json(rows);
});

// POST /api/inventory/in  - add stock
router.post('/in', auth, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { product_id, quantity, reference, notes } = req.body;
    if (!product_id || !quantity || quantity <= 0)
      return res.status(400).json({ error: 'Valid product_id and quantity required' });

    await conn.query('UPDATE products SET quantity = quantity + ? WHERE id = ?', [quantity, product_id]);
    const [result] = await conn.query(
      'INSERT INTO inventory_transactions (product_id, type, quantity, reference, notes, performed_by) VALUES (?,?,?,?,?,?)',
      [product_id, 'IN', quantity, reference||null, notes||null, req.user.id]
    );
    await conn.commit();
    res.status(201).json({ id: result.insertId, message: 'Stock added' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to add stock' });
  } finally {
    conn.release();
  }
});

// POST /api/inventory/out  - remove stock
router.post('/out', auth, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { product_id, quantity, reference, notes } = req.body;
    if (!product_id || !quantity || quantity <= 0)
      return res.status(400).json({ error: 'Valid product_id and quantity required' });

    const [[product]] = await conn.query('SELECT quantity FROM products WHERE id = ?', [product_id]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.quantity < quantity)
      return res.status(400).json({ error: `Insufficient stock. Available: ${product.quantity}` });

    await conn.query('UPDATE products SET quantity = quantity - ? WHERE id = ?', [quantity, product_id]);
    const [result] = await conn.query(
      'INSERT INTO inventory_transactions (product_id, type, quantity, reference, notes, performed_by) VALUES (?,?,?,?,?,?)',
      [product_id, 'OUT', quantity, reference||null, notes||null, req.user.id]
    );
    await conn.commit();
    res.status(201).json({ id: result.insertId, message: 'Stock removed' });
  } catch (err) {
    await conn.rollback();
    if (err.message.includes('Insufficient')) return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Failed to remove stock' });
  } finally {
    conn.release();
  }
});

module.exports = router;
