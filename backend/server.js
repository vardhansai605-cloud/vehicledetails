const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const axios = require('axios');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// MongoDB Connection
const MONGODB_URI = "mongodb+srv://saivardhan:Asdf%401234@project.aszbsv8.mongodb.net/?retryWrites=true&w=majority&appName=Project";
mongoose.connect(MONGODB_URI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.log(err));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  credits: { type: Number, default: 0 },
  role: { type: String, default: 'user' },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Attestr API Configuration
const ATTESTR_CONFIG = {
  BASE_URL: 'https://api.attestr.com/api/v2/public/checkx/rc',
  AUTH_TOKEN: 'Basic T1gweVFKSHg3TUVXVDJGeGMyLjgyMmQxMWMxYTBhMmUzNzEzZjg1ZTlhNzZlYzM3YmJjOmJmYjAzM2Q1OTVjNWE3MzM2Y2JkNzY2MDkzZmRjOWZiMDIwM2U0NDUyYmQ1OTYxNQ==',
  TIMEOUT: 30000
};

// Middleware to verify token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Utility function to validate vehicle number
const validateVehicleNumber = (vehicleNumber) => {
  if (!vehicleNumber || typeof vehicleNumber !== 'string') {
    return { isValid: false, message: 'Vehicle number is required' };
  }
  
  const cleanNumber = vehicleNumber.trim().toUpperCase();
  
  if (cleanNumber.length < 5) {
    return { isValid: false, message: 'Vehicle number must be at least 5 characters long' };
  }
  
  // Basic Indian vehicle number validation pattern
  const vehiclePattern = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,2}[0-9]{1,4}$/;
  if (!vehiclePattern.test(cleanNumber)) {
    return { 
      isValid: false, 
      message: 'Please enter a valid Indian vehicle number format (e.g., AP09CU7296)' 
    };
  }
  
  return { isValid: true, cleanNumber };
};

// Utility function to format vehicle response
const formatVehicleResponse = (apiData, vehicleNumber, creditsUsed, remainingCredits) => {
  // Base response structure
  const baseResponse = {
    success: apiData.valid === true,
    valid: apiData.valid,
    message: apiData.message || (apiData.valid ? 'Vehicle details fetched successfully' : 'Vehicle not found'),
    vehicle_number: vehicleNumber,
    timestamp: new Date().toISOString(),
    credits_used: creditsUsed,
    remaining_credits: remainingCredits,
    api_connected: true,
    source: 'attestr_api_v2'
  };

  // If vehicle is not valid, return only base fields
  if (!apiData.valid) {
    return baseResponse;
  }

  // If vehicle is valid, include all available data
  return {
    ...baseResponse,
    
    // Vehicle Registration Details
    status: apiData.status,
    registered: apiData.registered,
    rto: apiData.rto,
    commercial: apiData.commercial,
    
    // Owner Details
    owner: apiData.owner,
    masked: apiData.masked,
    ownerNumber: apiData.ownerNumber,
    father: apiData.father,
    currentAddress: apiData.currentAddress,
    permanentAddress: apiData.permanentAddress,
    mobile: apiData.mobile,
    
    // Vehicle Specifications
    category: apiData.category,
    categoryDescription: apiData.categoryDescription,
    chassisNumber: apiData.chassisNumber,
    engineNumber: apiData.engineNumber,
    makerDescription: apiData.makerDescription,
    makerModel: apiData.makerModel,
    makerVariant: apiData.makerVariant,
    bodyType: apiData.bodyType,
    fuelType: apiData.fuelType,
    colorType: apiData.colorType,
    normsType: apiData.normsType,
    cubicCapacity: apiData.cubicCapacity,
    grossWeight: apiData.grossWeight,
    wheelBase: apiData.wheelBase,
    unladenWeight: apiData.unladenWeight,
    cylinders: apiData.cylinders,
    seatingCapacity: apiData.seatingCapacity,
    sleepingCapacity: apiData.sleepingCapacity,
    standingCapacity: apiData.standingCapacity,
    manufactured: apiData.manufactured,
    exShowroomPrice: apiData.exShowroomPrice,
    
    // Insurance & Financial Details
    financed: apiData.financed,
    lender: apiData.lender,
    insuranceProvider: apiData.insuranceProvider,
    insurancePolicyNumber: apiData.insurancePolicyNumber,
    insuranceUpto: apiData.insuranceUpto,
    
    // Compliance & Certificates
    fitnessUpto: apiData.fitnessUpto,
    pollutionCertificateNumber: apiData.pollutionCertificateNumber,
    pollutionCertificateUpto: apiData.pollutionCertificateUpto,
    taxUpto: apiData.taxUpto,
    taxPaidUpto: apiData.taxPaidUpto,
    
    // Permits
    permitNumber: apiData.permitNumber,
    permitIssued: apiData.permitIssued,
    permitFrom: apiData.permitFrom,
    permitUpto: apiData.permitUpto,
    nationalPermitNumber: apiData.nationalPermitNumber,
    nationalPermitIssued: apiData.nationalPermitIssued,
    nationalPermitFrom: apiData.nationalPermitFrom,
    nationalPermitUpto: apiData.nationalPermitUpto,
    nationalPermitIssuedBy: apiData.nationalPermitIssuedBy,
    
    // Legal Status
    blacklistStatus: apiData.blacklistStatus,
    blacklistDetails: apiData.blacklistDetails,
    nocDetails: apiData.nocDetails,
    challanDetails: apiData.challanDetails,
    nonUseStatus: apiData.nonUseStatus,
    nonUseFrom: apiData.nonUseFrom,
    nonUseTo: apiData.nonUseTo
  };
};

