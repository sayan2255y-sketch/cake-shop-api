
const express = require('express');
const nodemailer = require('nodemailer');
const router = express.Router();

const Contact = require('../models/contactModel');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

// PUBLIC - SAVE CONTACT MESSAGE AND SEND EMAIL
router.post('/', async (req, res) => {
    try {
        const {
            name,
            email,
            phone = '',
            subject = 'General enquiry',
            message
        } = req.body || {};

        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanEmail = typeof email === 'string'
            ? email.trim().toLowerCase()
            : '';
        const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
        const cleanSubject = typeof subject === 'string' && subject.trim()
            ? subject.trim()
            : 'General enquiry';
        const cleanMessage = typeof message === 'string'
            ? message.trim()
            : '';

        if (
            !cleanName ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
            !cleanMessage
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid name, email and message.'
            });
        }

        if (
            cleanPhone &&
            !/^\+?[0-9\s()-]{10,18}$/.test(cleanPhone)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid phone number.'
            });
        }

        if (
            cleanName.length > 100 ||
            cleanSubject.length > 150 ||
            cleanMessage.length > 5000
        ) {
            return res.status(400).json({
                success: false,
                message: 'Your message is too long.'
            });
        }

        const savedMessage = await Contact.create({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            subject: cleanSubject,
            message: cleanMessage
        });

        let emailSent = false;

        try {
            if (
                !process.env.EMAIL_USER ||
                !process.env.EMAIL_PASS ||
                !process.env.ADMIN_EMAIL
            ) {
                throw new Error('Email environment variables are not configured.');
            }

            const adminMail = {
                from: process.env.EMAIL_USER,
                to: process.env.ADMIN_EMAIL,
                replyTo: cleanEmail,
                subject: `New website enquiry: ${cleanSubject}`,
                text:
                    `New contact message\n\n` +
                    `Name: ${cleanName}\n` +
                    `Email: ${cleanEmail}\n` +
                    `Phone: ${cleanPhone || 'Not provided'}\n` +
                    `Subject: ${cleanSubject}\n\n${cleanMessage}`,
                html: `
                    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
                        <h2>New website enquiry</h2>
                        <p><b>Name:</b> ${escapeHtml(cleanName)}</p>
                        <p><b>Email:</b> ${escapeHtml(cleanEmail)}</p>
                        <p><b>Phone:</b> ${escapeHtml(cleanPhone || 'Not provided')}</p>
                        <p><b>Subject:</b> ${escapeHtml(cleanSubject)}</p>
                        <hr/>
                        <p style="white-space:pre-wrap">${escapeHtml(cleanMessage)}</p>
                    </div>
                `
            };

            const customerMail = {
                from: process.env.EMAIL_USER,
                to: cleanEmail,
                subject: 'We received your message - BCA Cake Wala',
                text:
                    `Hi ${cleanName},\n\n` +
                    `Thank you for contacting BCA Cake Wala. ` +
                    `We have received your message and will get back to you soon.\n\n` +
                    `Your subject: ${cleanSubject}`,
                html: `
                    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
                        <h2>Hello ${escapeHtml(cleanName)}!</h2>
                        <p>Thank you for contacting BCA Cake Wala.
                        We have received your message and will get back to you soon.</p>
                        <p><b>Subject:</b> ${escapeHtml(cleanSubject)}</p>
                    </div>
                `
            };

            await Promise.all([
                transporter.sendMail(adminMail),
                transporter.sendMail(customerMail)
            ]);

            emailSent = true;

        } catch (mailError) {
            console.error('Contact email error:', mailError.message);
        }

        return res.status(201).json({
            success: true,
            emailSent,
            message: emailSent
                ? 'Your message was sent. A confirmation email has been sent to you.'
                : 'Your message was saved, but email notification could not be sent. Please contact the bakery directly if urgent.'
        });

    } catch (error) {
        console.error('Contact form error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Failed to save your message. Please try again.'
        });
    }
});

// ADMIN - VIEW ALL CUSTOMER MESSAGES
router.get('/', authenticate, authorize('admin'), async (req, res) => {
    try {
        const messages = await Contact.find().sort({ createdAt: -1 });

        return res.status(200).json(messages);

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to fetch messages.'
        });
    }
});

// ADMIN - DELETE CUSTOMER MESSAGE
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
    try {
        const deletedMessage = await Contact.findByIdAndDelete(req.params.id);

        if (!deletedMessage) {
            return res.status(404).json({
                message: 'Message not found.'
            });
        }

        return res.status(200).json({
            message: 'Message deleted successfully!'
        });

    } catch (error) {
        return res.status(400).json({
            message: 'Failed to delete message.'
        });
    }
});

module.exports = router;
