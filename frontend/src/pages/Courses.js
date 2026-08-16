import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { courseAPI, studentAPI, instructorAPI } from '../services/api';
import { Link } from 'react-router-dom';
import { FiBook, FiUsers, FiClock, FiStar, FiFilter, FiCheckCircle, FiArrowRight } from 'react-icons/fi';
import toast from 'react-hot-toast';

const Courses = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(null);
  const [filter, setFilter] = useState('all');
  const [categories, setCategories] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([]);

  const role = (user?.role || '').toString().trim().toLowerCase();
  const isInstructorView = role === 'instructor' || role === 'teacher';
  const canEnroll = role === 'student';
  const getCourseId = (course) =>
    String(course?._id || course?.id || course?.course_id || '').trim();

  useEffect(() => {
    fetchCourses();
  }, [role]);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      let response;
      let myCourses = [];

      if (isInstructorView) {
        response = await instructorAPI.getCourses();
      } else if (canEnroll) {
        const [catalogResult, myCoursesResult] = await Promise.allSettled([
          courseAPI.getCourses(),
          studentAPI.getMyCourses(),
        ]);

        if (catalogResult.status === 'fulfilled') {
          response = catalogResult.value;
        } else {
          console.warn('Public catalog failed, using student catalog endpoint:', catalogResult.reason);
          response = await studentAPI.getAvailableCourses();
        }

        if (myCoursesResult.status === 'fulfilled') {
          myCourses = myCoursesResult.value.data?.courses || [];
          setEnrolledCourseIds(
            myCourses
              .map((course) => getCourseId(course))
              .filter(Boolean)
          );
        } else {
          console.warn('Failed to fetch enrolled courses:', myCoursesResult.reason);
          setEnrolledCourseIds([]);
        }
      } else {
        response = await courseAPI.getCourses();
        setEnrolledCourseIds([]);
      }
      
      if (response.data && response.data.courses) {
        setCourses(response.data.courses);
        
        // Extract unique categories for filter
        const uniqueCategories = [...new Set(response.data.courses.map(c => c.category || 'General'))];
        setCategories(uniqueCategories);
        
        if (response.data.courses.length === 0 && canEnroll) {
          toast.success('No courses available yet');
        }
      } else {
        setCourses([]);
        setEnrolledCourseIds([]);
      }
    } catch (error) {
      const status = error?.response?.status;
      const apiError = error?.response?.data?.error;
      console.error('Failed to fetch courses:', {
        status,
        apiError,
        error
      });

      if (status === 403) {
        toast.error(apiError || 'You do not have access to this course view.');
      } else if (status === 503) {
        toast.error(apiError || 'Database is temporarily unavailable. Please try again shortly.');
      } else {
        toast.error(apiError || 'Failed to load courses. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async (courseId) => {
    const normalizedCourseId = String(courseId || '').trim();
    if (!normalizedCourseId) {
      toast.error('Invalid course selected');
      return;
    }

    if (!canEnroll) {
      toast.error('Only students can enroll in courses');
      return;
    }
    
    setEnrolling(normalizedCourseId);
    try {
      await studentAPI.enrollCourse(normalizedCourseId);
      toast.success('Successfully enrolled in course!');
      setEnrolledCourseIds((prev) =>
        prev.includes(normalizedCourseId) ? prev : [...prev, normalizedCourseId]
      );
      setCourses((prev) =>
        prev.map((course) =>
          getCourseId(course) === normalizedCourseId
            ? { ...course, enrollment_count: (Number(course.enrollment_count) || 0) + 1 }
            : course
        )
      );
    } catch (error) {
      console.error('Enrollment error:', error);
      const status = error?.response?.status;
      const apiError = String(error?.response?.data?.error || '').toLowerCase();

      if (status === 400 && apiError.includes('already enrolled')) {
        setEnrolledCourseIds((prev) =>
          prev.includes(normalizedCourseId) ? prev : [...prev, normalizedCourseId]
        );
        toast.success('You are already enrolled in this course.');
      } else {
        toast.error(error.response?.data?.error || 'Failed to enroll');
      }
    } finally {
      setEnrolling(null);
    }
  };

  const filteredCourses = filter === 'all' 
    ? courses 
    : courses.filter(c => (c.category || 'General') === filter);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {canEnroll ? 'Course Catalog' : 'My Courses'}
          </h1>
          <p className="text-gray-600 mt-2">
            {canEnroll 
              ? 'Browse and enroll in courses to start your learning journey'
              : 'View and manage courses you created'}
          </p>
        </div>

        {/* Filters */}
        {categories.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-4 mb-6 flex items-center space-x-4">
            <FiFilter className="h-5 w-5 text-gray-500" />
            <span className="text-sm font-medium text-gray-700">Filter by Category:</span>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="input-field max-w-xs"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <span className="text-sm text-gray-500 ml-auto">
              {filteredCourses.length} {filteredCourses.length === 1 ? 'course' : 'courses'} available
            </span>
          </div>
        )}

        {/* Courses Grid */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const courseId = getCourseId(course);
              const alreadyEnrolled = enrolledCourseIds.includes(courseId);
              return (
              <div key={courseId || course.title} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-lg transition-all duration-300">
                {/* Course Header Gradient */}
                <div className="h-2 bg-gradient-to-r from-primary-500 to-primary-600"></div>
                
                <div className="p-6">
                  {/* Course Meta */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-3 py-1 bg-primary-100 text-primary-700 text-xs font-medium rounded-full">
                      {course.difficulty || 'Beginner'}
                    </span>
                    <span className="flex items-center text-sm text-gray-500">
                      <FiUsers className="mr-1 h-4 w-4" />
                      {course.enrollment_count || 0} enrolled
                    </span>
                  </div>
                  
                  {/* Course Title & Description */}
                  <h3 className="text-xl font-semibold text-gray-900 mb-2 line-clamp-1">
                    {course.title}
                  </h3>
                  <p className="text-gray-600 mb-4 line-clamp-2 h-12">
                    {course.description || 'No description provided.'}
                  </p>
                  
                  {/* Instructor & Category */}
                  <div className="flex items-center justify-between text-sm mb-4">
                    <span className="flex items-center text-gray-500">
                      <FiBook className="mr-1 h-4 w-4" />
                      {course.instructor_name || 'Instructor'}
                    </span>
                    <span className="flex items-center text-gray-500">
                      <FiStar className="mr-1 h-4 w-4" />
                      {course.category || 'General'}
                    </span>
                  </div>
                  
                  {/* Duration & Action */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <span className="flex items-center text-sm text-gray-500">
                      <FiClock className="mr-1 h-4 w-4" />
                      {course.duration ? `${course.duration} hours` : 'Self-paced'}
                    </span>
                    
                    {canEnroll ? (() => {
                      if (alreadyEnrolled) {
                        return (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-3 py-1.5 bg-green-50 text-green-700 text-xs font-semibold rounded-lg">
                              <FiCheckCircle className="mr-1.5 h-3.5 w-3.5" />
                              Enrolled
                            </span>
                            <Link
                              to={`/courses/${courseId}`}
                              className="inline-flex items-center px-4 py-2 bg-green-100 text-green-700 text-sm font-medium rounded-lg hover:bg-green-200 transition"
                            >
                              Open
                              <FiArrowRight className="ml-1.5 h-3.5 w-3.5" />
                            </Link>
                          </div>
                        );
                      }

                      return (
                        <button
                          onClick={() => handleEnroll(courseId)}
                          disabled={enrolling === courseId}
                          className="px-5 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                        >
                          {enrolling === courseId ? 'Enrolling...' : 'Enroll Now'}
                        </button>
                      );
                    })() : (
                      <Link
                        to={`/courses/${courseId}`}
                        className="px-5 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition"
                      >
                        View Details
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
            })}
            
            {filteredCourses.length === 0 && (
              <div className="col-span-full text-center py-16">
                <div className="bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                  <FiBook className="h-10 w-10 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No courses available</h3>
                <p className="text-gray-600 max-w-md mx-auto">
                  {filter !== 'all' 
                    ? `No courses found in the "${filter}" category.` 
                    : canEnroll 
                      ? "There are no published courses available at the moment. Check back later!"
                      : "You haven't created any courses yet."}
                </p>
                {canEnroll && filter === 'all' && (
                  <p className="text-sm text-gray-500 mt-4">
                    Instructors are working on creating new content. Stay tuned!
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Courses;
