const express = require('express');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const router  = express.Router();

// ── Auth Middleware ───────────────────────────────────────
const auth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// GET /api/products
router.get('/', auth, async (req, res) => {
  try {
    const { search, category_id } = req.query;
    let sql = `
      SELECT p.*, c.name AS category_name, s.name AS supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers  s ON p.supplier_id  = s.id
      WHERE p.is_active = 1
    `;
    const params = [];
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.sku LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category_id) {
      sql += ' AND p.category_id = ?';
      params.push(category_id);
    }
    sql += ' ORDER BY p.name ASC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET /api/products/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name, s.name AS supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers  s ON p.supplier_id  = s.id
      WHERE p.id = ? AND p.is_active = 1
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// POST /api/products
router.post('/', auth, async (req, res) => {
  try {
    const { sku, name, description, category_id, supplier_id, unit, quantity, reorder_level, unit_price } = req.body;
    if (!sku || !name) return res.status(400).json({ error: 'SKU and name are required' });
    const [result] = await db.query(
      `INSERT INTO products (sku, name, description, category_id, supplier_id, unit, quantity, reorder_level, unit_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [sku, name, description || null, category_id || null, supplier_id || null,
       unit || 'pcs', quantity || 0, reorder_level || 10, unit_price || 0]
    );
    res.status(201).json({ id: result.insertId, message: 'Product created' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'SKU already exists' });
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// PUT /api/products/:id
router.put('/:id', auth, async (req, res) => {
  try {
    const { sku, name, description, category_id, supplier_id, unit, quantity, reorder_level, unit_price } = req.body;
    await db.query(
      `UPDATE products SET sku=?, name=?, description=?, category_id=?, supplier_id=?,
       unit=?, quantity=?, reorder_level=?, unit_price=? WHERE id=?`,
      [sku, name, description || null, category_id || null, supplier_id || null,
       unit || 'pcs', quantity, reorder_level, unit_price, req.params.id]
    );
    res.json({ message: 'Product updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// DELETE /api/products/:id  (soft delete)
router.delete('/:id', auth, async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;
