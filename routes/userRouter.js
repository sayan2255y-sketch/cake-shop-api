
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = express.Router();

// Registration
router.post(['/', '/register'], async (req, res) => {
    try {
        const { first_name, last_name, email, password, mobile } = req.body;

        if (!first_name || !email || !password) {
            return res.status(400).json({
                message: 'First name, email and password are required'
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const newUser = new User({
            first_name,
            last_name,
            email,
            password,
            mobile,
            role: 'customer'
        });

        await newUser.save();

        res.status(201).json({
            message: 'Registration successful',
            user: {
                id: newUser._id,
                first_name: newUser.first_name,
                last_name: newUser.last_name,
                email: newUser.email,
                mobile: newUser.mobile,
                role: newUser.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Registration failed'
        });
    }
});

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const isMatch = await user.comparePassword(password);

        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing');
        }

        const token = jwt.sign(
            {
                id: user._id,
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Login failed'
        });
    }
});

// Create new admin (admin only)
router.post('/create-admin', authenticate, authorize('admin'), async (req, res) => {
    try {
        const { first_name, last_name, email, password } = req.body;

        if (!first_name || !email || !password) {
            return res.status(400).json({
                message: 'First name, email and password are required'
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const newAdmin = new User({
            first_name,
            last_name,
            email,
            password,
            role: 'admin'
        });

        await newAdmin.save();

        res.status(201).json({ message: 'Admin created successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Admin creation failed' });
    }
});

module.exports = router;
