
const express = require('express');
const router = express.Router();

const Product = require('../models/productModel');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

// GET: সব Products দেখাবে
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });

    return res.status(200).json(products);
  } catch (error) {
    console.error('Get products error:', error);

    return res.status(500).json({
      message: 'Failed to fetch products',
      error: error.message
    });
  }
});

// GET: একটি Product দেখাবে
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        message: 'Product not found'
      });
    }

    return res.status(200).json(product);
  } catch (error) {
    console.error('Get single product error:', error);

    return res.status(400).json({
      message: 'Failed to fetch product',
      error: error.message
    });
  }
});

// POST: নতুন Product তৈরি করবে (Admin only)
router.post(
  '/',
  authenticate,
  authorize('admin'),
  async (req, res) => {
    try {
      const product = await Product.create(req.body);

      return res.status(201).json({
        success: true,
        message: 'Product created successfully',
        product
      });
    } catch (error) {
      console.error('Create product error:', error);

      return res.status(400).json({
        message: 'Failed to create product',
        error: error.message
      });
    }
  }
);

// PUT: Product Update করবে (Admin only)
router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req, res) => {
    try {
      const product = await Product.findByIdAndUpdate(
        req.params.id,
        req.body,
        {
          new: true,
          runValidators: true
        }
      );

      if (!product) {
        return res.status(404).json({
          message: 'Product not found'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Product updated successfully',
        product
      });
    } catch (error) {
      console.error('Update product error:', error);

      return res.status(400).json({
        message: 'Failed to update product',
        error: error.message
      });
    }
  }
);

// DELETE: Product Delete করবে (Admin only)
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req, res) => {
    try {
      const product = await Product.findByIdAndDelete(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: 'Product not found'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Product deleted successfully'
      });
    } catch (error) {
      console.error('Delete product error:', error);

      return res.status(400).json({
        message: 'Failed to delete product',
        error: error.message
      });
    }
  }
);

module.exports = router;
