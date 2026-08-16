import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { instructorAPI } from '../services/api';
import { FiBook, FiArrowLeft, FiSave, FiGlobe, FiLock } from 'react-icons/fi';
import toast from 'react-hot-toast';

const CreateCourse = () => {
  const navigate = useNavigate();
  const { courseId } = useParams();
  const { user } = useAuth();
  const isEditMode = Boolean(courseId);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(isEditMode);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'General',
    difficulty: 'Beginner',
    duration: 0,
    is_published: false  // Keep as false, but add clear UI
  });

  useEffect(() => {
    if (!isEditMode) {
      setInitializing(false);
      return;
    }

    const fetchCourse = async () => {
      try {
        const response = await instructorAPI.getCourseById(courseId);
        const existingCourse = response.data?.course;

        if (!existingCourse) {
          toast.error('Course not found');
          navigate('/instructor/dashboard', { replace: true });
          return;
        }

        setFormData({
          title: existingCourse.title || '',
          description: existingCourse.description || '',
          category: existingCourse.category || 'General',
          difficulty: existingCourse.difficulty || 'Beginner',
          duration: existingCourse.duration || 0,
          is_published: Boolean(existingCourse.is_published)
        });
      } catch (error) {
        console.error('Failed to load course for editing:', error);
        toast.error('Failed to load course details');
        navigate('/instructor/dashboard', { replace: true });
      } finally {
        setInitializing(false);
      }
    };

    fetchCourse();
  }, [courseId, isEditMode, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      toast.error('Course title is required');
      return;
    }
    
    if (!formData.description.trim()) {
      toast.error('Course description is required');
      return;
    }
    
    setLoading(true);
    try {
      if (isEditMode) {
        await instructorAPI.updateCourse(courseId, formData);
        toast.success('Course updated successfully!');
        navigate(`/courses/${courseId}`);
      } else {
        const response = await instructorAPI.createCourse(formData);
        const createdCourseId = response.data?.course?.id || response.data?.course?._id;

        if (!createdCourseId) {
          throw new Error('Course was not created. Please try again.');
        }

        toast.success(
          formData.is_published
            ? 'Course created and published successfully!'
            : 'Course created as draft successfully!'
        );

        navigate(`/courses/${createdCourseId}`);
      }
    } catch (error) {
      console.error(`Failed to ${isEditMode ? 'update' : 'create'} course:`, error);
      toast.error(
        error.response?.data?.error
          || error.message
          || `Failed to ${isEditMode ? 'update' : 'create'} course`
      );
    } finally {
      setLoading(false);
    }
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center text-gray-600 hover:text-gray-900 mb-6"
        >
          <FiArrowLeft className="mr-2 h-4 w-4" />
          Back
        </button>
        
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-primary-600 to-primary-700">
            <h1 className="text-2xl font-bold text-white flex items-center">
              <FiBook className="mr-2 h-6 w-6" />
              {isEditMode ? 'Edit Course' : 'Create New Course'}
            </h1>
          </div>
          
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Course Title *
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="input-field"
                placeholder="e.g., Introduction to Python Programming"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Course Description *
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="4"
                className="input-field"
                placeholder="Describe what students will learn in this course..."
                required
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="input-field"
                >
                  <option value="General">General</option>
                  <option value="Programming">Programming</option>
                  <option value="Business">Business</option>
                  <option value="Design">Design</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Science">Science</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Language">Language</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Difficulty Level
                </label>
                <select
                  name="difficulty"
                  value={formData.difficulty}
                  onChange={handleChange}
                  className="input-field"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="All Levels">All Levels</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Estimated Duration (hours)
              </label>
              <input
                type="number"
                name="duration"
                value={formData.duration}
                onChange={handleChange}
                min="0"
                step="0.5"
                className="input-field max-w-xs"
                placeholder="e.g., 10"
              />
            </div>
            
            {/* Improved Publish Toggle */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="flex items-center h-5">
                  <input
                    type="checkbox"
                    name="is_published"
                    id="is_published"
                    checked={formData.is_published}
                    onChange={handleChange}
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor="is_published" className="block text-sm font-medium text-gray-700">
                    Publish immediately
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    {formData.is_published ? (
                      <span className="flex items-center text-green-600">
                        <FiGlobe className="mr-1 h-3 w-3" />
                        Published courses are visible to students in the course catalog
                      </span>
                    ) : (
                      <span className="flex items-center text-yellow-600">
                        <FiLock className="mr-1 h-3 w-3" />
                        Draft courses are only visible to you. Students cannot see or enroll in draft courses.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="pt-4 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary"
              >
                <FiSave className="mr-2 h-4 w-4 inline" />
                {loading
                  ? (isEditMode ? 'Updating...' : 'Creating...')
                  : (isEditMode ? 'Update Course' : 'Create Course')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CreateCourse;
