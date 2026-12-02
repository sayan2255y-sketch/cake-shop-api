
require('dotenv').config({ debug: false });

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const chatbot = require('./routes/chatbotRouter');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Import Routes
const category = require('./routes/categoryRouter');
const user = require('./routes/userRouter');
const product = require('./routes/productRouter');
const order = require('./routes/orderRouter');
const contact = require('./routes/contactRouter');
const item = require('./routes/itemRouter');
const email = require('./routes/emailRouter');
const payment = require('./routes/paymentRouter');

// API Routes
app.use('/category', category);
app.use('/user', user);
app.use('/product', product);
app.use('/order', order);
app.use('/contact', contact);
app.use('/item', item);
app.use('/email', email);
app.use('/payment', payment);
app.use('/chatbot', chatbot);

// Test Route
app.get('/', (req, res) => {
    res.send('Hi, I am working fine');
});

// Server Configuration
const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URL)
    .then(() => {
        console.log('MongoDB connected successfully');
    })
    .catch((error) => {
        console.log('MongoDB connection failed:', error.message);
    });

// Export App
module.exports = app;
