import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI, instructorAPI } from '../services/api';
import { FiArrowLeft, FiUser, FiMail, FiCalendar, FiSave, FiBook, FiUsers, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

const InstructorProfile = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState({
    totalCourses: 0,
    publishedCourses: 0,
    totalStudents: 0,
  });
  const [formData, setFormData] = useState({
    full_name: '',
  });

  useEffect(() => {
    fetchInstructorProfile();
  }, []);

  const fetchInstructorProfile = async () => {
    setLoading(true);
    try {
      const [profileRes, coursesRes] = await Promise.all([
        authAPI.getProfile(),
        instructorAPI.getCourses(),
      ]);

      const profileData = profileRes.data?.profile;
      const courses = coursesRes.data?.courses || [];
      const publishedCourses = courses.filter((course) => course.is_published).length;
      const totalStudents = courses.reduce((acc, course) => acc + (course.enrollment_count || 0), 0);

      setProfile(profileData);
      setFormData({ full_name: profileData?.full_name || '' });
      setSummary({
        totalCourses: courses.length,
        publishedCourses,
        totalStudents,
      });

      if (profileData) {
        updateUser(profileData);
      }
    } catch (error) {
      console.error('Failed to fetch instructor profile:', error);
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
          <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 to-purple-600">
            <h1 className="text-2xl font-bold text-white">Instructor Profile</h1>
            <p className="text-indigo-100 mt-1 text-sm">
              Manage your instructor identity and track teaching activity.
            </p>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Total Courses</p>
                <p className="text-2xl font-bold text-gray-900 flex items-center">
                  <FiBook className="mr-2 h-5 w-5 text-indigo-600" />
                  {summary.totalCourses}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Published</p>
                <p className="text-2xl font-bold text-gray-900 flex items-center">
                  <FiCheckCircle className="mr-2 h-5 w-5 text-green-600" />
                  {summary.publishedCourses}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Students</p>
                <p className="text-2xl font-bold text-gray-900 flex items-center">
                  <FiUsers className="mr-2 h-5 w-5 text-blue-600" />
                  {summary.totalStudents}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-lg p-4 md:col-span-2">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Email</p>
                <p className="text-sm font-medium text-gray-900 flex items-center">
                  <FiMail className="mr-2 h-4 w-4 text-gray-500" />
                  {profile?.email || '-'}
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

export default InstructorProfile;
