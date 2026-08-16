import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { instructorAPI } from '../services/api';
import { Link, useLocation, Navigate } from 'react-router-dom';
import { 
  FiBook, 
  FiUsers, 
  FiTrendingUp,
  FiPlusCircle,
  FiLogOut,
  FiEye,
  FiEdit2,
  FiTrash2,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiClipboard,
  FiRefreshCw,
  FiUser,
  FiStar
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const InstructorDashboard = () => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const role = (user?.role || '').toString().trim().toLowerCase();
  const hasInstructorAccess = role === 'instructor' || role === 'teacher' || role === 'admin';
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gradingQueue, setGradingQueue] = useState([]);
  const [upcomingDeadlines, setUpcomingDeadlines] = useState([]);
  const [courseHealth, setCourseHealth] = useState([]);
  const [studentRoster, setStudentRoster] = useState([]);
  const [stats, setStats] = useState({
    totalCourses: 0,
    totalStudents: 0,
    totalAssignments: 0,
    pendingGrading: 0,
    publishedCourses: 0,
    draftCourses: 0
  });
  const displayName =
    user?.full_name ||
    user?.name ||
    user?.email?.split('@')?.[0] ||
    'Instructor';

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (loading || !location.hash) {
      return;
    }

    const targetId = location.hash.replace('#', '');
    const section = document.getElementById(targetId);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, location.hash, courses.length, gradingQueue.length, upcomingDeadlines.length, courseHealth.length, studentRoster.length]);

  const fetchCourses = async () => {
    if (!loading) {
      setRefreshing(true);
    }

    setLoading(true);
    try {
      const response = await instructorAPI.getCourses();
      const courseList = response.data?.courses || [];
      setCourses(courseList);

      try {
        await fetchOperationalInsights(courseList);
      } catch (insightsError) {
        console.error('Failed to load dashboard insights:', insightsError);
        setStats({
          totalCourses: courseList.length,
          totalStudents: 0,
          totalAssignments: 0,
          pendingGrading: 0,
          publishedCourses: courseList.filter((course) => course.is_published).length,
          draftCourses: courseList.filter((course) => !course.is_published).length
        });
        setStudentRoster([]);
        setGradingQueue([]);
        setUpcomingDeadlines([]);
        setCourseHealth([]);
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
        toast.error(apiError || 'Instructor access required. Please log in with an instructor account.');
      } else if (status === 503) {
        toast.error(apiError || 'Database is temporarily unavailable. Please try again shortly.');
      } else {
        toast.error(apiError || 'Failed to load courses. Please try again.');
      }
      setCourses([]);
      setStats({
        totalCourses: 0,
        totalStudents: 0,
        totalAssignments: 0,
        pendingGrading: 0,
        publishedCourses: 0,
        draftCourses: 0
      });
      setStudentRoster([]);
      setGradingQueue([]);
      setUpcomingDeadlines([]);
      setCourseHealth([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchOperationalInsights = async (courseList) => {
    const publishedCourses = courseList.filter((course) => course.is_published).length;
    const draftCourses = courseList.length - publishedCourses;

    if (courseList.length === 0) {
      setStats({
        totalCourses: 0,
        totalStudents: 0,
        totalAssignments: 0,
        pendingGrading: 0,
        publishedCourses,
        draftCourses
      });
      setStudentRoster([]);
      return;
    }

    const [assignmentResults, studentResults] = await Promise.all([
      Promise.allSettled(
        courseList.map((course) => instructorAPI.getCourseAssignments(course._id))
      ),
      Promise.allSettled(
        courseList.map((course) => instructorAPI.getEnrolledStudents(course._id))
      )
    ]);

    const studentsMap = new Map();
    studentResults.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        return;
      }

      const course = courseList[index];
      const students = result.value?.data?.students || [];

      students.forEach((student) => {
        const studentId = student.id || student._id || student.email;
        if (!studentId) {
          return;
        }

        const existing = studentsMap.get(studentId);
        if (existing) {
          const courseTitles = existing.course_titles.includes(course.title)
            ? existing.course_titles
            : [...existing.course_titles, course.title];
          const lastActivity = new Date(student.last_activity || 0).getTime() > new Date(existing.last_activity || 0).getTime()
            ? student.last_activity
            : existing.last_activity;

          studentsMap.set(studentId, {
            ...existing,
            course_titles: courseTitles,
            course_count: courseTitles.length,
            last_activity: lastActivity
          });
          return;
        }

        studentsMap.set(studentId, {
          id: studentId,
          full_name: student.full_name || 'Student',
          email: student.email || '',
          course_titles: [course.title],
          course_count: 1,
          enrolled_at: student.enrolled_at,
          last_activity: student.last_activity
        });
      });
    });

    const roster = Array.from(studentsMap.values()).sort((a, b) =>
      (a.full_name || '').localeCompare(b.full_name || '')
    );
    const totalStudents = roster.length;
    setStudentRoster(roster);

    const assignments = [];
    assignmentResults.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        return;
      }

      const course = courseList[index];
      const items = result.value?.data?.assignments || [];
      items.forEach((assignment) => {
        assignments.push({
          ...assignment,
          course_id: course?._id,
          course_title: course?.title || 'Course'
        });
      });
    });

    const submissionsResults = await Promise.allSettled(
      assignments.map((assignment) => instructorAPI.getSubmissions(assignment._id))
    );

    const pendingQueue = [];
    submissionsResults.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        return;
      }

      const assignment = assignments[index];
      const submissions = result.value?.data?.submissions || [];
      submissions.forEach((submission) => {
        const isUngraded = submission.status !== 'graded' || submission.grade === null || submission.grade === undefined;
        if (isUngraded) {
          pendingQueue.push({
            ...submission,
            assignment_id: assignment._id,
            assignment_title: assignment.title,
            course_id: assignment.course_id,
            course_title: assignment.course_title
          });
        }
      });
    });

    const now = Date.now();
    const twoWeeksFromNow = now + (14 * 24 * 60 * 60 * 1000);
    const assignmentDeadlines = assignments
      .filter((assignment) => assignment.due_date)
      .filter((assignment) => {
        const due = new Date(assignment.due_date).getTime();
        return due >= now && due <= twoWeeksFromNow;
      })
      .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
      .slice(0, 6);

    const health = courseList.map((course) => ({
      course_id: course._id,
      course_title: course.title,
      draft: !course.is_published,
      noContent: !course.content_count || course.content_count === 0,
      noStudents: !course.enrollment_count || course.enrollment_count === 0
    }));

    setStats({
      totalCourses: courseList.length,
      totalStudents,
      totalAssignments: assignments.length,
      pendingGrading: pendingQueue.length,
      publishedCourses,
      draftCourses
    });
    setGradingQueue(
      pendingQueue
        .sort((a, b) => {
          const left = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
          const right = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
          return left - right;
        })
        .slice(0, 8)
    );
    setUpcomingDeadlines(assignmentDeadlines);
    setCourseHealth(health);
  };

  const handleDeleteCourse = async (courseId, courseTitle) => {
    if (!window.confirm(`Are you sure you want to delete "${courseTitle}"? This action cannot be undone.`)) {
      return;
    }
    
    try {
      await instructorAPI.deleteCourse(courseId);
      toast.success('Course deleted successfully');
      fetchCourses(); // Refresh the list
    } catch (error) {
      console.error('Failed to delete course:', error);
      toast.error(error.response?.data?.error || 'Failed to delete course');
    }
  };

  const handleTogglePublish = async (courseId, currentStatus) => {
    try {
      await instructorAPI.togglePublishCourse(courseId, !currentStatus);
      toast.success(`Course ${!currentStatus ? 'published' : 'unpublished'} successfully`);
      fetchCourses();
    } catch (error) {
      console.error('Failed to toggle publish status:', error);
      toast.error('Failed to update course status');
    }
  };

  if (!hasInstructorAccess) {
    return <Navigate to="/student/dashboard" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 w-64 bg-white shadow-lg">
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-center h-16 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-primary-600">Thinkshell</h1>
          </div>
          
          <nav className="flex-1 px-4 py-6 space-y-2">
            <Link
              to="/instructor/dashboard"
              className="flex items-center px-4 py-3 text-gray-700 bg-primary-50 rounded-lg"
            >
              <FiTrendingUp className="mr-3 h-5 w-5 text-primary-600" />
              <span className="font-medium">Dashboard</span>
            </Link>
            
            <Link
              to="/courses"
              className="flex items-center px-4 py-3 text-gray-600 hover:bg-gray-50 rounded-lg transition"
            >
              <FiBook className="mr-3 h-5 w-5" />
              <span>My Courses</span>
            </Link>

            <Link
              to="/instructor/profile"
              className="flex items-center px-4 py-3 text-gray-600 hover:bg-gray-50 rounded-lg transition"
            >
              <FiUser className="mr-3 h-5 w-5" />
              <span>Profile</span>
            </Link>
            
            <button
              onClick={logout}
              className="w-full flex items-center px-4 py-3 text-gray-600 hover:bg-red-50 hover:text-red-600 rounded-lg transition"
            >
              <FiLogOut className="mr-3 h-5 w-5" />
              <span>Logout</span>
            </button>
          </nav>
          
          <div className="border-t border-gray-200 p-4">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                <span className="text-primary-600 font-semibold">
                  {displayName.charAt(0)}
                </span>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900">{displayName}</p>
                <p className="text-xs text-gray-500">Instructor</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="ml-64 p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome back, {displayName}!
            </h1>
            <p className="text-gray-600 mt-1">
              Here's what's happening with your courses today.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={fetchCourses}
              className="inline-flex items-center px-4 py-3 border border-gray-200 bg-white text-gray-700 rounded-lg hover:bg-gray-100 transition"
            >
              <FiRefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/courses/create"
              className="flex items-center px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
            >
              <FiPlusCircle className="mr-2 h-5 w-5" />
              Create New Course
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Link
            to="/courses"
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition block"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Courses</p>
                <h3 className="text-3xl font-bold text-gray-900">{stats.totalCourses}</h3>
              </div>
              <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                <FiBook className="h-6 w-6 text-primary-600" />
              </div>
            </div>
          </Link>
          
          <Link
            to="/instructor/dashboard#students-list"
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition block"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Students</p>
                <h3 className="text-3xl font-bold text-gray-900">{stats.totalStudents}</h3>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <FiUsers className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </Link>
          
          <Link
            to="/assignments"
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition block"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Assignments</p>
                <h3 className="text-3xl font-bold text-gray-900">
                  {stats.totalAssignments}
                </h3>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <FiClipboard className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </Link>
          
          <Link
            to="/instructor/dashboard#grading-queue"
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition block"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Pending Grading</p>
                <h3 className="text-3xl font-bold text-gray-900">
                  {stats.pendingGrading}
                </h3>
              </div>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                stats.pendingGrading > 0 ? 'bg-amber-100' : 'bg-green-100'
              }`}>
                {stats.pendingGrading > 0 ? (
                  <FiClock className="h-6 w-6 text-amber-700" />
                ) : (
                  <FiCheckCircle className="h-6 w-6 text-green-600" />
                )}
              </div>
            </div>
          </Link>
        </div>

        <div id="students-list" className="bg-white rounded-xl shadow-sm mb-8">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="text-xl font-semibold text-gray-900">Students List</h2>
            <span className="text-sm text-gray-500">
              {studentRoster.length} {studentRoster.length === 1 ? 'student' : 'students'}
            </span>
          </div>

          <div className="p-6">
            {studentRoster.length === 0 ? (
              <p className="text-sm text-gray-600">
                No students enrolled yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Email</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Courses</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Last Activity</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {studentRoster.map((student) => (
                      <tr key={student.id}>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{student.full_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{student.email || '-'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          <p>{student.course_count}</p>
                          <p className="text-xs text-gray-500 line-clamp-1">
                            {student.course_titles.join(', ')}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {student.last_activity
                            ? new Date(student.last_activity).toLocaleDateString()
                            : 'No activity'}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Link
                            to={`/instructor/student/${student.id}/progress`}
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md bg-primary-50 text-primary-700 hover:bg-primary-100"
                          >
                            View Progress
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div id="grading-queue" className="bg-white rounded-xl shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Grading Queue</h2>
            </div>
            <div className="p-6">
              {gradingQueue.length === 0 ? (
                <p className="text-sm text-gray-600">No ungraded submissions right now.</p>
              ) : (
                <div className="space-y-4">
                  {gradingQueue.map((item) => (
                    <div key={item.id} className="rounded-lg border border-gray-200 p-4">
                      <p className="text-sm font-semibold text-gray-900 line-clamp-1">{item.assignment_title}</p>
                      <p className="text-xs text-gray-600 line-clamp-1">{item.course_title}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Student: {item.student_name || 'Unknown'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Upcoming Deadlines</h2>
            </div>
            <div className="p-6">
              {upcomingDeadlines.length === 0 ? (
                <p className="text-sm text-gray-600">No assignment deadlines in next 14 days.</p>
              ) : (
                <div className="space-y-4">
                  {upcomingDeadlines.map((item) => (
                    <div key={item._id} className="rounded-lg border border-gray-200 p-4">
                      <p className="text-sm font-semibold text-gray-900 line-clamp-1">{item.title}</p>
                      <p className="text-xs text-gray-600 line-clamp-1">{item.course_title}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Due {new Date(item.due_date).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Course Health</h2>
              <span className="text-xs text-gray-500">
                {stats.publishedCourses} published / {stats.draftCourses} drafts
              </span>
            </div>
            <div className="p-6">
              {courseHealth.filter((item) => item.draft || item.noContent || item.noStudents).length === 0 ? (
                <p className="text-sm text-gray-600">All courses look healthy.</p>
              ) : (
                <div className="space-y-4">
                  {courseHealth
                    .filter((item) => item.draft || item.noContent || item.noStudents)
                    .slice(0, 6)
                    .map((item) => (
                      <div key={item.course_id} className="rounded-lg border border-gray-200 p-4">
                        <p className="text-sm font-semibold text-gray-900 line-clamp-1">{item.course_title}</p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {item.draft && (
                            <span className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded-full">Draft</span>
                          )}
                          {item.noContent && (
                            <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded-full">No Content</span>
                          )}
                          {item.noStudents && (
                            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">No Students</span>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Courses Grid */}
        <div className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="text-xl font-semibold text-gray-900">Your Courses</h2>
            <span className="text-sm text-gray-500">
              {courses.length} {courses.length === 1 ? 'course' : 'courses'} total
            </span>
          </div>
          
          <div className="p-6">
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              </div>
            ) : courses.length === 0 ? (
              <div className="text-center py-12">
                <div className="bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                  <FiBook className="h-10 w-10 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No courses yet</h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Get started by creating your first course. You can add content, assignments, and quizzes once your course is created.
                </p>
                <Link
                  to="/courses/create"
                  className="inline-flex items-center px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition shadow-sm"
                >
                  <FiPlusCircle className="mr-2 h-5 w-5" />
                  Create Your First Course
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map((course) => (
                  <div
                    key={course._id}
                    className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-all duration-300"
                  >
                    {/* Course Header */}
                    <div className="h-2 bg-gradient-to-r from-primary-500 to-primary-600"></div>
                    
                    <div className="p-6">
                      {/* Status Badge */}
                      <div className="flex justify-between items-start mb-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          course.is_published 
                            ? 'bg-green-100 text-green-700 border border-green-200'
                            : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                        }`}>
                          {course.is_published ? 'Published' : 'Draft'}
                        </span>
                        <span className="text-xs text-gray-500">
                          ID: {course._id.slice(-6)}
                        </span>
                      </div>
                      
                      {/* Course Info */}
                      <h3 className="font-semibold text-lg text-gray-900 mb-2 line-clamp-1">
                        {course.title}
                      </h3>
                      <p className="text-sm text-gray-600 mb-4 line-clamp-2 h-12">
                        {course.description || 'No description provided.'}
                      </p>
                      
                      {/* Course Stats */}
                      <div className="grid grid-cols-3 gap-2 mb-4 py-3 border-t border-b border-gray-100">
                        <div className="text-center">
                          <p className="text-xs text-gray-500">Students</p>
                          <p className="font-semibold text-gray-900">{course.enrollment_count || 0}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-500">Content</p>
                          <p className="font-semibold text-gray-900">{course.content_count || 0}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-500">Category</p>
                          <p className="font-semibold text-gray-900 text-sm">{course.category || 'General'}</p>
                        </div>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center justify-between">
                        <div className="flex space-x-2">
                          <Link
                            to={`/courses/${course._id}`}
                            className="p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition"
                            title="View Course"
                          >
                            <FiEye className="h-5 w-5" />
                          </Link>
                          <Link
                            to={`/courses/${course._id}/edit`}
                            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Course"
                          >
                            <FiEdit2 className="h-5 w-5" />
                          </Link>
                          <Link
                            to={`/courses/${course._id}?tab=feedback`}
                            className="p-2 text-gray-600 hover:text-yellow-600 hover:bg-yellow-50 rounded-lg transition"
                            title="View Feedback"
                          >
                            <FiStar className="h-5 w-5" />
                          </Link>
                          <button
                            onClick={() => handleTogglePublish(course._id, course.is_published)}
                            className={`p-2 rounded-lg transition ${
                              course.is_published
                                ? 'text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50'
                                : 'text-green-600 hover:text-green-700 hover:bg-green-50'
                            }`}
                            title={course.is_published ? 'Unpublish' : 'Publish'}
                          >
                            {course.is_published ? (
                              <FiAlertCircle className="h-5 w-5" />
                            ) : (
                              <FiCheckCircle className="h-5 w-5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteCourse(course._id, course.title)}
                            className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete Course"
                          >
                            <FiTrash2 className="h-5 w-5" />
                          </button>
                        </div>
                        
                        <Link
                          to={`/courses/${course._id}`}
                          className="text-sm font-medium text-primary-600 hover:text-primary-700"
                        >
                          Manage →
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstructorDashboard;
