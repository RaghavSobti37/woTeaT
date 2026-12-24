const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getJwtSecret } = require('../middleware/auth');

// Setup Twilio if available in env, else mock
let twilioClient;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

// Generate 6-digit OTP
const generateOTP = () => crypto.randomInt(100000, 1000000).toString();

exports.registerOrLogin = async (req, res) => {
  try {
    const { name, email, phone, gender, location } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });

    let user = await User.findOne({ where: { phone } });

    if (!user) {
      if (!name || !email || !gender) {
         return res.status(400).json({ error: 'Name, email, and gender are required for registration' });
      }
      user = await User.create({ 
        name, email, phone, gender, 
        locationLat: location?.lat, 
        locationLng: location?.lng,
        isVerified: true
      });
    } else {
      if (location) {
        user.locationLat = location.lat;
        user.locationLng = location.lng;
      }
      await user.save();
    }

    const token = jwt.sign({ id: user.id }, getJwtSecret(), { algorithm: 'HS256', expiresIn: '7d' });

    res.json({ 
      message: 'Login successful (OTP Disabled)', 
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        walletBalance: user.walletBalance,
        tasteProfile: {
          vector: user.tasteVector,
          persona: user.tastePersona
        }
      }
    });
  } catch (err) {
    console.error('Error in registerOrLogin:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.verifyOTP = async (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required' });

    const user = await User.findOne({ where: { phone } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.otp || !user.otpExpires || user.otp !== String(otp) || user.otpExpires < new Date()) {
      return res.status(401).json({ error: 'Invalid or expired OTP' });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpires = null;
    await user.save();

    const token = jwt.sign({ id: user.id }, getJwtSecret(), { algorithm: 'HS256', expiresIn: '7d' });

    res.json({ 
      message: 'Verified successfully', 
      token, 
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        walletBalance: user.walletBalance,
        tasteProfile: {
          vector: user.tasteVector,
          persona: user.tastePersona
        }
      }
    });
  } catch (err) {
    console.error('Error in verifyOTP:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    // walletBalance is deliberately NOT accepted from the client: users must not be able to set their own balance.
    const { tasteProfile } = req.body;
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (tasteProfile) {
      if (tasteProfile.vector !== undefined) {
        const vector = tasteProfile.vector;
        if (!Array.isArray(vector) || vector.length !== 5 || !vector.every((n) => typeof n === 'number' && Number.isFinite(n))) {
          return res.status(400).json({ error: 'tasteProfile.vector must be an array of 5 numbers' });
        }
        user.tasteVector = vector;
      }
      if (tasteProfile.persona !== undefined) {
        if (typeof tasteProfile.persona !== 'string' || tasteProfile.persona.length > 100) {
          return res.status(400).json({ error: 'Invalid tasteProfile.persona' });
        }
        user.tastePersona = tasteProfile.persona;
      }
    }

    await user.save();
    res.json({
      message: 'Profile updated',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        walletBalance: user.walletBalance,
        tasteProfile: { vector: user.tasteVector, persona: user.tastePersona }
      }
    });
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};
