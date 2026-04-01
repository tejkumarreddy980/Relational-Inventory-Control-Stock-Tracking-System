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

// GET /api/orders
router.get('/', auth, async (req, res) => {
  const [rows] = await db.query(`
    SELECT po.*, s.name AS supplier_name, u.full_name AS created_by_name
    FROM purchase_orders po
    LEFT JOIN suppliers s ON po.supplier_id = s.id
    LEFT JOIN users u ON po.created_by = u.id
    ORDER BY po.created_at DESC
  `);
  res.json(rows);
});

// GET /api/orders/:id  (with items)
router.get('/:id', auth, async (req, res) => {
  const [[order]] = await db.query(`
    SELECT po.*, s.name AS supplier_name
    FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id=s.id
    WHERE po.id=?
  `, [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const [items] = await db.query(`
    SELECT oi.*, p.name AS product_name, p.sku
    FROM order_items oi JOIN products p ON oi.product_id=p.id
    WHERE oi.order_id=?
  `, [req.params.id]);
  res.json({ ...order, items });
});

// POST /api/orders
router.post('/', auth, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { supplier_id, notes, items } = req.body;
    if (!items || !items.length) return res.status(400).json({ error: 'Order items required' });

    const po_number = `PO-${Date.now()}`;
    let total = 0;
    items.forEach(i => { total += i.quantity * i.unit_price; });

    const [result] = await conn.query(
      'INSERT INTO purchase_orders (po_number, supplier_id, notes, total_amount, created_by) VALUES (?,?,?,?,?)',
      [po_number, supplier_id||null, notes||null, total, req.user.id]
    );
    const orderId = result.insertId;

    for (const item of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?,?,?,?)',
        [orderId, item.product_id, item.quantity, item.unit_price]
      );
    }

    await conn.commit();
    res.status(201).json({ id: orderId, po_number, message: 'Purchase order created' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to create order' });
  } finally {
    conn.release();
  }
});

// PUT /api/orders/:id/status
router.put('/:id/status', auth, async (req, res) => {
  const { status } = req.body;
  const valid = ['pending','approved','received','cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE purchase_orders SET status=? WHERE id=?', [status, req.params.id]);

    // If received, auto-add stock
    if (status === 'received') {
      const [items] = await conn.query('SELECT * FROM order_items WHERE order_id=?', [req.params.id]);
      for (const item of items) {
        await conn.query('UPDATE products SET quantity = quantity + ? WHERE id=?', [item.quantity, item.product_id]);
        await conn.query(
          'INSERT INTO inventory_transactions (product_id, type, quantity, reference, notes, performed_by) VALUES (?,?,?,?,?,?)',
          [item.product_id, 'IN', item.quantity, `PO-${req.params.id}`, 'Auto-received from purchase order', req.user.id]
        );
      }
    }

    await conn.commit();
    res.json({ message: `Order status updated to ${status}` });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to update order status' });
  } finally {
    conn.release();
  }
});

module.exports = router;
