-- =====================================================
-- ShopAssist Pro - PostgreSQL Schema
-- For Vercel Postgres (Neon)
-- =====================================================

-- =====================================================
-- Users Table
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- Products Table
-- =====================================================
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    category VARCHAR(100),
    stock_quantity INT DEFAULT 0,
    image_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- Orders Table
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL,
    user_id INT,
    user_email VARCHAR(255) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(30) DEFAULT 'pending',
    shipping_address TEXT,
    tracking_number VARCHAR(50),
    payment_method VARCHAR(50),
    payment_status VARCHAR(20) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    cancelled_at TIMESTAMP,
    delivered_at TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- Order Items Table
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT,
    product_name VARCHAR(255) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- =====================================================
-- Returns Table
-- =====================================================
CREATE TABLE IF NOT EXISTS returns (
    id SERIAL PRIMARY KEY,
    return_number VARCHAR(20) UNIQUE NOT NULL,
    order_id INT NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    reason TEXT,
    status VARCHAR(30) DEFAULT 'requested',
    refund_amount DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- =====================================================
-- Activity Log Table
-- =====================================================
CREATE TABLE IF NOT EXISTS activity_log (
    id SERIAL PRIMARY KEY,
    order_id INT,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- =====================================================
-- INSERT SAMPLE DATA
-- =====================================================

-- Insert Users
INSERT INTO users (email, name, phone, address) VALUES
('john.doe@email.com', 'John Doe', '+1-555-0101', '123 Main Street, New York, NY 10001'),
('jane.smith@email.com', 'Jane Smith', '+1-555-0102', '456 Oak Avenue, Los Angeles, CA 90001'),
('mike.wilson@email.com', 'Mike Wilson', '+1-555-0103', '789 Pine Road, Chicago, IL 60601'),
('sarah.johnson@email.com', 'Sarah Johnson', '+1-555-0104', '321 Elm Street, Houston, TX 77001'),
('raj.kumar@email.com', 'Raj Kumar', '+91-9876543210', '45 MG Road, Bangalore, Karnataka 560001'),
('priya.sharma@email.com', 'Priya Sharma', '+91-9876543211', '78 Anna Nagar, Chennai, Tamil Nadu 600040'),
('amit.patel@email.com', 'Amit Patel', '+91-9876543212', '12 Satellite Road, Ahmedabad, Gujarat 380015'),
('lisa.wong@email.com', 'Lisa Wong', '+1-555-0105', '555 Beach Blvd, Miami, FL 33101');

-- Insert Products
INSERT INTO products (name, description, price, category, stock_quantity, image_url) VALUES
('iPhone 15 Pro Max', 'Apple iPhone 15 Pro Max 256GB - Natural Titanium', 1199.00, 'Electronics', 50, 'https://example.com/iphone15.jpg'),
('Samsung Galaxy S24 Ultra', 'Samsung Galaxy S24 Ultra 512GB - Titanium Black', 1299.00, 'Electronics', 35, 'https://example.com/s24ultra.jpg'),
('Sony WH-1000XM5', 'Sony Premium Noise Cancelling Wireless Headphones', 349.99, 'Electronics', 100, 'https://example.com/sonyxm5.jpg'),
('MacBook Pro 16"', 'Apple MacBook Pro 16-inch M3 Pro 512GB', 2499.00, 'Computers', 25, 'https://example.com/macbook.jpg'),
('Nike Air Max 270', 'Nike Air Max 270 Running Shoes - Black/White', 150.00, 'Footwear', 200, 'https://example.com/nike270.jpg'),
('Levi''s 501 Original', 'Levi''s 501 Original Fit Jeans - Dark Wash', 69.50, 'Clothing', 150, 'https://example.com/levis501.jpg'),
('Dyson V15 Detect', 'Dyson V15 Detect Absolute Cordless Vacuum', 749.99, 'Home Appliances', 40, 'https://example.com/dysonv15.jpg'),
('Instant Pot Duo', 'Instant Pot Duo 7-in-1 Electric Pressure Cooker 6Qt', 89.99, 'Kitchen', 80, 'https://example.com/instantpot.jpg'),
('Kindle Paperwhite', 'Amazon Kindle Paperwhite 16GB - Black', 139.99, 'Electronics', 120, 'https://example.com/kindle.jpg'),
('AirPods Pro 2', 'Apple AirPods Pro 2nd Generation with MagSafe', 249.00, 'Electronics', 75, 'https://example.com/airpodspro.jpg');

-- Insert Orders with Various Statuses
INSERT INTO orders (order_number, user_id, user_email, total_amount, status, shipping_address, tracking_number, payment_method, payment_status) VALUES
('ORD-2026-001001', 1, 'john.doe@email.com', 1199.00, 'delivered', '123 Main Street, New York, NY 10001', 'TRK9876543210', 'Credit Card', 'paid'),
('ORD-2026-001002', 2, 'jane.smith@email.com', 349.99, 'shipped', '456 Oak Avenue, Los Angeles, CA 90001', 'TRK9876543211', 'PayPal', 'paid'),
('ORD-2026-001003', 3, 'mike.wilson@email.com', 2499.00, 'processing', '789 Pine Road, Chicago, IL 60601', NULL, 'Credit Card', 'paid'),
('ORD-2026-001004', 4, 'sarah.johnson@email.com', 150.00, 'confirmed', '321 Elm Street, Houston, TX 77001', NULL, 'Debit Card', 'paid'),
('ORD-2026-001005', 5, 'raj.kumar@email.com', 69.50, 'pending', '45 MG Road, Bangalore, Karnataka 560001', NULL, 'UPI', 'pending'),
('ORD-2026-001006', 6, 'priya.sharma@email.com', 1548.99, 'shipped', '78 Anna Nagar, Chennai, Tamil Nadu 600040', 'TRK9876543212', 'Credit Card', 'paid'),
('ORD-2026-001007', 7, 'amit.patel@email.com', 89.99, 'cancelled', '12 Satellite Road, Ahmedabad, Gujarat 380015', NULL, 'UPI', 'refunded'),
('ORD-2026-001008', 1, 'john.doe@email.com', 249.00, 'processing', '123 Main Street, New York, NY 10001', NULL, 'Credit Card', 'paid'),
('ORD-2026-001009', 8, 'lisa.wong@email.com', 889.98, 'shipped', '555 Beach Blvd, Miami, FL 33101', 'TRK9876543213', 'PayPal', 'paid'),
('ORD-2026-001010', 2, 'jane.smith@email.com', 139.99, 'pending', '456 Oak Avenue, Los Angeles, CA 90001', NULL, 'Credit Card', 'pending');

-- Insert Order Items
INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price) VALUES
(1, 1, 'iPhone 15 Pro Max', 1, 1199.00, 1199.00),
(2, 3, 'Sony WH-1000XM5', 1, 349.99, 349.99),
(3, 4, 'MacBook Pro 16"', 1, 2499.00, 2499.00),
(4, 5, 'Nike Air Max 270', 1, 150.00, 150.00),
(5, 6, 'Levi''s 501 Original', 1, 69.50, 69.50),
(6, 1, 'iPhone 15 Pro Max', 1, 1199.00, 1199.00),
(6, 3, 'Sony WH-1000XM5', 1, 349.99, 349.99),
(7, 8, 'Instant Pot Duo', 1, 89.99, 89.99),
(8, 10, 'AirPods Pro 2', 1, 249.00, 249.00),
(9, 7, 'Dyson V15 Detect', 1, 749.99, 749.99),
(9, 9, 'Kindle Paperwhite', 1, 139.99, 139.99),
(10, 9, 'Kindle Paperwhite', 1, 139.99, 139.99);

-- Insert Returns
INSERT INTO returns (return_number, order_id, user_email, reason, status, refund_amount) VALUES
('RET-2026-000001', 7, 'amit.patel@email.com', 'Changed my mind', 'refunded', 89.99),
('RET-2026-000002', 1, 'john.doe@email.com', 'Product not as described', 'requested', 1199.00);

-- Insert Activity Logs
INSERT INTO activity_log (order_id, action, description) VALUES
(1, 'ORDER_PLACED', 'Order placed successfully'),
(1, 'PAYMENT_RECEIVED', 'Payment of $1199.00 received via Credit Card'),
(1, 'ORDER_CONFIRMED', 'Order confirmed and sent to warehouse'),
(1, 'ORDER_SHIPPED', 'Order shipped via FedEx - Tracking: TRK9876543210'),
(1, 'ORDER_DELIVERED', 'Order delivered successfully'),
(2, 'ORDER_PLACED', 'Order placed successfully'),
(2, 'PAYMENT_RECEIVED', 'Payment of $349.99 received via PayPal'),
(2, 'ORDER_SHIPPED', 'Order shipped via UPS - Tracking: TRK9876543211'),
(3, 'ORDER_PLACED', 'Order placed successfully'),
(3, 'PAYMENT_RECEIVED', 'Payment of $2499.00 received via Credit Card'),
(3, 'ORDER_PROCESSING', 'Order is being prepared for shipment'),
(7, 'ORDER_PLACED', 'Order placed successfully'),
(7, 'ORDER_CANCELLED', 'Order cancelled by customer'),
(7, 'REFUND_PROCESSED', 'Refund of $89.99 processed');
