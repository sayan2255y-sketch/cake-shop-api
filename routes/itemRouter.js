
const express = require('express');
const Item = require('../models/itemModel');
const cloudinary = require('../config/cloudinary');
const upload = require('../middleware/multer');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = express.Router();

// Upload image to Cloudinary
function uploadImage(buffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: 'cake-shop-items' },
            (error, result) => {
                if (error) {
                    return reject(error);
                }
                resolve(result);
            }
        );

        stream.end(buffer);
    });
}

// GET all items
router.get('/', async (req, res) => {
    try {
        const items = await Item.find().populate('category');
        res.status(200).json(items);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET item by ID
router.get('/:id', async (req, res) => {
    try {
        const item = await Item.findById(req.params.id).populate('category');

        if (!item) {
            return res.status(404).json({ message: 'Item not found' });
        }

        res.status(200).json(item);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADD item
router.post(
    '/',
    authenticate,
    authorize('admin'),
    upload.single('image'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    message: 'Please upload an image'
                });
            }

            const uploadedImage = await uploadImage(req.file.buffer);

            const newItem = new Item({
                title: req.body.title,
                description: req.body.description,
                price: req.body.price,
                category: req.body.category,
                imageUrl: uploadedImage.secure_url,
                cloudinaryId: uploadedImage.public_id
            });

            await newItem.save();

            res.status(201).json({
                message: 'Item added successfully',
                item: newItem
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: error.message });
        }
    }
);

// UPDATE item
router.put(
    '/:id',
    authenticate,
    authorize('admin'),
    upload.single('image'),
    async (req, res) => {
        try {
            const item = await Item.findById(req.params.id);

            if (!item) {
                return res.status(404).json({
                    message: 'Item not found'
                });
            }

            if (req.body.title !== undefined) {
                item.title = req.body.title;
            }

            if (req.body.description !== undefined) {
                item.description = req.body.description;
            }

            if (req.body.price !== undefined) {
                item.price = req.body.price;
            }

            if (req.body.category !== undefined) {
                item.category = req.body.category;
            }

            if (req.file) {
                const uploadedImage = await uploadImage(req.file.buffer);

                if (item.cloudinaryId) {
                    await cloudinary.uploader.destroy(item.cloudinaryId);
                }

                item.imageUrl = uploadedImage.secure_url;
                item.cloudinaryId = uploadedImage.public_id;
            }

            await item.save();

            res.status(200).json({
                message: 'Item updated successfully',
                item
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: error.message });
        }
    }
);

// DELETE item
router.delete(
    '/:id',
    authenticate,
    authorize('admin'),
    async (req, res) => {
        try {
            const item = await Item.findById(req.params.id);

            if (!item) {
                return res.status(404).json({
                    message: 'Item not found'
                });
            }

            if (item.cloudinaryId) {
                await cloudinary.uploader.destroy(item.cloudinaryId);
            }

            await Item.findByIdAndDelete(req.params.id);

            res.status(200).json({
                message: 'Item deleted successfully'
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: error.message });
        }
    }
);

module.exports = router;