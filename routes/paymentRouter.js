
const express = require("express");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const router = express.Router();

const razorpay = require("../config/razorpay");
const Product = require("../models/productModel");
const Order = require("../models/orderModel");
const Payment = require("../models/paymentModel");

// GMAIL CONFIGURATION
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// HTML SECURITY
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// SEND CUSTOMER AND ADMIN EMAIL
async function sendOrderEmails(order, paymentMethod) {
    try {
        if (
            !process.env.EMAIL_USER ||
            !process.env.EMAIL_PASS ||
            !process.env.ADMIN_EMAIL
        ) {
            console.error("Email configuration missing");
            return;
        }

        const customer = order.customer;
        const products = order.products;

        const total = Number(order.total);

        const productRows = products.map(item => `
            <tr>
                <td style="padding:12px;border-bottom:1px solid #eee;">
                    ${escapeHtml(item.name)}
                </td>
                <td style="padding:12px;border-bottom:1px solid #eee;">
                    ${item.quantity}
                </td>
                <td style="padding:12px;border-bottom:1px solid #eee;">
                    ₹ ${Number(item.price).toFixed(2)}
                </td>
                <td style="padding:12px;border-bottom:1px solid #eee;">
                    ₹ ${(Number(item.price) * item.quantity).toFixed(2)}
                </td>
            </tr>
        `).join("");

        const table = `
            <table style="width:100%;border-collapse:collapse;text-align:left;">
                <tr style="background:#f8f0f2;">
                    <th style="padding:12px;">Product</th>
                    <th style="padding:12px;">Qty</th>
                    <th style="padding:12px;">Price</th>
                    <th style="padding:12px;">Total</th>
                </tr>
                ${productRows}
            </table>
        `;

        const emailStyle = `
            <div style="max-width:600px;margin:auto;font-family:Arial,sans-serif;color:#333;border:1px solid #eee;border-radius:12px;overflow:hidden;">
                <div style="background:#8b3a50;color:white;padding:25px;text-align:center;">
                    <h1 style="margin:0;">BCA Cake Wala</h1>
                    <p>Fresh Cakes, Sweet Moments!</p>
                </div>
                <div style="padding:25px;">
                    CONTENT_PLACEHOLDER
                </div>
                <div style="background:#f8f0f2;padding:18px;text-align:center;color:#777;">
                    Thank you for choosing BCA Cake Wala!
                </div>
            </div>
        `;

        const commonDetails = `
            <p><strong>Order ID:</strong> ${escapeHtml(order.orderId)}</p>
            <p><strong>Payment Method:</strong> ${escapeHtml(paymentMethod)}</p>
            <p><strong>Payment Status:</strong> ${paymentMethod === "COD" ? "Pending - Pay on Delivery" : "Paid"}</p>
            <h3>Order Details</h3>
            ${table}
            <h3 style="text-align:right;color:#8b3a50;">
                Grand Total: ₹ ${total.toFixed(2)}
            </h3>
        `;

        const customerMail = {
            from: process.env.EMAIL_USER,
            to: customer.email,
            subject: "Your Cake Order is Confirmed!",
            html: emailStyle.replace(
                "CONTENT_PLACEHOLDER",
                `
                    <h2>Hello ${escapeHtml(customer.name)}!</h2>
                    <p>Thank you for ordering from BCA Cake Wala. Your order has been confirmed.</p>
                    ${commonDetails}
                    <p>We hope you enjoy your cake!</p>
                `
            )
        };

        const adminMail = {
            from: process.env.EMAIL_USER,
            to: process.env.ADMIN_EMAIL,
            replyTo: customer.email,
            subject: "New Cake Order Received!",
            html: emailStyle.replace(
                "CONTENT_PLACEHOLDER",
                `
                    <h2>New Order Received!</h2>
                    ${commonDetails}
                    <h3>Customer Information</h3>
                    <p><strong>Name:</strong> ${escapeHtml(customer.name)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(customer.email)}</p>
                    <p><strong>Phone:</strong> ${escapeHtml(customer.phone)}</p>
                    <p><strong>Address:</strong> ${escapeHtml(customer.address)}</p>
                `
            )
        };

        const results = await Promise.allSettled([
            transporter.sendMail(customerMail),
            transporter.sendMail(adminMail)
        ]);

        results.forEach((result, index) => {
            if (result.status === "rejected") {
                console.error(
                    index === 0 ? "Customer email failed:" : "Admin email failed:",
                    result.reason?.message
                );
            }
        });

    } catch (error) {
        console.error("Order email error:", error.message);
    }
}

