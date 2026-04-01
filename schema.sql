-- ==========================================================
--  Inventory Control & Stock Tracking System - MySQL Schema
-- ==========================================================

DROP DATABASE IF EXISTS inventory_db;
CREATE DATABASE inventory_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE inventory_db;

-- --------------------------------------------------------
-- USERS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    username    VARCHAR(50)  NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,          -- bcrypt hash
    full_name   VARCHAR(100) NOT NULL,
    role        ENUM('admin','staff') NOT NULL DEFAULT 'staff',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------
-- CATEGORIES
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------
-- SUPPLIERS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    contact     VARCHAR(100),
    phone       VARCHAR(20),
    email       VARCHAR(100),
    address     TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------
-- PRODUCTS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    sku             VARCHAR(50)  NOT NULL UNIQUE,
    name            VARCHAR(150) NOT NULL,
    description     TEXT,
    category_id     INT,
    supplier_id     INT,
    unit            VARCHAR(30)  DEFAULT 'pcs',
    quantity        INT          NOT NULL DEFAULT 0,
    reorder_level   INT          NOT NULL DEFAULT 10,
    unit_price      DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    is_active       TINYINT(1)   NOT NULL DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
);

-- --------------------------------------------------------
-- INVENTORY TRANSACTIONS  (audit trail)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    product_id      INT NOT NULL,
    type            ENUM('IN','OUT') NOT NULL,
    quantity        INT NOT NULL,
    reference       VARCHAR(100),   -- PO number, invoice, etc.
    notes           TEXT,
    performed_by    INT,            -- users.id
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id)   REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (performed_by) REFERENCES users(id)    ON DELETE SET NULL
);

-- --------------------------------------------------------
-- PURCHASE ORDERS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS purchase_orders (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    po_number       VARCHAR(50)  NOT NULL UNIQUE,
    supplier_id     INT,
    status          ENUM('pending','approved','received','cancelled') NOT NULL DEFAULT 'pending',
    total_amount    DECIMAL(12,2) DEFAULT 0.00,
    notes           TEXT,
    created_by      INT,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by)  REFERENCES users(id)     ON DELETE SET NULL
);

-- --------------------------------------------------------
-- ORDER ITEMS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    order_id        INT NOT NULL,
    product_id      INT NOT NULL,
    quantity        INT           NOT NULL DEFAULT 1,
    unit_price      DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    FOREIGN KEY (order_id)   REFERENCES purchase_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)        ON DELETE CASCADE
);

-- ==========================================================
--  SEED DATA
-- ==========================================================

-- Default admin user: password = admin123
INSERT INTO users (username, password, full_name, role) VALUES
('admin', '$2a$10$r.lPXNL2pTxnjf7GTfjXWOGjYB7SAA1w9nkrpNKxhykcN2Ubdx7JS', 'System Administrator', 'admin'),
('staff1', '$2a$10$r.lPXNL2pTxnjf7GTfjXWOGjYB7SAA1w9nkrpNKxhykcN2Ubdx7JS', 'John Smith', 'staff');

INSERT INTO categories (name, description) VALUES
('Electronics',   'Electronic components and gadgets'),
('Office Supplies','Stationery and office materials'),
('Furniture',     'Office and warehouse furniture'),
('Tools',         'Hand tools and power tools'),
('Packaging',     'Boxes, tape, bubble wrap etc.');

INSERT INTO suppliers (name, contact, phone, email, address) VALUES
('TechWorld Pvt Ltd',   'Ravi Kumar',    '9876543210', 'ravi@techworld.in',    '12 MG Road, Bangalore'),
('OfficeHub',           'Priya Sharma',  '9123456780', 'priya@officehub.in',   '5 Park Street, Mumbai'),
('FurniMart',           'Anil Rao',      '9988776655', 'anil@furnimart.in',    '77 NH-44, Hyderabad'),
('ToolStation India',   'Meera Nair',    '9345678901', 'meera@toolstation.in', '3 Industrial Area, Pune'),
('PackPro Solutions',   'Suresh Babu',   '9871234560', 'suresh@packpro.in',    '22 Cargo Zone, Chennai');

INSERT INTO products (sku, name, description, category_id, supplier_id, unit, quantity, reorder_level, unit_price) VALUES
('ELEC-001', 'Laptop Dell Inspiron 15',   '15-inch laptop, Core i5, 8GB RAM',  1, 1, 'pcs',  25, 5,  55000.00),
('ELEC-002', 'HP LaserJet Printer',       'Monochrome laser printer 35ppm',     1, 1, 'pcs',   8, 3,  18500.00),
('ELEC-003', 'USB-C Hub 7-in-1',          'Multi-port USB-C hub',               1, 1, 'pcs',  60, 15,  1200.00),
('ELEC-004', 'Wireless Mouse',            'Ergonomic wireless mouse 2.4GHz',    1, 1, 'pcs', 120, 20,   850.00),
('OFF-001',  'A4 Paper Ream 500 Sheets',  '75gsm copier paper',                 2, 2, 'ream', 200, 50,  250.00),
('OFF-002',  'Ballpoint Pens Box',        'Blue ballpoint pens, box of 20',     2, 2, 'box',  150, 30,   85.00),
('OFF-003',  'Stapler Heavy Duty',        'Full-strip stapler up to 40 sheets', 2, 2, 'pcs',   7,  5,  320.00),
('FURN-001', 'Ergonomic Office Chair',    'Adjustable lumbar support chair',    3, 3, 'pcs',   4,  2, 12000.00),
('FURN-002', 'Standing Desk 140cm',       'Height-adjustable standing desk',    3, 3, 'pcs',   2,  1, 22000.00),
('TOOL-001', 'Cordless Drill 18V',        'Brushless cordless drill + bits',    4, 4, 'pcs',  15,  5,  3500.00),
('TOOL-002', 'Measuring Tape 5m',         'Professional steel measuring tape',  4, 4, 'pcs',  45, 10,   220.00),
('PACK-001', 'Bubble Wrap Roll 500m',     '600mm wide, 10mm bubble',            5, 5, 'roll',  6,  3,  1800.00),
('PACK-002', 'Packing Tape Rolls 48mm',   'Brown packing tape 48mm x 66m',      5, 5, 'roll',  3, 10,    55.00);

-- Sample transactions
INSERT INTO inventory_transactions (product_id, type, quantity, reference, notes, performed_by) VALUES
(1, 'IN',  30, 'PO-2024-001', 'Initial stock received',  1),
(2, 'IN',  10, 'PO-2024-001', 'Initial stock received',  1),
(3, 'IN',  80, 'PO-2024-001', 'Initial stock received',  1),
(5, 'IN', 300, 'PO-2024-002', 'Paper restock',           1),
(1, 'OUT',  5, 'INV-0001',    'Issued to IT Dept',       2),
(4, 'OUT', 20, 'INV-0002',    'Issued to Sales Team',    2),
(5, 'OUT', 100,'INV-0003',    'Monthly office supply',   2),
(13,'IN',  10, 'PO-2024-003', 'Packaging restock',       1),
(13,'OUT',  7, 'INV-0004',    'Warehouse usage',         2);

-- Sample purchase orders
INSERT INTO purchase_orders (po_number, supplier_id, status, total_amount, created_by) VALUES
('PO-2024-001', 1, 'received', 1490000.00, 1),
('PO-2024-002', 2, 'received',   75000.00, 1),
('PO-2024-003', 5, 'pending',    18000.00, 1),
('PO-2024-004', 4, 'approved',   52500.00, 1);

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
(1, 1, 30, 55000.00),
(1, 2, 10, 18500.00),
(2, 5,300,   250.00),
(3,13, 10,  1800.00),
(4,10, 15,  3500.00);
