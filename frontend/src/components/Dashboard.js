import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Dashboard.css';

const Dashboard = () => {
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleDetails, setVehicleDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Update user data periodically
    const updateUserData = async () => {
      try {
        // You might want to implement an endpoint to get fresh user data
      } catch (error) {
        console.error('Error updating user data:', error);
      }
    };

    updateUserData();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setVehicleDetails(null);

    try {
      const response = await axios.post('http://localhost:5000/api/vehicle-details', {
        vehicleNumber
      });

      setVehicleDetails(response.data.vehicleDetails);
      setMessage(`Search successful! Remaining credits: ${response.data.remainingCredits}`);
      
      // Update local user credits
      user.credits = response.data.remainingCredits;
    } catch (error) {
      setMessage(error.response?.data?.message || 'Error fetching vehicle details');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-container">
      <nav className="navbar">
        <div className="nav-brand">Vehicle Check System</div>
        <div className="nav-links">
          <span>Welcome, {user.username} (Credits: {user.credits})</span>
          <Link to="/change-password" className="nav-link">Change Password</Link>
          {user.role === 'admin' && (
            <Link to="/admin" className="nav-link">Admin Panel</Link>
          )}
          <button onClick={handleLogout} className="logout-button">Logout</button>
        </div>
      </nav>

      <div className="dashboard-content">
        <div className="search-section">
          <h2>Vehicle Details Search</h2>
          <h2>FOR CREDITS CALL 7989495671</h2>
          <form onSubmit={handleSearch} className="search-form">
            <div className="form-group">
              <label>Vehicle Number:</label>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="Enter vehicle number"
                required
                className="search-input"
              />
            </div>
            <button 
              type="submit" 
              disabled={loading || user.credits < 1}
              className="search-button"
            >
              {loading ? 'Searching...' : `Search (1 Credit)`}
            </button>
          </form>

          {user.credits < 1 && (
            <div className="warning-message">
              Insufficient credits. Please contact admin to add credits.
            </div>
          )}

          {message && (
            <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
              {message}
            </div>
          )}
        </div>

        {vehicleDetails && (
          <div className="results-section">
            <h3>Vehicle Details</h3>
            <div className="details-card">
              <pre>{JSON.stringify(vehicleDetails, null, 2)}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;