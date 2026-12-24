const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateToken, rateLimit } = require('../middleware/auth');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

router.post('/register', authLimiter, authController.registerOrLogin);
router.post('/verify-otp', authLimiter, authController.verifyOTP);
router.post('/update-profile', authenticateToken, authController.updateProfile);

module.exports = router;
