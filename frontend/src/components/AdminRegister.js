import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import './Auth.css';

const AdminRegister = () => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    secretKey: ''
  });
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setIsLoading(true);
    
    if (formData.password !== formData.confirmPassword) {
      setMessage('Passwords do not match');
      setIsLoading(false);
      return;
    }

    try {
      let result;
      
      // If user is already logged in as admin, use admin registration endpoint
      if (user && user.role === 'admin') {
        result = await registerAdminUser(formData.username, formData.password);
      } else {
        // If no admin exists, use setup endpoint
        result = await setupFirstAdmin(formData.username, formData.password, formData.secretKey);
      }
      
      if (result.success) {
        setMessage(result.message);
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      } else {
        setMessage(result.message);
      }
    } catch (error) {
      setMessage('Error creating admin account');
    } finally {
      setIsLoading(false);
    }
  };

  const registerAdminUser = async (username, password) => {
    const token = localStorage.getItem('token');
    
    const response = await fetch('http://localhost:5000/api/admin/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ username, password, credits: 1000 })
    });

    const data = await response.json();
    
    if (response.ok) {
      return { success: true, message: 'Admin user created successfully!' };
    } else {
      return { success: false, message: data.message || 'Failed to create admin user' };
    }
  };

  const setupFirstAdmin = async (username, password, secretKey) => {
    const response = await fetch('http://localhost:5000/api/setup-admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password, secretKey })
    });

    const data = await response.json();
    
    if (response.ok) {
      return { 
        success: true, 
        message: 'First admin user created successfully! You can now login.' 
      };
    } else {
      return { success: false, message: data.message || 'Failed to setup admin' };
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>Create Admin Account</h2>
        
        {!user || user.role !== 'admin' ? (
          <div className="admin-notice">
            <p><strong>First-Time Admin Setup</strong></p>
            <p>You are creating the first admin account for the system.</p>
          </div>
        ) : (
          <div className="admin-notice">
            <p><strong>Create New Admin User</strong></p>
            <p>You are logged in as an admin and can create additional admin accounts.</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>Admin Username:</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="Enter admin username"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Password:</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter password"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Confirm Password:</label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Confirm password"
              required
            />
          </div>

          {(!user || user.role !== 'admin') && (
            <div className="form-group">
              <label>Secret Key:</label>
              <input
                type="password"
                name="secretKey"
                value={formData.secretKey}
                onChange={handleChange}
                placeholder="Enter secret key: ADMIN_SETUP_2024"
                required
              />
              <small className="secret-key-hint">
                Use secret key: <code>ADMIN_SETUP_2024</code>
              </small>
            </div>
          )}

          {message && (
            <div className={`message ${message.includes('successful') ? 'success' : 'error'}`}>
              {message}
            </div>
          )}
          
          <button 
            type="submit" 
            className="auth-button admin-button"
            disabled={isLoading}
          >
            {isLoading ? 'Creating Admin...' : 'Create Admin Account'}
          </button>
        </form>

        <div className="auth-links">
          <p className="auth-link">
            Already have an account? <Link to="/login">Login here</Link>
          </p>
          <p className="auth-link">
            Need regular account? <Link to="/register">User Registration</Link>
          </p>
          {user && user.role === 'admin' && (
            <p className="auth-link">
              <Link to="/admin/dashboard">Back to Admin Dashboard</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminRegister;