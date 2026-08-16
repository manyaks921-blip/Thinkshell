import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { studentAPI, instructorAPI } from '../services/api';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiFileText,
  FiClock,
  FiUpload,
  FiBook,
  FiRefreshCw,
  FiSearch,
  FiAlertCircle,
  FiExternalLink,
  FiCheckCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const statusConfig = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-700',
  },
  submitted: {
    label: 'Submitted',
    className: 'bg-blue-100 text-blue-700',
  },
  graded: {
    label: 'Graded',
    className: 'bg-green-100 text-green-700',
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-red-100 text-red-700',
  },
  active: {
    label: 'Active',
    className: 'bg-emerald-100 text-emerald-700',
  },
};

const toTime = (value) => {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const Assignments = () => {
  const { isStudent, isInstructor } = useAuth();
  const [searchParams] = useSearchParams();

  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('due_asc');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [isStudent, isInstructor]);

  useEffect(() => {
    const statusParam = (searchParams.get('status') || 'all').toLowerCase();
    const dueParam = (searchParams.get('due') || 'all').toLowerCase();

    const validStatuses = isStudent
      ? ['all', 'pending', 'submitted', 'graded', 'overdue']
      : isInstructor
        ? ['all', 'active', 'overdue']
        : ['all'];

    setStatusFilter(validStatuses.includes(statusParam) ? statusParam : 'all');
    setDueFilter(['all', 'today', 'week', 'overdue'].includes(dueParam) ? dueParam : 'all');
  }, [searchParams, isStudent, isInstructor]);

  const fetchData = async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      if (isStudent) {
        const coursesRes = await studentAPI.getMyCourses();
        const courseList = coursesRes.data?.courses || [];
        setCourses(courseList);

        const assignmentResults = await Promise.allSettled(
          courseList.map((course) => studentAPI.getAssignments(course._id))
        );

        const allAssignments = [];
        assignmentResults.forEach((result, index) => {
          if (result.status !== 'fulfilled') return;
          const course = courseList[index];
          const courseAssignments = result.value?.data?.assignments || [];
          courseAssignments.forEach((assignment) => {
            allAssignments.push({
              ...assignment,
              _id: assignment._id || assignment.id,
              course_title: course?.title || 'Course',
              course_id: course?._id,
            });
          });
        });

        setAssignments(allAssignments);
      } else if (isInstructor) {
        const coursesRes = await instructorAPI.getCourses();
        const courseList = coursesRes.data?.courses || [];
        setCourses(courseList);

        const assignmentResults = await Promise.allSettled(
          courseList.map((course) => instructorAPI.getCourseAssignments(course._id))
        );

        const allAssignments = [];
        assignmentResults.forEach((result, index) => {
          if (result.status !== 'fulfilled') return;
          const course = courseList[index];
          const courseAssignments = result.value?.data?.assignments || [];
          courseAssignments.forEach((assignment) => {
            allAssignments.push({
              ...assignment,
              _id: assignment._id || assignment.id,
              course_title: course?.title || 'Course',
              course_id: course?._id,
            });
          });
        });

        setAssignments(allAssignments);
      } else {
        setCourses([]);
        setAssignments([]);
      }
    } catch (error) {
      console.error('Failed to fetch assignments:', error);
      toast.error('Failed to load assignments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getAssignmentStatus = (assignment) => {
    const dueTime = toTime(assignment.due_date);
    const isPastDue = dueTime > 0 && dueTime < Date.now();

    if (isStudent) {
      if (assignment.submission?.status === 'graded') return 'graded';
      if (assignment.submission) return 'submitted';
      if (isPastDue) return 'overdue';
      return 'pending';
    }

    if (isPastDue) return 'overdue';
    return 'active';
  };

  const getDueLabel = (dueDate) => {
    if (!dueDate) return 'No due date';
    const diff = toTime(dueDate) - Date.now();
    const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
    if (days < 0) return `Overdue by ${Math.abs(days)} day${Math.abs(days) > 1 ? 's' : ''}`;
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `Due in ${days} days`;
  };

  const filteredAssignments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const now = Date.now();
    const weekFromNow = now + (7 * 24 * 60 * 60 * 1000);

    const filtered = assignments.filter((assignment) => {
      const matchesCourse =
        selectedCourse === 'all' || assignment.course_id === selectedCourse;
      const matchesQuery =
        !query ||
        assignment.title?.toLowerCase().includes(query) ||
        assignment.description?.toLowerCase().includes(query) ||
        assignment.course_title?.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === 'all' || getAssignmentStatus(assignment) === statusFilter;
      const dueTime = toTime(assignment.due_date);
      const matchesDue =
        dueFilter === 'all' ||
        (dueFilter === 'today' && dueTime >= now && dueTime <= now + (24 * 60 * 60 * 1000)) ||
        (dueFilter === 'week' && dueTime >= now && dueTime <= weekFromNow) ||
        (dueFilter === 'overdue' && dueTime > 0 && dueTime < now);

      return matchesCourse && matchesQuery && matchesStatus && matchesDue;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'due_asc') {
        return toTime(a.due_date) - toTime(b.due_date);
      }
      if (sortBy === 'due_desc') {
        return toTime(b.due_date) - toTime(a.due_date);
      }
      if (sortBy === 'title_asc') {
        return (a.title || '').localeCompare(b.title || '');
      }
      if (sortBy === 'title_desc') {
        return (b.title || '').localeCompare(a.title || '');
      }
      return 0;
    });
  }, [assignments, searchTerm, selectedCourse, statusFilter, dueFilter, sortBy]);

  const summary = useMemo(() => {
    const total = assignments.length;
    const overdue = assignments.filter(
      (item) => getAssignmentStatus(item) === 'overdue'
    ).length;
    const graded = assignments.filter(
      (item) => getAssignmentStatus(item) === 'graded'
    ).length;
    const submitted = assignments.filter(
      (item) => getAssignmentStatus(item) === 'submitted'
    ).length;
    const pending = assignments.filter(
      (item) => getAssignmentStatus(item) === 'pending'
    ).length;
    const active = assignments.filter(
      (item) => getAssignmentStatus(item) === 'active'
    ).length;
    const submissions = assignments.reduce(
      (count, item) => count + (item.submission_count || 0),
      0
    );

    return { total, overdue, graded, submitted, pending, active, submissions };
  }, [assignments]);

  const openSubmitModal = (assignment) => {
    setSelectedAssignment(assignment);
    setSubmissionUrl(assignment.submission?.submission_url || '');
    setShowSubmitModal(true);
  };

  const closeSubmitModal = () => {
    setShowSubmitModal(false);
    setSubmissionUrl('');
    setSelectedAssignment(null);
  };

  const handleSubmitAssignment = async (e) => {
    e.preventDefault();
    if (!submissionUrl || !selectedAssignment?._id) {
      toast.error('Please enter a valid submission URL.');
      return;
    }

    setSubmitting(true);
    try {
      await studentAPI.submitAssignment(selectedAssignment._id, {
        submission_url: submissionUrl,
      });
      toast.success('Assignment submitted successfully.');
      closeSubmitModal();
      fetchData(true);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to submit assignment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Assignments</h1>
            <p className="text-gray-600 mt-2">
              {isStudent
                ? 'Track deadlines, submit work, and review feedback.'
                : 'Track deadlines and monitor assignment operations across courses.'}
            </p>
          </div>
          <button
            onClick={() => fetchData(true)}
            className="inline-flex items-center px-4 py-2 bg-white border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-100 transition"
          >
            <FiRefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-600 mb-1">Total</p>
            <p className="text-2xl font-bold text-gray-900">{summary.total}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-600 mb-1">
              {isStudent ? 'Pending' : 'Active'}
            </p>
            <p className="text-2xl font-bold text-gray-900">
              {isStudent ? summary.pending : summary.active}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-600 mb-1">
              {isStudent ? 'Submitted' : 'Submissions'}
            </p>
            <p className="text-2xl font-bold text-gray-900">
              {isStudent ? summary.submitted : summary.submissions}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-600 mb-1">
              {isStudent ? 'Graded' : 'Courses'}
            </p>
            <p className="text-2xl font-bold text-gray-900">
              {isStudent ? summary.graded : courses.length}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-600 mb-1">Overdue</p>
            <p className="text-2xl font-bold text-red-600">{summary.overdue}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="input-field"
            >
              <option value="all">All Courses</option>
              {courses.map((course) => (
                <option key={course._id} value={course._id}>
                  {course.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="all">All Statuses</option>
              {isStudent ? (
                <>
                  <option value="pending">Pending</option>
                  <option value="submitted">Submitted</option>
                  <option value="graded">Graded</option>
                  <option value="overdue">Overdue</option>
                </>
              ) : (
                <>
                  <option value="active">Active</option>
                  <option value="overdue">Overdue</option>
                </>
              )}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-field"
            >
              <option value="due_asc">Due Date: Soonest</option>
              <option value="due_desc">Due Date: Latest</option>
              <option value="title_asc">Title: A-Z</option>
              <option value="title_desc">Title: Z-A</option>
            </select>

            <select
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value)}
              className="input-field"
            >
              <option value="all">All Due Dates</option>
              <option value="today">Due in 24 Hours</option>
              <option value="week">Due This Week</option>
              <option value="overdue">Overdue</option>
            </select>

            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search assignments..."
                className="input-field pl-10"
              />
            </div>
          </div>
        </div>

        {filteredAssignments.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No assignments found</h3>
            <p className="text-gray-600">
              Try changing filters or wait for new assignments to be posted.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAssignments.map((assignment) => {
              const status = getAssignmentStatus(assignment);
              const statusMeta = statusConfig[status] || statusConfig.pending;
              const isOverdue = status === 'overdue';
              const grade = assignment.submission?.grade;

              return (
                <div
                  key={assignment._id}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 p-6"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {assignment.title}
                        </h3>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        {assignment.submission?.status === 'graded' && grade !== undefined && grade !== null && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                            Score: {grade}/{assignment.total_points || 100}
                          </span>
                        )}
                      </div>

                      <p className="text-gray-600 mb-4">
                        {assignment.description || 'No description provided.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-5 text-sm">
                        <span className="inline-flex items-center text-gray-600">
                          <FiBook className="mr-1.5 h-4 w-4" />
                          {assignment.course_title}
                        </span>
                        <span
                          className={`inline-flex items-center ${
                            isOverdue ? 'text-red-600' : 'text-gray-600'
                          }`}
                        >
                          <FiClock className="mr-1.5 h-4 w-4" />
                          {assignment.due_date
                            ? `${new Date(assignment.due_date).toLocaleString()} (${getDueLabel(
                                assignment.due_date
                              )})`
                            : 'No due date'}
                        </span>
                        <span className="inline-flex items-center text-gray-600">
                          <FiFileText className="mr-1.5 h-4 w-4" />
                          {assignment.total_points || 100} points
                        </span>
                        {isInstructor && (
                          <span className="inline-flex items-center text-gray-600">
                            <FiCheckCircle className="mr-1.5 h-4 w-4" />
                            {assignment.submission_count || 0} submissions
                          </span>
                        )}
                      </div>

                      {assignment.submission?.submitted_at && (
                        <p className="text-xs text-gray-500 mt-3">
                          Submitted: {new Date(assignment.submission.submitted_at).toLocaleString()}
                        </p>
                      )}

                      {assignment.submission?.feedback && (
                        <div className="mt-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                            Feedback
                          </p>
                          <p className="text-sm text-gray-700">{assignment.submission.feedback}</p>
                        </div>
                      )}
                    </div>

                    <div className="w-full lg:w-auto flex lg:flex-col gap-2">
                      <Link
                        to={`/courses/${assignment.course_id}`}
                        className="inline-flex items-center justify-center px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-100 transition"
                      >
                        <FiExternalLink className="mr-2 h-4 w-4" />
                        Open Course
                      </Link>

                      {isStudent && (
                        <button
                          onClick={() => openSubmitModal(assignment)}
                          className="inline-flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                        >
                          <FiUpload className="mr-2 h-4 w-4" />
                          {assignment.submission ? 'Resubmit' : 'Submit'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isStudent && isOverdue && !assignment.submission && (
                    <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700 flex items-center">
                      <FiAlertCircle className="mr-2 h-4 w-4" />
                      This assignment is overdue. Submit as soon as possible.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showSubmitModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-md shadow-lg rounded-lg bg-white">
            <div className="mt-2">
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                {selectedAssignment?.submission ? 'Resubmit Assignment' : 'Submit Assignment'}
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                {selectedAssignment?.title}
              </p>

              <form onSubmit={handleSubmitAssignment}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Submission URL
                  </label>
                  <input
                    type="url"
                    className="input-field"
                    placeholder="https://..."
                    value={submissionUrl}
                    onChange={(e) => setSubmissionUrl(e.target.value)}
                    required
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Share a link to your Google Doc, GitHub repo, or hosted file.
                  </p>
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={closeSubmitModal}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary"
                  >
                    {submitting ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Assignments;