// VALIDATE CUSTOMER AND PRODUCTS
async function validateOrder(customer, products) {
    if (
        !customer?.name?.trim() ||
        !customer?.email?.trim() ||
        !customer?.phone?.trim() ||
        !customer?.address?.trim() ||
        !Array.isArray(products) ||
        products.length === 0
    ) {
        throw new Error("Complete customer and product details are required");
    }

    let total = 0;
    const validProducts = [];

    for (const item of products) {
        const productId = item.productId || item.id || item._id;
        const quantity = Number(item.quantity);

        if (
            !productId ||
            !Number.isInteger(quantity) ||
            quantity < 1
        ) {
            throw new Error("Invalid product details");
        }

        const product = await Product.findById(productId);

        if (!product) {
            throw new Error("Product not found: " + productId);
        }

        total += product.price * quantity;

        validProducts.push({
            productId: String(product._id),
            name: product.name,
            category: product.category || "",
            price: product.price,
            image: product.image || "",
            quantity
        });
    }

    if (!Number.isFinite(total) || total <= 0) {
        throw new Error("Invalid order amount");
    }

    return { total, validProducts };
}

// CREATE RAZORPAY ORDER
router.post("/create-order", async (req, res) => {
    let savedOrder = null;

    try {
        const { customer, products } = req.body;

        const { total, validProducts } =
            await validateOrder(customer, products);

        const amountInPaise = Math.round(total * 100);

        if (
            !Number.isSafeInteger(amountInPaise) ||
            amountInPaise < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment amount"
            });
        }

        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency: "INR",
            receipt: "receipt_" + Date.now()
        });

        savedOrder = await Order.create({
            orderId: "EC" + Date.now(),
            customer,
            products: validProducts,
            total,
            status: "Payment Pending"
        });

        await Payment.create({
            orderId: savedOrder._id,
            razorpayOrderId: razorpayOrder.id,
            amount: amountInPaise,
            currency: "INR",
            paymentMethod: null,
            paymentStatus: "Pending"
        });

        return res.status(200).json({
            success: true,
            order: razorpayOrder,
            customerOrderId: savedOrder._id,
            amount: total
        });

    } catch (error) {
        console.error("Create payment order error:", error);

        if (savedOrder) {
            await Order.findByIdAndDelete(savedOrder._id).catch(() => {});
            await Payment.deleteMany({
                orderId: savedOrder._id
            }).catch(() => {});
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to create payment order"
        });
    }
});

// VERIFY RAZORPAY PAYMENT
router.post("/verify-payment", async (req, res) => {
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        if (
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment details are missing"
            });
        }

        const paymentRecord = await Payment.findOne({
            razorpayOrderId: razorpay_order_id
        });

        if (!paymentRecord) {
            return res.status(404).json({
                success: false,
                message: "Payment order not found"
            });
        }

        if (paymentRecord.paymentStatus === "Paid") {
            return res.status(200).json({
                success: true,
                message: "Payment already verified"
            });
        }

        const body =
            razorpay_order_id + "|" + razorpay_payment_id;

        const expectedSignature = crypto
            .createHmac(
                "sha256",
                process.env.RAZORPAY_KEY_SECRET
            )
            .update(body)
            .digest("hex");

        const received = Buffer.from(razorpay_signature, "hex");
        const expected = Buffer.from(expectedSignature, "hex");

        if (
            received.length !== expected.length ||
            !crypto.timingSafeEqual(received, expected)
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment verification failed"
            });
        }

        const razorpayPayment = await razorpay.payments.fetch(
            razorpay_payment_id
        );

        if (
            razorpayPayment.order_id !== razorpay_order_id ||
            razorpayPayment.status !== "captured" ||
            razorpayPayment.amount !== paymentRecord.amount ||
            razorpayPayment.currency !== paymentRecord.currency
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment is not successfully captured"
            });
        }

        paymentRecord.razorpayPaymentId = razorpay_payment_id;
        paymentRecord.paymentMethod = razorpayPayment.method;
        paymentRecord.paymentStatus = "Paid";

        await paymentRecord.save();

        const updatedOrder = await Order.findByIdAndUpdate(
            paymentRecord.orderId,
            { status: "Order Placed" },
            { new: true }
        );

        if (updatedOrder) {
            await sendOrderEmails(updatedOrder, "Online Payment");
        }

        return res.status(200).json({
            success: true,
            message: "Payment verified successfully"
        });

    } catch (error) {
        console.error("Payment verification error:", error);

        return res.status(500).json({
            success: false,
            message: "Payment verification error"
        });
    }
});

// CASH ON DELIVERY ORDER
router.post("/cod-order", async (req, res) => {
    let savedOrder = null;

    try {
        const { customer, products } = req.body;

        const { total, validProducts } =
            await validateOrder(customer, products);

        savedOrder = await Order.create({
            orderId: "EC" + Date.now() + Math.floor(Math.random() * 1000),
            customer,
            products: validProducts,
            total,
            status: "Order Placed"
        });

        await Payment.create({
            orderId: savedOrder._id,
            amount: Math.round(total * 100),
            currency: "INR",
            paymentMethod: "COD",
            paymentStatus: "Pending"
        });

        await sendOrderEmails(savedOrder, "COD");

        return res.status(201).json({
            success: true,
            message: "Cash on Delivery order placed successfully!",
            order: savedOrder
        });

    } catch (error) {
        console.error("COD order error:", error);

        if (savedOrder) {
            await Order.findByIdAndDelete(savedOrder._id).catch(() => {});
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to place COD order"
        });
    }
});

module.exports = router;
