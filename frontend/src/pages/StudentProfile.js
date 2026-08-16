import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI, studentAPI } from '../services/api';
import { FiArrowLeft, FiUser, FiMail, FiCalendar, FiSave, FiBook, FiTrendingUp } from 'react-icons/fi';
import toast from 'react-hot-toast';

const StudentProfile = () => {
  const navigate = useNavigate();
  const { user, updateUser, isStudent, isInstructor, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState({
    enrolledCourses: 0,
    averageProgress: 0,
  });
  const [formData, setFormData] = useState({
    full_name: '',
  });

  useEffect(() => {
    fetchStudentProfile();
  }, []);

  const fetchStudentProfile = async () => {
    setLoading(true);
    try {
      const [profileRes, coursesRes, progressRes] = await Promise.all([
        authAPI.getProfile(),
        studentAPI.getMyCourses(),
        studentAPI.getProgress(),
      ]);

      const profileData = profileRes.data?.profile;
      const courses = coursesRes.data?.courses || [];
      const progress = progressRes.data?.progress || [];
      const avgProgress = progress.length
        ? Math.round(
            progress.reduce((acc, item) => acc + (item.progress_percentage || 0), 0) / progress.length
          )
        : 0;

      setProfile(profileData);
      setFormData({ full_name: profileData?.full_name || '' });
      setSummary({
        enrolledCourses: courses.length,
        averageProgress: avgProgress,
      });

      if (profileData) {
        updateUser(profileData);
      }
    } catch (error) {
      console.error('Failed to fetch student profile:', error);
      toast.error('Failed to load profile');
      if (user) {
        setProfile(user);
        setFormData({ full_name: user.full_name || '' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullName = formData.full_name.trim();
    if (fullName.length < 2) {
      toast.error('Name must be at least 2 characters');
      return;
    }

    setSaving(true);
    try {
      const response = await authAPI.updateProfile({ full_name: fullName });
      const updatedProfile = response.data?.profile;
      setProfile(updatedProfile);
      updateUser(updatedProfile);
      toast.success('Profile updated successfully');
    } catch (error) {
      console.error('Failed to update profile:', error);
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (!isStudent) {
    if (isInstructor) {
      return <Navigate to="/instructor/profile" replace />;
    }
    if (isAdmin) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-6"
        >
          <FiArrowLeft className="mr-2 h-4 w-4" />
          Back
        </button>

        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
          <div className="px-6 py-5 bg-gradient-to-r from-sky-600 to-blue-600">
            <h1 className="text-2xl font-bold text-white">Student Profile</h1>
            <p className="text-blue-100 mt-1 text-sm">
              Keep your account details and learning identity up to date.
            </p>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Enrolled Courses</p>
                <p className="text-2xl font-bold text-gray-900 flex items-center">
                  <FiBook className="mr-2 h-5 w-5 text-blue-600" />
                  {summary.enrolledCourses}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Avg Progress</p>
                <p className="text-2xl font-bold text-gray-900 flex items-center">
                  <FiTrendingUp className="mr-2 h-5 w-5 text-green-600" />
                  {summary.averageProgress}%
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Joined</p>
                <p className="text-sm font-medium text-gray-900 flex items-center">
                  <FiCalendar className="mr-2 h-4 w-4 text-gray-500" />
                  {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '-'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Email</p>
                <p className="text-sm font-medium text-gray-900 flex items-center">
                  <FiMail className="mr-2 h-4 w-4 text-gray-500" />
                  {profile?.email || '-'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Role</p>
                <p className="text-sm font-medium text-gray-900">Student</p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <div className="relative">
                <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ full_name: e.target.value })}
                  className="input-field pl-10"
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div className="mt-6 flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary">
                  <FiSave className="mr-2 h-4 w-4 inline" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentProfile;
