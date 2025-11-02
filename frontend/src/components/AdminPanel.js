import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './AdminPanel.css';

const AdminPanel = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [credits, setCredits] = useState('');
  
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/users');
      setUsers(response.data);
    } catch (error) {
      setMessage('Error fetching users');
    } finally {
      setLoading(false);
    }
  };

  const updateUserCredits = async (userId) => {
    try {
      await axios.put(`http://localhost:5000/api/admin/users/${userId}/credits`, {
        credits: parseInt(credits)
      });
      
      setMessage('Credits updated successfully');
      setEditingUser(null);
      setCredits('');
      fetchUsers();
    } catch (error) {
      setMessage('Error updating credits');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="admin-container">
      <nav className="navbar">
        <div className="nav-brand">Admin Panel</div>
        <div className="nav-links">
          <span>Welcome, Admin {user.username}</span>
          <button onClick={() => navigate('/dashboard')} className="nav-button">
            User Dashboard
          </button>
          <button onClick={handleLogout} className="logout-button">Logout</button>
        </div>
      </nav>

      <div className="admin-content">
        <h2>User Management</h2>
        
        {message && (
          <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
            {message}
          </div>
        )}

        <div className="users-table-container">
          <table className="users-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Role</th>
                <th>Credits</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user._id}>
                  <td>{user.username}</td>
                  <td>
                    <span className={`role-badge ${user.role}`}>
                      {user.role}
                    </span>
                  </td>
                  <td>{user.credits}</td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td>
                    {editingUser === user._id ? (
                      <div className="edit-form">
                        <input
                          type="number"
                          value={credits}
                          onChange={(e) => setCredits(e.target.value)}
                          placeholder="New credits"
                          className="credits-input"
                        />
                        <button 
                          onClick={() => updateUserCredits(user._id)}
                          className="save-button"
                        >
                          Save
                        </button>
                        <button 
                          onClick={() => setEditingUser(null)}
                          className="cancel-button"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => {
                          setEditingUser(user._id);
                          setCredits(user.credits);
                        }}
                        className="edit-button"
                      >
                        Edit Credits
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;