// Routes

// Register
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    // Check if user exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = new User({
      username,
      password: hashedPassword,
      credits: 0
    });

    await user.save();

    res.status(201).json({ message: 'User registered successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    // Find user
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user._id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        credits: user.credits,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Change Password
app.post('/api/change-password', authenticateToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user.userId;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: 'Old password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify old password
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Old password is incorrect' });
    }

    // Hash new password
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Enhanced Vehicle Details API
app.post('/api/vehicle-details', authenticateToken, async (req, res) => {
  let user;
  try {
    const { vehicleNumber } = req.body;
    const userId = req.user.userId;

    console.log('🔍 Searching for vehicle:', vehicleNumber);

    // Get user with proper error handling
    user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user has credits
    if (user.credits < 1) {
      return res.status(400).json({ 
        message: 'Insufficient credits', 
        remainingCredits: user.credits 
      });
    }

    // Validate vehicle number
    const validation = validateVehicleNumber(vehicleNumber);
    if (!validation.isValid) {
      return res.status(400).json({
        message: validation.message,
        remainingCredits: user.credits
      });
    }

    const cleanVehicleNumber = validation.cleanNumber;

    // Prepare request data as per Attestr API documentation
    const requestData = {
      reg: cleanVehicleNumber
    };

    console.log('📤 API Request Data:', JSON.stringify(requestData, null, 2));

    let apiResponse;
    
    try {
      console.log('🔄 Calling Attestr API...');
      
      // Make API call with correct parameters as per documentation
      apiResponse = await axios({
        method: 'POST',
        url: ATTESTR_CONFIG.BASE_URL,
        headers: {
          'Authorization': ATTESTR_CONFIG.AUTH_TOKEN,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        data: requestData,
        timeout: ATTESTR_CONFIG.TIMEOUT
      });

      console.log('📥 API Response Status:', apiResponse.status);
      console.log('📥 API Response Data:', JSON.stringify(apiResponse.data, null, 2));

    } catch (error) {
      console.error('❌ API Connection Failed:');
      
      if (error.response) {
        // API returned error response
        console.error('Error Response:', error.response.status, error.response.data);
        return res.status(400).json({
          message: `Vehicle API Error: ${error.response.status}`,
          remainingCredits: user.credits,
          apiError: error.response.data
        });
      } else if (error.request) {
        // No response received
        console.error('No Response Received:', error.request);
        return res.status(503).json({
          message: 'Vehicle API service is temporarily unavailable',
          remainingCredits: user.credits,
          error: 'Service unavailable'
        });
      } else {
        // Other errors
        console.error('Error:', error.message);
        return res.status(500).json({
          message: 'Error connecting to vehicle API',
          remainingCredits: user.credits,
          error: error.message
        });
      }
    }

    // Process API response
    const apiData = apiResponse.data;

    // Check if vehicle is valid according to API response
    if (!apiData.valid) {
      return res.status(400).json({
        message: apiData.message || 'Invalid vehicle number or vehicle not found',
        remainingCredits: user.credits,
        vehicleDetails: formatVehicleResponse(apiData, cleanVehicleNumber, 0, user.credits)
      });
    }

    // Vehicle is valid - deduct credit
    user.credits -= 1;
    await user.save();
    console.log(`💰 Credit deducted. User ${user.username} now has ${user.credits} credits`);

    // Format complete response
    const formattedVehicleDetails = formatVehicleResponse(
      apiData, 
      cleanVehicleNumber, 
      1, 
      user.credits
    );

    res.json({
      vehicleDetails: formattedVehicleDetails,
      remainingCredits: user.credits,
      message: 'Vehicle details fetched successfully'
    });

  } catch (error) {
    console.error('💥 Unexpected Error in vehicle details:', error);
    
    res.status(500).json({ 
      message: 'Error processing vehicle details request', 
      error: error.message,
      remainingCredits: user ? user.credits : 0
    });
  }
});

// Get User Profile
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Test Vehicle API Endpoint (without authentication)
app.post('/api/test-vehicle-api', async (req, res) => {
  try {
    const { vehicleNumber } = req.body;
    
    if (!vehicleNumber) {
      return res.status(400).json({ message: 'Vehicle number is required' });
    }

    const validation = validateVehicleNumber(vehicleNumber);
    if (!validation.isValid) {
      return res.status(400).json({ message: validation.message });
    }

    const testData = {
      reg: validation.cleanNumber
    };

    console.log('🧪 Testing Vehicle API with data:', JSON.stringify(testData, null, 2));

    const apiResponse = await axios({
      method: 'POST',
      url: ATTESTR_CONFIG.BASE_URL,
      headers: {
        'Authorization': ATTESTR_CONFIG.AUTH_TOKEN,
        'Content-Type': 'application/json'
      },
      data: testData,
      timeout: 15000
    });

    console.log('📥 Test Response Status:', apiResponse.status);
    console.log('📥 Test Response Data:', JSON.stringify(apiResponse.data, null, 2));

    // Analyze the response
    const analysis = {
      is_valid: apiResponse.data.valid === true,
      has_vehicle_data: apiResponse.data.valid && Object.keys(apiResponse.data).length > 2,
      fields_available: Object.keys(apiResponse.data).filter(key => key !== 'valid' && key !== 'message'),
      total_fields: Object.keys(apiResponse.data).length,
      response_structure: 'Matches Attestr API documentation'
    };

    res.json({
      success: true,
      status: apiResponse.status,
      data: apiResponse.data,
      analysis: analysis,
      message: 'Vehicle API test completed successfully'
    });

  } catch (error) {
    console.error('❌ Vehicle API Test Failed:', error.response?.data || error.message);
    
    const errorResponse = {
      success: false,
      message: 'Vehicle API test failed',
      error: {
        message: error.message,
        code: error.code,
        status: error.response?.status
      }
    };

    if (error.response) {
      errorResponse.api_response = error.response.data;
    }

    res.status(500).json(errorResponse);
  }
});

// Admin Routes

// Get all users (Admin only)
app.get('/api/admin/users', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const users = await User.find({}, { password: 0 }).sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update user credits (Admin only)
app.put('/api/admin/users/:id/credits', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { credits } = req.body;
    
    if (typeof credits !== 'number' || credits < 0) {
      return res.status(400).json({ message: 'Credits must be a positive number' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { credits: parseInt(credits) },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Credits updated successfully', user });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Change user password (Admin only)
app.put('/api/admin/users/:id/password', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { newPassword } = req.body;
    
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { password: hashedPassword },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Password updated successfully', user });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create admin user route
app.post('/api/create-admin', async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const existingAdmin = await User.findOne({ username: 'admin' });
    if (existingAdmin) {
      return res.status(400).json({ message: 'Admin user already exists' });
    }

    const admin = new User({
      username: 'admin',
      password: hashedPassword,
      credits: 1000,
      role: 'admin'
    });
    
    await admin.save();
    res.json({ message: 'Admin user created successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error creating admin', error: error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'Vehicle RC Verification API'
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 MongoDB Connected`);
  console.log(`🔗 Health Check: GET http://localhost:${PORT}/api/health`);
  console.log(`🔗 Test Vehicle API: POST http://localhost:${PORT}/api/test-vehicle-api`);
  console.log(`👤 Create admin: POST http://localhost:${PORT}/api/create-admin`);
  console.log(`📋 API Documentation matches Attestr RC Verification API v2`);
});