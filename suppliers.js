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

// GET /api/suppliers
router.get('/', auth, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM suppliers ORDER BY name');
  res.json(rows);
});

// GET /api/suppliers/:id
router.get('/:id', auth, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM suppliers WHERE id=?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Supplier not found' });
  res.json(rows[0]);
});

// POST /api/suppliers
router.post('/', auth, async (req, res) => {
  const { name, contact, phone, email, address } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const [result] = await db.query(
    'INSERT INTO suppliers (name, contact, phone, email, address) VALUES (?,?,?,?,?)',
    [name, contact||null, phone||null, email||null, address||null]
  );
  res.status(201).json({ id: result.insertId, message: 'Supplier created' });
});

// PUT /api/suppliers/:id
router.put('/:id', auth, async (req, res) => {
  const { name, contact, phone, email, address } = req.body;
  await db.query(
    'UPDATE suppliers SET name=?, contact=?, phone=?, email=?, address=? WHERE id=?',
    [name, contact||null, phone||null, email||null, address||null, req.params.id]
  );
  res.json({ message: 'Supplier updated' });
});

// DELETE /api/suppliers/:id
router.delete('/:id', auth, async (req, res) => {
  await db.query('DELETE FROM suppliers WHERE id=?', [req.params.id]);
  res.json({ message: 'Supplier deleted' });
});

module.exports = router;
