import React, { createContext, useState, useContext, useEffect } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await authAPI.verifyToken();
        if (response.data.valid) {
          setUser(response.data.user);
          localStorage.setItem('user', JSON.stringify(response.data.user));
        } else {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken(null);
          setUser(null);
        }
      } catch (error) {
        console.error('Token verification failed:', error);
        const status = error?.response?.status;
        if (status === 401 || status === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken(null);
          setUser(null);
        } else {
          const cachedUserRaw = localStorage.getItem('user');
          if (cachedUserRaw) {
            try {
              setUser(JSON.parse(cachedUserRaw));
            } catch (e) {
              // Ignore invalid cache and keep current state.
            }
          }
        }
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, [token]);

  const refreshUser = async () => {
    if (!token) {
      return null;
    }

    try {
      const response = await authAPI.verifyToken();
      if (response.data.valid) {
        setUser(response.data.user);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        return response.data.user;
      }
    } catch (error) {
      console.error('User refresh failed:', error);
    }

    return null;
  };

  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);

      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      
      setToken(token);
      setUser(user);
      
      toast.success('Login successful!');
      return { success: true, user };
    } catch (error) {
      const message = error.response?.data?.error || 'Login failed';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const register = async (userData) => {
    try {
      const response = await authAPI.register(userData);
      
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      
      setToken(token);
      setUser(user);
      
      toast.success('Registration successful!');
      return { success: true, user };
    } catch (error) {
      const message = error.response?.data?.error || 'Registration failed';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    toast.success('Logged out successfully');
  };

  const updateUser = (updates) => {
    setUser((prev) => {
      const next = prev ? { ...prev, ...updates } : prev;
      if (next) {
        localStorage.setItem('user', JSON.stringify(next));
      }
      return next;
    });
  };

  const normalizeRole = (value) => {
    const role = (value || '').toString().trim().toLowerCase();
    if (['teacher', 'faculty', 'lecturer'].includes(role)) {
      return 'instructor';
    }
    if (['administrator', 'superadmin', 'super_admin', 'root'].includes(role)) {
      return 'admin';
    }
    return role;
  };

  const normalizedRole = normalizeRole(user?.role);
  const isInstructorRole = normalizedRole === 'instructor' || normalizedRole === 'teacher';

  const value = {
    user,
    login,
    register,
    logout,
    refreshUser,
    updateUser,
    loading,
    isAuthenticated: !!user,
    isAdmin: normalizedRole === 'admin',
    isInstructor: isInstructorRole,
    isStudent: normalizedRole === 'student'
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
