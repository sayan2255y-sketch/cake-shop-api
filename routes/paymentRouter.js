
const express = require("express");
const crypto = require("crypto");

const router = express.Router();

const razorpay = require("../config/razorpay");
const Product = require("../models/productModel");
const Order = require("../models/orderModel");
const Payment = require("../models/paymentModel");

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

        await Order.findByIdAndUpdate(
            paymentRecord.orderId,
            { status: "Order Placed" }
        );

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
