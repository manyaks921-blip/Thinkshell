import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { studentAPI, quizAPI } from '../services/api';
import { Link, useSearchParams, Navigate, useNavigate } from 'react-router-dom';
import { 
  FiBook, 
  FiTrendingUp, 
  FiCheckCircle,
  FiClock,
  FiLogOut,
  FiAlertCircle,
  FiRefreshCw,
  FiArrowRight,
  FiUser,
  FiStar,
  FiMessageSquare,
  FiUserMinus
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const StudentDashboard = () => {
  const { user, logout, isStudent, isInstructor, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [progress, setProgress] = useState([]);
  const [upcomingAssignments, setUpcomingAssignments] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [performanceTracker, setPerformanceTracker] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedbackCourse, setFeedbackCourse] = useState(null);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [unenrollingCourseId, setUnenrollingCourseId] = useState('');
  const displayName =
    user?.full_name ||
    user?.name ||
    user?.email?.split('@')?.[0] ||
    'Student';

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    if (!loading) {
      setRefreshing(true);
    }

    try {
      const [coursesResult, progressResult] = await Promise.allSettled([
        studentAPI.getMyCourses(),
        studentAPI.getProgress()
      ]);

      if (coursesResult.status !== 'fulfilled') {
        throw coursesResult.reason;
      }

      const courseList = coursesResult.value?.data?.courses || [];
      const progressList = progressResult.status === 'fulfilled'
        ? (progressResult.value?.data?.progress || [])
        : [];

      if (progressResult.status !== 'fulfilled') {
        console.warn('Failed to load progress data:', progressResult.reason);
      }

      setCourses(courseList);
      setProgress(progressList);

      const [assignmentResults, quizResults] = await Promise.all([
        Promise.allSettled(
          courseList.map((course) => studentAPI.getAssignments(course._id))
        ),
        Promise.allSettled(
          courseList.map((course) => quizAPI.getAvailableQuizzes(course._id))
        )
      ]);

      const flattenedAssignments = [];
      assignmentResults.forEach((result, index) => {
        if (result.status !== 'fulfilled') {
          return;
        }

        const course = courseList[index];
        const assignments = result.value?.data?.assignments || [];
        assignments.forEach((assignment) => {
          flattenedAssignments.push({
            ...assignment,
            course_id: course?._id,
            course_title: course?.title || 'Course'
          });
        });
      });

      const now = Date.now();
      const upcoming = flattenedAssignments
        .filter((item) => item.due_date && !item.submission)
        .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
        .slice(0, 6);
      setUpcomingAssignments(upcoming);

      const activity = progressList
        .map((item) => {
          const activityDate = item.last_activity || item.enrolled_at;
          return {
            course_id: item.course_id,
            course_title: item.course_title,
            progress_percentage: item.progress_percentage || 0,
            activity_date: activityDate
          };
        })
        .filter((item) => item.activity_date)
        .sort((a, b) => new Date(b.activity_date).getTime() - new Date(a.activity_date).getTime())
        .slice(0, 6);
      setRecentActivity(activity);

      const progressByCourse = new Map(
        progressList.map((item) => [String(item.course_id), item])
      );

      const trackerRows = courseList.map((course, index) => {
        const courseId = String(course?._id || '');
        const progressItem = progressByCourse.get(courseId);
        const progressPercentage = Number(progressItem?.progress_percentage || 0);

        const assignments = assignmentResults[index]?.status === 'fulfilled'
          ? (assignmentResults[index].value?.data?.assignments || [])
          : [];
        const submittedAssignments = assignments.filter((item) => item.submission).length;
        const gradedAssignments = assignments.filter(
          (item) => item?.submission?.grade !== null && item?.submission?.grade !== undefined
        );
        const averageAssignmentGrade = gradedAssignments.length > 0
          ? (
              gradedAssignments.reduce(
                (sum, item) => sum + Number(item?.submission?.grade || 0),
                0
              ) / gradedAssignments.length
            )
          : null;

        const quizzes = quizResults[index]?.status === 'fulfilled'
          ? (quizResults[index].value?.data?.quizzes || [])
          : [];
        const attemptedQuizzes = quizzes.filter(
          (quiz) => Number(quiz?.attempts_count || 0) > 0
        ).length;
        const quizScores = quizzes
          .map((quiz) => Number(quiz?.last_score))
          .filter((score) => Number.isFinite(score));
        const averageQuizScore = quizScores.length > 0
          ? (quizScores.reduce((sum, score) => sum + score, 0) / quizScores.length)
          : null;

        const isAtRisk = progressPercentage < 30
          || (averageAssignmentGrade !== null && averageAssignmentGrade < 50)
          || (averageQuizScore !== null && averageQuizScore < 50);
        const status = progressPercentage >= 100
          ? 'Completed'
          : isAtRisk
            ? 'At Risk'
            : 'On Track';

        return {
          course_id: courseId,
          course_title: course?.title || 'Course',
          progress_percentage: progressPercentage,
          submitted_assignments: submittedAssignments,
          total_assignments: assignments.length,
          graded_assignments: gradedAssignments.length,
          average_assignment_grade: averageAssignmentGrade,
          attempted_quizzes: attemptedQuizzes,
          total_quizzes: quizzes.length,
          average_quiz_score: averageQuizScore,
          last_activity: progressItem?.last_activity || progressItem?.enrolled_at || course?.enrolled_at,
          status
        };
      });
      setPerformanceTracker(trackerRows);

      const overdueCount = upcoming.filter(
        (item) => new Date(item.due_date).getTime() < now
      ).length;

      if (overdueCount > 0 && !loading) {
        toast.error(`You have ${overdueCount} overdue assignment${overdueCount > 1 ? 's' : ''}.`);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      toast.error('Failed to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const overallProgress = progress.length > 0
    ? Math.round(progress.reduce((acc, p) => acc + p.progress_percentage, 0) / progress.length)
    : 0;

  const completedCourses = progress.filter((p) => p.progress_percentage >= 100).length;
  const activeCourses = progress.filter((p) => p.progress_percentage > 0 && p.progress_percentage < 100).length;
  const now = Date.now();
  const weekFromNow = now + (7 * 24 * 60 * 60 * 1000);
  const overdueAssignments = upcomingAssignments.filter(
    (item) => new Date(item.due_date).getTime() < now
  ).length;
  const dueThisWeek = upcomingAssignments.filter((item) => {
    const dueTime = new Date(item.due_date).getTime();
    return dueTime >= now && dueTime <= weekFromNow;
  }).length;

  const continueCourse = progress
    .filter((item) => item.progress_percentage < 100)
    .sort((a, b) => (b.progress_percentage || 0) - (a.progress_percentage || 0))[0];
  const courseView = (searchParams.get('courses') || 'enrolled').toLowerCase();

  const getCourseProgress = (courseId) =>
    progress.find((item) => item.course_id === courseId)?.progress_percentage || 0;

  const filteredMyCourses = courses.filter((course) => {
    const percent = getCourseProgress(course._id);
    if (courseView === 'active') return percent > 0 && percent < 100;
    if (courseView === 'completed') return percent >= 100;
    return true;
  });

  const courseViewLabel = {
    enrolled: 'Enrolled Courses',
    active: 'Active Courses',
    completed: 'Completed Courses',
  }[courseView] || 'Enrolled Courses';

  const getDueLabel = (dueDate) => {
    const diff = new Date(dueDate).getTime() - Date.now();
    const day = Math.ceil(diff / (24 * 60 * 60 * 1000));
    if (day < 0) return 'Overdue';
    if (day === 0) return 'Due today';
    if (day === 1) return 'Due tomorrow';
    return `Due in ${day} days`;
  };

  const getTrackerStatusClassName = (status) => {
    if (status === 'Completed') {
      return 'bg-green-100 text-green-700';
    }
    if (status === 'At Risk') {
      return 'bg-red-100 text-red-700';
    }
    return 'bg-blue-100 text-blue-700';
  };

  const handleCourseCardDoubleClick = (event, courseId) => {
    if (event.target.closest('button, a')) {
      return;
    }
    navigate(`/courses/${courseId}?tab=content`);
  };

  const resetFeedbackModal = () => {
    setFeedbackCourse(null);
    setFeedbackRating(0);
    setFeedbackText('');
  };

  const openFeedbackModal = (course) => {
    const progressPercentage = Number(getCourseProgress(course?._id) || 0);
    if (progressPercentage < 100) {
      toast.error('Complete the course to unlock rating and review.');
      return;
    }

    const existingRating = Number(course?.rating || 0);
    const safeRating = Number.isFinite(existingRating)
      ? Math.max(0, Math.min(5, Math.round(existingRating)))
      : 0;

    setFeedbackCourse(course);
    setFeedbackRating(safeRating);
    setFeedbackText(course?.feedback || '');
  };

  const handleRemoveEnrollment = async (course) => {
    const courseId = String(course?._id || '');
    const courseTitle = course?.title || 'this course';
    if (!courseId) {
      toast.error('Invalid course.');
      return;
    }

    const confirmed = window.confirm(
      `Remove your enrollment from "${courseTitle}"?`
    );
    if (!confirmed) {
      return;
    }

    setUnenrollingCourseId(courseId);
    try {
      await studentAPI.unenrollCourse(courseId);

      setCourses((prev) => prev.filter((item) => String(item?._id) !== courseId));
      setProgress((prev) => prev.filter((item) => String(item?.course_id) !== courseId));
      setUpcomingAssignments((prev) => prev.filter((item) => String(item?.course_id) !== courseId));
      setRecentActivity((prev) => prev.filter((item) => String(item?.course_id) !== courseId));
      setPerformanceTracker((prev) => prev.filter((item) => String(item?.course_id) !== courseId));

      if (String(feedbackCourse?._id || '') === courseId) {
        resetFeedbackModal();
      }

      toast.success(`Enrollment removed from "${courseTitle}".`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to remove enrollment.');
    } finally {
      setUnenrollingCourseId('');
    }
  };

  const handleSubmitCourseFeedback = async (event) => {
    event.preventDefault();

    if (!feedbackCourse?._id) {
      toast.error('Select a course to submit feedback.');
      return;
    }

    if (!feedbackRating || feedbackRating < 1 || feedbackRating > 5) {
      toast.error('Please select a star rating between 1 and 5.');
      return;
    }

    const progressPercentage = Number(getCourseProgress(feedbackCourse._id) || 0);
    if (progressPercentage < 100) {
      toast.error('Complete the course to submit your review.');
      return;
    }

    const normalizedFeedback = feedbackText.trim();

    setFeedbackSubmitting(true);
    try {
      await studentAPI.submitCourseFeedback(feedbackCourse._id, {
        rating: feedbackRating,
        feedback: normalizedFeedback
      });

      setCourses((prevCourses) =>
        prevCourses.map((course) =>
          course._id === feedbackCourse._id
            ? {
                ...course,
                rating: feedbackRating,
                feedback: normalizedFeedback,
                feedback_updated_at: new Date().toISOString()
              }
            : course
        )
      );

      toast.success('Feedback submitted successfully.');
      resetFeedbackModal();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to submit feedback.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (!isStudent) {
    if (isInstructor) {
      return <Navigate to="/instructor/dashboard" replace />;
    }
    if (isAdmin) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="fixed inset-y-0 left-0 w-64 bg-white shadow-lg">
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-center h-16 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-primary-600">Thinkshell</h1>
          </div>
          
          <nav className="flex-1 px-4 py-6 space-y-2">
            <Link
              to="/student/dashboard"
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
              <span>Browse Courses</span>
            </Link>

            <Link
              to="/student/profile"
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
                <p className="text-xs text-gray-500">Student</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="ml-64 p-8">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome back, {displayName}!
            </h1>
            <p className="text-gray-600 mt-1">
              Continue your learning journey with better focus.
            </p>
          </div>
          <button
            onClick={fetchDashboardData}
            className="inline-flex items-center px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-100 transition"
          >
            <FiRefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Link
            to="/student/dashboard?courses=enrolled#my-courses"
            className="block bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Enrolled Courses</p>
                <h3 className="text-3xl font-bold text-gray-900">{courses.length}</h3>
              </div>
              <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                <FiBook className="h-6 w-6 text-primary-600" />
              </div>
            </div>
            <div className="mt-3 inline-flex items-center text-xs font-medium text-primary-700">
              View enrolled <FiArrowRight className="ml-1 h-3 w-3" />
            </div>
          </Link>
          
          <Link
            to="/student/dashboard?courses=active#my-courses"
            className="block bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Active Courses</p>
                <h3 className="text-3xl font-bold text-gray-900">
                  {activeCourses}
                </h3>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <FiClock className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
            <div className="mt-3 inline-flex items-center text-xs font-medium text-primary-700">
              View active <FiArrowRight className="ml-1 h-3 w-3" />
            </div>
          </Link>
          
          <Link
            to="/student/dashboard?courses=completed#my-courses"
            className="block bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Completed</p>
                <h3 className="text-3xl font-bold text-gray-900">{completedCourses}</h3>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <FiCheckCircle className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="mt-3 inline-flex items-center text-xs font-medium text-primary-700">
              View completed <FiArrowRight className="ml-1 h-3 w-3" />
            </div>
          </Link>
          
          <Link
            to="/assignments?due=week&status=pending"
            className="block bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Due This Week</p>
                <h3 className="text-3xl font-bold text-gray-900">{dueThisWeek}</h3>
              </div>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                overdueAssignments > 0 ? 'bg-red-100' : 'bg-blue-100'
              }`}>
                <FiAlertCircle className={`h-6 w-6 ${
                  overdueAssignments > 0 ? 'text-red-600' : 'text-blue-600'
                }`} />
              </div>
            </div>
            {overdueAssignments > 0 && (
              <p className="text-xs text-red-600 mt-3">
                {overdueAssignments} overdue assignment{overdueAssignments > 1 ? 's' : ''}
              </p>
            )}
            <div className="mt-3 inline-flex items-center text-xs font-medium text-primary-700">
              Open assignments <FiArrowRight className="ml-1 h-3 w-3" />
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Quick Actions</h2>
              <span className="text-sm text-gray-500">Stay on track</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                to="/courses"
                className="rounded-lg border border-gray-200 p-4 hover:border-primary-300 hover:bg-primary-50/40 transition"
              >
                <p className="font-semibold text-gray-900 mb-1">Browse New Courses</p>
                <p className="text-sm text-gray-600">Explore and enroll in new learning paths.</p>
              </Link>
              {continueCourse ? (
                <Link
                  to={`/courses/${continueCourse.course_id}`}
                  className="rounded-lg border border-gray-200 p-4 hover:border-primary-300 hover:bg-primary-50/40 transition"
                >
                  <p className="font-semibold text-gray-900 mb-1">Continue Learning</p>
                  <p className="text-sm text-gray-600 line-clamp-1">{continueCourse.course_title}</p>
                  <p className="text-xs text-primary-700 mt-2">
                    {Math.round(continueCourse.progress_percentage || 0)}% complete
                  </p>
                </Link>
              ) : (
                <div className="rounded-lg border border-dashed border-gray-300 p-4">
                  <p className="font-semibold text-gray-900 mb-1">Continue Learning</p>
                  <p className="text-sm text-gray-600">Enroll in a course to start progress.</p>
                </div>
              )}
              <Link
                to="/assignments?due=week&status=pending"
                className="rounded-lg border border-gray-200 p-4 hover:border-primary-300 hover:bg-primary-50/40 transition sm:col-span-2"
              >
                <p className="font-semibold text-gray-900 mb-1">Due This Week</p>
                <p className="text-sm text-gray-600">Review and submit assignments due in the next 7 days.</p>
              </Link>
              <a
                href="#performance-tracker"
                className="rounded-lg border border-gray-200 p-4 hover:border-primary-300 hover:bg-primary-50/40 transition sm:col-span-2"
              >
                <p className="font-semibold text-gray-900 mb-1">Performance Tracker</p>
                <p className="text-sm text-gray-600">Check progress, assignment grades, quiz scores, and risk status.</p>
              </a>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Overall Progress</h2>
            <p className="text-4xl font-bold text-gray-900 mb-2">{overallProgress}%</p>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-3">
              <div
                className="bg-primary-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${overallProgress}%` }}
              ></div>
            </div>
            <p className="text-sm text-gray-600">
              Keep your streak active by completing at least one lesson daily.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">Upcoming Deadlines</h2>
              <span className="text-sm text-gray-500">{upcomingAssignments.length} items</span>
            </div>
            <div className="p-6">
              {upcomingAssignments.length === 0 ? (
                <p className="text-sm text-gray-600">No pending assignment deadlines.</p>
              ) : (
                <div className="space-y-4">
                  {upcomingAssignments.map((assignment) => {
                    const isOverdue = new Date(assignment.due_date).getTime() < Date.now();
                    return (
                      <div key={assignment._id} className="rounded-lg border border-gray-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-gray-900">{assignment.title}</p>
                            <p className="text-sm text-gray-600">{assignment.course_title}</p>
                          </div>
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                            isOverdue ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            {getDueLabel(assignment.due_date)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                          Due {new Date(assignment.due_date).toLocaleString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Recent Activity</h2>
            </div>
            <div className="p-6">
              {recentActivity.length === 0 ? (
                <p className="text-sm text-gray-600">No recent activity yet.</p>
              ) : (
                <div className="space-y-4">
                  {recentActivity.map((item) => (
                    <Link
                      key={`${item.course_id}-${item.activity_date}`}
                      to={`/courses/${item.course_id}`}
                      className="block rounded-lg border border-gray-200 p-4 hover:bg-gray-50 transition"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-gray-900 line-clamp-1">{item.course_title}</p>
                        <span className="text-sm font-semibold text-primary-700">
                          {Math.round(item.progress_percentage)}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Last activity: {new Date(item.activity_date).toLocaleString()}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div id="performance-tracker" className="bg-white rounded-xl shadow-sm mb-8">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">Performance Tracker</h2>
            <span className="text-sm text-gray-500">{performanceTracker.length} courses</span>
          </div>

          <div className="p-6">
            {performanceTracker.length === 0 ? (
              <p className="text-sm text-gray-600">Enroll in a course to view your performance tracker.</p>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 border-b border-gray-100">
                        <th className="py-3 pr-4 font-medium">Course</th>
                        <th className="py-3 pr-4 font-medium">Progress</th>
                        <th className="py-3 pr-4 font-medium">Assignments</th>
                        <th className="py-3 pr-4 font-medium">Quiz Performance</th>
                        <th className="py-3 pr-4 font-medium">Status</th>
                        <th className="py-3 font-medium">Last Activity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {performanceTracker.map((item) => (
                        <tr key={item.course_id} className="border-b border-gray-100 last:border-0">
                          <td className="py-4 pr-4">
                            <Link
                              to={`/courses/${item.course_id}`}
                              className="font-medium text-gray-900 hover:text-primary-700"
                            >
                              {item.course_title}
                            </Link>
                          </td>
                          <td className="py-4 pr-4">
                            <p className="font-medium text-gray-900">{Math.round(item.progress_percentage)}%</p>
                            <div className="w-28 h-2 rounded-full bg-gray-200 mt-2">
                              <div
                                className="h-2 rounded-full bg-primary-600"
                                style={{ width: `${Math.max(0, Math.min(100, item.progress_percentage))}%` }}
                              ></div>
                            </div>
                          </td>
                          <td className="py-4 pr-4 text-gray-700">
                            <p>{item.submitted_assignments}/{item.total_assignments} submitted</p>
                            <p className="text-xs text-gray-500 mt-1">
                              Avg grade: {item.average_assignment_grade !== null ? `${Math.round(item.average_assignment_grade)}%` : 'N/A'}
                            </p>
                          </td>
                          <td className="py-4 pr-4 text-gray-700">
                            <p>{item.attempted_quizzes}/{item.total_quizzes} attempted</p>
                            <p className="text-xs text-gray-500 mt-1">
                              Avg score: {item.average_quiz_score !== null ? `${Math.round(item.average_quiz_score)}%` : 'N/A'}
                            </p>
                          </td>
                          <td className="py-4 pr-4">
                            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getTrackerStatusClassName(item.status)}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="py-4 text-gray-600">
                            {item.last_activity
                              ? new Date(item.last_activity).toLocaleDateString()
                              : 'No activity'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden space-y-4">
                  {performanceTracker.map((item) => (
                    <div key={`mobile-${item.course_id}`} className="rounded-lg border border-gray-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          to={`/courses/${item.course_id}`}
                          className="font-semibold text-gray-900 hover:text-primary-700 line-clamp-2"
                        >
                          {item.course_title}
                        </Link>
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getTrackerStatusClassName(item.status)}`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mt-3">
                        Progress: <span className="font-medium">{Math.round(item.progress_percentage)}%</span>
                      </p>
                      <p className="text-sm text-gray-700 mt-1">
                        Assignments: {item.submitted_assignments}/{item.total_assignments} submitted
                      </p>
                      <p className="text-sm text-gray-700 mt-1">
                        Quiz attempts: {item.attempted_quizzes}/{item.total_quizzes}
                      </p>
                      <p className="text-xs text-gray-500 mt-2">
                        Last activity: {item.last_activity ? new Date(item.last_activity).toLocaleDateString() : 'No activity'}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div id="my-courses" className="bg-white rounded-xl shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">My Courses</h2>
              <p className="text-sm text-gray-600 mt-1">{courseViewLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/student/dashboard?courses=enrolled#my-courses"
                className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                  courseView === 'enrolled'
                    ? 'bg-primary-100 text-primary-700 border-primary-200'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Enrolled
              </Link>
              <Link
                to="/student/dashboard?courses=active#my-courses"
                className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                  courseView === 'active'
                    ? 'bg-primary-100 text-primary-700 border-primary-200'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Active
              </Link>
              <Link
                to="/student/dashboard?courses=completed#my-courses"
                className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                  courseView === 'completed'
                    ? 'bg-primary-100 text-primary-700 border-primary-200'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                Completed
              </Link>
            </div>
          </div>
          
          <div className="p-6">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              </div>
            ) : filteredMyCourses.length === 0 ? (
              <div className="text-center py-12">
                <FiBook className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {courseView === 'active'
                    ? 'No active courses'
                    : courseView === 'completed'
                      ? 'No completed courses yet'
                      : 'No courses yet'}
                </h3>
                <p className="text-gray-600 mb-4">
                  {courseView === 'enrolled'
                    ? 'Start your learning journey by enrolling in a course'
                    : 'Try a different filter or continue learning in your enrolled courses.'}
                </p>
                <Link
                  to={courseView === 'enrolled' ? '/courses' : '/student/dashboard?courses=enrolled#my-courses'}
                  className="inline-flex items-center px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                >
                  {courseView === 'enrolled' ? 'Browse Courses' : 'View Enrolled Courses'}
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredMyCourses.map((course) => {
                  const courseProgress = getCourseProgress(course._id);
                  const canReviewCourse = courseProgress >= 100;
                  const ratingValue = Number(course.rating || 0);
                  const safeRating = Number.isFinite(ratingValue)
                    ? Math.max(0, Math.min(5, Math.round(ratingValue)))
                    : 0;
                  return (
                    <div
                      key={course._id}
                      className="bg-gray-50 rounded-lg p-6 hover:shadow-md transition"
                      onDoubleClick={(event) => handleCourseCardDoubleClick(event, course._id)}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="font-semibold text-gray-900">{course.title}</h3>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                          courseProgress >= 100
                            ? 'bg-green-100 text-green-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          {courseProgress >= 100 ? 'Completed' : 'In Progress'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                        {course.description}
                      </p>
                      <div className="flex items-center gap-1 mb-4">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <FiStar
                            key={`${course._id}-rating-${star}`}
                            className={`h-4 w-4 ${
                              safeRating >= star ? 'text-yellow-500 fill-current' : 'text-gray-300'
                            }`}
                          />
                        ))}
                        <span className="ml-2 text-xs text-gray-600">
                          {safeRating > 0 ? `${safeRating}/5` : 'Not rated yet'}
                        </span>
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Progress</span>
                          <span className="font-medium text-gray-900">
                            {courseProgress}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${courseProgress}%` }}
                          ></div>
                        </div>
                        <div className="flex items-center text-xs text-gray-500">
                          <FiClock className="mr-1 h-3 w-3" />
                          Enrolled {new Date(course.enrolled_at).toLocaleDateString()}
                        </div>
                        <div className="pt-1 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => openFeedbackModal(course)}
                            disabled={!canReviewCourse}
                            className={`inline-flex items-center text-xs font-medium ${
                              canReviewCourse
                                ? 'text-gray-700 hover:text-primary-700'
                                : 'text-gray-400 cursor-not-allowed'
                            }`}
                          >
                            <FiMessageSquare className="mr-1 h-3.5 w-3.5" />
                            {canReviewCourse
                              ? (safeRating > 0 ? 'Update feedback' : 'Rate course')
                              : 'Complete to review'}
                          </button>
                          <Link
                            to={`/courses/${course._id}#course-feedback`}
                            className="inline-flex items-center text-xs text-primary-700 font-medium hover:text-primary-800"
                          >
                            Open course <FiArrowRight className="ml-1 h-3 w-3" />
                          </Link>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveEnrollment(course)}
                          disabled={unenrollingCourseId === String(course._id)}
                          className="inline-flex items-center text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <FiUserMinus className="mr-1 h-3.5 w-3.5" />
                          {unenrollingCourseId === String(course._id) ? 'Removing...' : 'Remove enrollment'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {feedbackCourse && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-white rounded-xl shadow-xl border border-gray-100">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Course Feedback</h3>
                <p className="text-sm text-gray-600 mt-1 line-clamp-1">
                  {feedbackCourse.title}
                </p>
              </div>
              <form onSubmit={handleSubmitCourseFeedback} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Rating
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={`feedback-star-${star}`}
                        type="button"
                        onClick={() => setFeedbackRating(star)}
                        className={`p-1 rounded transition ${
                          feedbackRating >= star
                            ? 'text-yellow-500'
                            : 'text-gray-300 hover:text-yellow-400'
                        }`}
                        aria-label={`Set rating to ${star} star${star > 1 ? 's' : ''}`}
                      >
                        <FiStar className={`h-6 w-6 ${feedbackRating >= star ? 'fill-current' : ''}`} />
                      </button>
                    ))}
                    <span className="ml-2 text-sm text-gray-600">
                      {feedbackRating > 0 ? `${feedbackRating}/5` : 'Select a rating'}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Feedback (optional)
                  </label>
                  <textarea
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    rows="4"
                    maxLength={1000}
                    value={feedbackText}
                    onChange={(event) => setFeedbackText(event.target.value)}
                    placeholder="Tell your instructor what is working well and what can improve."
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {feedbackText.length}/1000 characters
                  </p>
                </div>
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={resetFeedbackModal}
                    disabled={feedbackSubmitting}
                    className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={feedbackSubmitting}
                    className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
                  >
                    {feedbackSubmitting ? 'Saving...' : 'Save Feedback'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;
