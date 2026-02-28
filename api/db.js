/**
 * ShopAssist Pro — Vercel Serverless API
 * Uses Vercel Postgres (Neon) — @vercel/postgres
 */

const { sql } = require('@vercel/postgres');

// ─── HANDLERS ────────────────────────────────────────

async function trackOrder(orderNumber) {
    try {
        const { rows } = await sql`
            SELECT o.*, STRING_AGG(
                oi.product_name || ' (Qty: ' || oi.quantity || ' - $' || TO_CHAR(oi.unit_price, 'FM999999990.00') || ')',
                ', '
            ) as items
            FROM orders o
            LEFT JOIN order_items oi ON o.id = oi.order_id
            WHERE o.order_number = ${orderNumber}
            GROUP BY o.id
        `;

        if (rows.length === 0) {
            return { success: false, error: 'Order not found. Please check the order number.' };
        }

        const order = rows[0];
        return {
            success: true,
            order: {
                order_number: order.order_number,
                status: order.status,
                total_amount: parseFloat(order.total_amount),
                shipping_address: order.shipping_address,
                tracking_number: order.tracking_number || 'Not yet assigned',
                payment_method: order.payment_method,
                payment_status: order.payment_status,
                items: order.items,
                created_at: order.created_at,
                updated_at: order.updated_at
            }
        };
    } catch (error) {
        console.error('Track order error:', error);
        throw error;
    }
}

async function cancelOrder(orderNumber, email, reason) {
    try {
        // Fetch order
        const { rows } = await sql`SELECT * FROM orders WHERE order_number = ${orderNumber}`;

        if (rows.length === 0) {
            return { success: false, error: 'Order not found' };
        }

        const order = rows[0];

        // Save original values BEFORE any updates
        const wasPaid = order.payment_status === 'paid';
        const originalTotal = parseFloat(order.total_amount);

        // Email check
        if (email && order.user_email.toLowerCase() !== email.toLowerCase()) {
            return { success: false, error: 'Email does not match order' };
        }

        // Status check
        const cancellable = ['pending', 'confirmed', 'processing'];
        if (!cancellable.includes(order.status)) {
            return {
                success: false,
                error: `Order cannot be cancelled. Current status: ${order.status}`,
                message: 'Orders that are already shipped, delivered, or cancelled cannot be cancelled.'
            };
        }

        const cancelReason = reason || 'Customer requested cancellation';

        // Cancel the order
        await sql`
            UPDATE orders SET status = 'cancelled', cancelled_at = NOW(), notes = ${cancelReason}, updated_at = NOW()
            WHERE order_number = ${orderNumber}
        `;

        // Log activity
        const logDesc = `Order cancelled by customer. Reason: ${cancelReason}`;
        await sql`
            INSERT INTO activity_log (order_id, action, description) VALUES (${order.id}, 'ORDER_CANCELLED', ${logDesc})
        `;

        // Refund if paid
        if (wasPaid) {
            await sql`UPDATE orders SET payment_status = 'refunded', updated_at = NOW() WHERE order_number = ${orderNumber}`;

            const refundDesc = `Refund of $${originalTotal.toFixed(2)} initiated`;
            await sql`
                INSERT INTO activity_log (order_id, action, description) VALUES (${order.id}, 'REFUND_INITIATED', ${refundDesc})
            `;
        }

        return {
            success: true,
            message: 'Order cancelled successfully',
            order_number: orderNumber,
            total_amount: originalTotal,
            payment_was_made: wasPaid,
            refund_amount: wasPaid ? originalTotal : 0,
            refund_status: wasPaid
                ? `Refund of $${originalTotal.toFixed(2)} initiated - will be processed in 5-7 business days`
                : 'No payment was made, no refund needed'
        };
    } catch (error) {
        console.error('Cancel order error:', error);
        throw error;
    }
}

async function requestReturn(orderNumber, email, reason) {
    try {
        const { rows } = await sql`SELECT * FROM orders WHERE order_number = ${orderNumber}`;

        if (rows.length === 0) {
            return { success: false, error: 'Order not found' };
        }

        const order = rows[0];

        if (email && order.user_email.toLowerCase() !== email.toLowerCase()) {
            return { success: false, error: 'Email does not match order' };
        }

        if (order.status !== 'delivered') {
            return {
                success: false,
                error: `Returns can only be requested for delivered orders. Current status: ${order.status}`
            };
        }

        const returnNumber = `RET-${Date.now()}`;
        const returnReason = reason || 'Customer requested return';

        // Create return record
        await sql`
            INSERT INTO returns (order_id, return_number, user_email, reason, status)
            VALUES (${order.id}, ${returnNumber}, ${order.user_email}, ${returnReason}, 'requested')
        `;

        // Update order status
        await sql`UPDATE orders SET status = 'return_requested', updated_at = NOW() WHERE order_number = ${orderNumber}`;

        // Log
        const logDesc = `Return requested. Reason: ${returnReason}`;
        await sql`
            INSERT INTO activity_log (order_id, action, description) VALUES (${order.id}, 'RETURN_REQUESTED', ${logDesc})
        `;

        return {
            success: true,
            message: 'Return request submitted successfully',
            return_number: returnNumber,
            order_number: orderNumber,
            refund_amount: parseFloat(order.total_amount),
            status: 'Return request is being reviewed. You will receive a confirmation within 24-48 hours.'
        };
    } catch (error) {
        console.error('Request return error:', error);
        throw error;
    }
}

async function getActivityLog(orderNumber) {
    try {
        const { rows } = await sql`
            SELECT al.* FROM activity_log al
            JOIN orders o ON al.order_id = o.id
            WHERE o.order_number = ${orderNumber}
            ORDER BY al.created_at DESC
        `;
        return { success: true, activities: rows };
    } catch (error) {
        console.error('Activity log error:', error);
        throw error;
    }
}

// ─── MAIN HANDLER ────────────────────────────────────

module.exports = async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const action = req.query.action || '';
    const body = req.body || {};
    const query = req.query || {};

    // Merge body + query params
    const params = { ...query, ...body };

    try {
        let result;

        switch (action) {
            case 'track_order':
                result = await trackOrder(params.order_number || '');
                break;

            case 'cancel_order':
                result = await cancelOrder(
                    params.order_number || '',
                    params.email || '',
                    params.reason || 'Customer requested cancellation'
                );
                break;

            case 'request_return':
                result = await requestReturn(
                    params.order_number || '',
                    params.email || '',
                    params.reason || 'Customer requested return'
                );
                break;

            case 'get_activity':
                result = await getActivityLog(params.order_number || '');
                break;

            default:
                result = {
                    success: false,
                    error: `Unknown action: ${action}`,
                    available_actions: ['track_order', 'cancel_order', 'request_return', 'get_activity']
                };
        }

        return res.status(200).json(result);

    } catch (error) {
        console.error('API error:', error);
        return res.status(500).json({
            success: false,
            error: 'Database error. Please check Vercel Postgres is configured correctly.',
            details: error.message
        });
    }
};
