import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  FiUser,
  FiMail,
  FiLock,
  FiEye,
  FiEyeOff,
  FiUserPlus,
  FiBookOpen,
  FiUsers,
  FiBarChart2,
  FiClipboard,
} from 'react-icons/fi';

const Register = () => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const fullNameRegex = /^[A-Za-z ]+$/;
  const navigate = useNavigate();
  const { register } = useAuth();
  const logoPath = '/thinkshell-logo.png';
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'student',
  });
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    if (e.target.name === 'full_name') {
      const sanitizedFullName = e.target.value.replace(/[^A-Za-z ]/g, '');
      setFormData((prev) => ({
        ...prev,
        full_name: sanitizedFullName,
      }));
      return;
    }

    if (e.target.name === 'email') {
      setEmailError('');
    }

    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const fullName = (formData.full_name || '').trim();
    const email = (formData.email || '').trim();
    const password = formData.password || '';
    const role = (formData.role || '').trim();

    if (!fullName) {
      toast.error('Full name is required');
      return;
    }
    if (!fullNameRegex.test(fullName)) {
      toast.error('Full name cannot contain special characters');
      return;
    }
    if (!email) {
      setEmailError('Email is required');
      return;
    }
    if (!emailRegex.test(email)) {
      setEmailError('Enter valid email');
      return;
    }
    if (!password) {
      toast.error('Password is required');
      return;
    }
    if (!role) {
      toast.error('Account type is required');
      return;
    }
    setEmailError('');

    setLoading(true);

    const result = await register({
      ...formData,
      full_name: fullName,
      email,
      role,
    });
    if (result.success) {
      if (result.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (result.user.role === 'instructor') {
        navigate('/instructor/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } else if ((result.error || '').toLowerCase().includes('valid email')) {
      setEmailError('Enter valid email');
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
        <div className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-[#1C1C1C] via-[#222222] to-[#2E2E2E] p-12">
          <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-[#C9A227]/15 blur-3xl"></div>
          <div className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[#C9A227]/10 blur-3xl"></div>
          <div className="relative z-10 max-w-lg text-[#F5F5F5]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/40 bg-[#C9A227]/10 px-4 py-1.5 text-xs font-semibold mb-8">
              <FiBookOpen className="h-3.5 w-3.5 text-[#C9A227]" />
              Join Thinkshell LMS
            </div>
            <h1 className="text-4xl font-extrabold leading-tight text-[#F5F5F5]">
              Build your account and start teaching or learning immediately.
            </h1>
            <p className="mt-4 text-[#D8D8D8]">
              Create your LMS profile to access a clean, role-focused platform for courses, assignments, quizzes, and progress tracking.
            </p>
            <div className="mt-8 space-y-3">
              <div className="flex items-start gap-3">
                <FiUsers className="h-5 w-5 text-[#C9A227] mt-0.5" />
                <p className="text-sm text-[#F5F5F5]">Student and instructor role support</p>
              </div>
              <div className="flex items-start gap-3">
                <FiClipboard className="h-5 w-5 text-[#C9A227] mt-0.5" />
                <p className="text-sm text-[#F5F5F5]">Assignments, content, and quizzes ready</p>
              </div>
              <div className="flex items-start gap-3">
                <FiBarChart2 className="h-5 w-5 text-[#C9A227] mt-0.5" />
                <p className="text-sm text-[#F5F5F5]">Real progress and course analytics visibility</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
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
                <h2 className="text-3xl font-bold text-[#1C1C1C]">Create Account</h2>
                <p className="mt-2 text-sm text-[#2E2E2E]">
                  Register as a student or instructor
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit} noValidate>
                <div>
                  <label htmlFor="full_name" className="block text-sm font-medium text-[#1C1C1C] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7A7A]" />
                    <input
                      id="full_name"
                      name="full_name"
                      type="text"
                      required
                      className="input-field pl-10"
                      placeholder="Your full name"
                      value={formData.full_name}
                      onChange={handleChange}
                    />
                  </div>
                </div>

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
                {emailError && (
                  <p className="mt-1 text-xs text-red-600">{emailError}</p>
                )}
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
                      autoComplete="new-password"
                      required
                      className="input-field pl-10 pr-10"
                      placeholder="Create a secure password"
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

                <div>
                  <label htmlFor="role" className="block text-sm font-medium text-[#1C1C1C] mb-1.5">
                    Account Type
                  </label>
                  <select
                    id="role"
                    name="role"
                    className="input-field"
                    value={formData.role}
                    onChange={handleChange}
                  >
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center px-4 py-3 rounded-lg bg-[#1C1C1C] text-[#FFFFFF] font-semibold hover:bg-[#2E2E2E] disabled:opacity-60 transition"
                >
                  <FiUserPlus className="mr-2 h-4 w-4" />
                  {loading ? 'Creating account...' : 'Create Account'}
                </button>
              </form>

              <div className="mt-6 text-center text-sm text-[#2E2E2E]">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-[#C9A227] hover:text-[#B89220]">
                  Sign in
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
      </div>
    </div>
  );
};

export default Register;
