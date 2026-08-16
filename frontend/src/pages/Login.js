import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import {
  FiMail,
  FiLock,
  FiLogIn,
  FiEye,
  FiEyeOff,
} from 'react-icons/fi';

const Login = () => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const navigate = useNavigate();
  const { login } = useAuth();
  const logoPath = '/thinkshell-logo.png';
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [devResetToken, setDevResetToken] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');

    const email = (formData.email || '').trim();
    if (!emailRegex.test(email)) {
      setLoginError('Enter valid email');
      return;
    }

    setLoading(true);

    const result = await login(email, formData.password);
    if (result.success) {
      if (result.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (result.user.role === 'instructor') {
        navigate('/instructor/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } else {
      setLoginError(result.error || 'Login failed');
    }

    setLoading(false);
  };

  const handleForgotPasswordRequest = async (e) => {
    if (e) e.preventDefault();
    setForgotLoading(true);
    setForgotError('');
    setForgotMessage('');
    setResetError('');
    setResetMessage('');
    setDevResetToken('');

    const email = (forgotEmail || '').trim();
    if (!emailRegex.test(email)) {
      setForgotError('Enter valid email');
      setForgotLoading(false);
      return;
    }

    try {
      const response = await authAPI.forgotPassword(email);
      const payload = response?.data || {};
      setForgotMessage(payload.message || 'Reset token generated.');
      if (payload.reset_token) {
        setDevResetToken(payload.reset_token);
        setResetToken(payload.reset_token);
      } else {
        setForgotError('Token was not returned. Ensure backend is restarted and use a registered email.');
      }
    } catch (error) {
      const message = error?.response?.data?.error || 'Failed to generate reset token';
      setForgotError(message);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    if (e) e.preventDefault();
    setResetLoading(true);
    setResetError('');
    setResetMessage('');

    if (newPassword !== confirmNewPassword) {
      setResetError('Passwords do not match');
      setResetLoading(false);
      return;
    }

    try {
      const response = await authAPI.resetPassword({
        token: resetToken.trim(),
        new_password: newPassword,
        confirm_password: confirmNewPassword,
      });
      const payload = response?.data || {};
      setResetMessage(payload.message || 'Password reset successful');
      setNewPassword('');
      setConfirmNewPassword('');
      setResetToken('');
      setDevResetToken('');
    } catch (error) {
      const message = error?.response?.data?.error || 'Failed to reset password';
      setResetError(message);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F5F5F5] to-[#ECECEC] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="bg-[#FFFFFF] rounded-2xl shadow-xl border border-[#D6D6D6] p-8">
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 inline-flex items-center justify-center rounded-2xl border border-[#C9A227]/35 bg-[#1C1C1C] px-4 py-3 shadow-lg shadow-black/20">
              <img
                src={logoPath}
                alt="Thinkshell Logo"
                className="h-14 w-auto object-contain"
              />
            </div>
            <h2 className="text-3xl font-bold text-[#1C1C1C]">Sign In</h2>
            <p className="mt-2 text-sm text-[#2E2E2E]">
              Login to continue to your dashboard
            </p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#1C1C1C] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7A7A]" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="input-field pl-10"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1C1C1C] mb-1.5">
                Password
              </label>
              <div className="relative">
                <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7A7A]" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="input-field pl-10 pr-10"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A7A7A] hover:text-[#1C1C1C]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword((prev) => !prev);
                  setForgotEmail(formData.email || '');
                  setForgotError('');
                  setForgotMessage('');
                  setResetError('');
                  setResetMessage('');
                }}
                className="text-sm font-medium text-[#C9A227] hover:text-[#B89220]"
              >
                Forgot password?
              </button>
              {loginError && (
                <span className="text-sm text-red-600">{loginError}</span>
              )}
            </div>

            {showForgotPassword && (
              <div className="rounded-lg border border-[#D6D6D6] bg-[#FAFAFA] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#1C1C1C]">Reset your password</p>

                <div className="space-y-2">
                  <input
                    type="email"
                    placeholder="Enter your account email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="input-field"
                  />
                  <button
                    type="button"
                    onClick={handleForgotPasswordRequest}
                    disabled={forgotLoading}
                    className="w-full rounded-lg bg-[#1C1C1C] px-3 py-2 text-sm font-semibold text-white hover:bg-[#2E2E2E] disabled:opacity-60"
                  >
                    {forgotLoading ? 'Generating token...' : 'Generate reset token'}
                  </button>
                </div>

                {forgotMessage && (
                  <p className="text-xs text-green-700">{forgotMessage}</p>
                )}
                {forgotError && (
                  <p className="text-xs text-red-600">{forgotError}</p>
                )}

                {devResetToken && (
                  <p className="text-xs text-[#2E2E2E] break-all">
                    Dev token: <span className="font-mono">{devResetToken}</span>
                  </p>
                )}

                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Reset token"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="input-field"
                  />
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="New password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="input-field pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A7A7A] hover:text-[#1C1C1C]"
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    >
                      {showNewPassword ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showConfirmNewPassword ? 'text' : 'password'}
                      placeholder="Confirm new password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="input-field pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A7A7A] hover:text-[#1C1C1C]"
                      aria-label={showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmNewPassword ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={resetLoading}
                    className="w-full rounded-lg bg-[#C9A227] px-3 py-2 text-sm font-semibold text-[#1C1C1C] hover:bg-[#B89220] disabled:opacity-60"
                  >
                    {resetLoading ? 'Resetting...' : 'Reset password'}
                  </button>
                </div>

                {resetMessage && (
                  <p className="text-xs text-green-700">{resetMessage}</p>
                )}
                {resetError && (
                  <p className="text-xs text-red-600">{resetError}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center px-4 py-3 rounded-lg bg-[#1C1C1C] text-[#FFFFFF] font-semibold hover:bg-[#2E2E2E] disabled:opacity-60 transition"
            >
              <FiLogIn className="mr-2 h-4 w-4" />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-[#2E2E2E]">
            New here?{' '}
            <Link to="/register" className="font-semibold text-[#C9A227] hover:text-[#B89220]">
              Create account
            </Link>
          </div>
          <div className="mt-2 text-center text-sm text-[#2E2E2E]">
            <Link to="/" className="font-medium hover:text-[#1C1C1C]">
              Back to homepage
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
