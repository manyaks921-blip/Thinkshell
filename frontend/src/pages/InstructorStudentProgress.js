import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { instructorAPI } from '../services/api';
import {
  FiArrowLeft,
  FiBarChart2,
  FiBook,
  FiCheckCircle,
  FiClipboard,
  FiClock
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const formatDate = (value) => {
  if (!value) {
    return '-';
  }

  try {
    return new Date(value).toLocaleDateString();
  } catch (error) {
    return '-';
  }
};

const InstructorStudentProgress = () => {
  const { studentId } = useParams();
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [courseProgress, setCourseProgress] = useState([]);
  const [assignmentRows, setAssignmentRows] = useState([]);

  useEffect(() => {
    fetchStudentProgress();
  }, [studentId]);

  const fetchStudentProgress = async () => {
    setLoading(true);

    try {
      const coursesResponse = await instructorAPI.getCourses();
      const courses = coursesResponse.data?.courses || [];

      if (courses.length === 0) {
        setStudent(null);
        setCourseProgress([]);
        setAssignmentRows([]);
        return;
      }

      const studentResults = await Promise.allSettled(
        courses.map((course) => instructorAPI.getEnrolledStudents(course._id))
      );

      const enrolledCourses = [];
      let matchedStudent = null;

      studentResults.forEach((result, index) => {
        if (result.status !== 'fulfilled') {
          return;
        }

        const course = courses[index];
        const students = result.value?.data?.students || [];
        const found = students.find(
          (item) => String(item.id || item._id) === String(studentId)
        );

        if (!found) {
          return;
        }

        matchedStudent = matchedStudent || {
          id: found.id || found._id,
          full_name: found.full_name || 'Student',
          email: found.email || ''
        };

        enrolledCourses.push(course);
      });

      if (enrolledCourses.length === 0) {
        setStudent(null);
        setCourseProgress([]);
        setAssignmentRows([]);
        return;
      }

      setStudent(matchedStudent);

      const detailResults = await Promise.allSettled(
        enrolledCourses.map(async (course) => {
          const [progressRes, assignmentsRes] = await Promise.all([
            instructorAPI.getCourseProgress(course._id),
            instructorAPI.getCourseAssignments(course._id)
          ]);

          const progressList = progressRes.data?.progress || [];
          const progressItem = progressList.find(
            (item) => String(item.student_id) === String(studentId)
          ) || {
            progress_percentage: 0,
            average_grade: null,
            completed_items: 0,
            total_items: 0
          };

          const assignments = assignmentsRes.data?.assignments || [];
          const submissionResults = await Promise.allSettled(
            assignments.map((assignment) => {
              const assignmentId = assignment._id || assignment.id;
              return instructorAPI.getSubmissions(assignmentId);
            })
          );

          const assignmentDetails = assignments.map((assignment, index) => {
            const submissionResult = submissionResults[index];
            const submissions = submissionResult?.status === 'fulfilled'
              ? (submissionResult.value?.data?.submissions || [])
              : [];

            const studentSubmission = submissions.find(
              (submission) => String(submission.student_id) === String(studentId)
            );

            return {
              id: assignment._id || assignment.id,
              title: assignment.title || 'Assignment',
              course_title: course.title || 'Course',
              due_date: assignment.due_date,
              submitted: !!studentSubmission,
              grade: studentSubmission?.grade ?? null,
              status: studentSubmission?.status || 'pending'
            };
          });

          return {
            courseId: course._id,
            courseTitle: course.title || 'Course',
            progress: progressItem,
            assignments: assignmentDetails
          };
        })
      );

      const progressRows = [];
      const assignmentsRows = [];

      detailResults.forEach((result) => {
        if (result.status !== 'fulfilled') {
          return;
        }

        progressRows.push({
          course_id: result.value.courseId,
          course_title: result.value.courseTitle,
          progress_percentage: result.value.progress.progress_percentage || 0,
          average_grade: result.value.progress.average_grade,
          completed_items: result.value.progress.completed_items || 0,
          total_items: result.value.progress.total_items || 0
        });

        result.value.assignments.forEach((assignment) => {
          assignmentsRows.push(assignment);
        });
      });

      setCourseProgress(progressRows);
      setAssignmentRows(assignmentsRows);
    } catch (error) {
      console.error('Failed to load student progress:', error);
      toast.error('Failed to load student progress');
      setStudent(null);
      setCourseProgress([]);
      setAssignmentRows([]);
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    const totalCourses = courseProgress.length;
    const totalAssignments = assignmentRows.length;
    const submittedAssignments = assignmentRows.filter((item) => item.submitted).length;
    const pendingAssignments = totalAssignments - submittedAssignments;
    const averageProgress = totalCourses
      ? Math.round(
          courseProgress.reduce(
            (acc, item) => acc + (item.progress_percentage || 0),
            0
          ) / totalCourses
        )
      : 0;

    return {
      totalCourses,
      totalAssignments,
      submittedAssignments,
      pendingAssignments,
      averageProgress
    };
  }, [courseProgress, assignmentRows]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-6xl mx-auto">
          <Link
            to="/instructor/dashboard#students-list"
            className="inline-flex items-center text-sm text-primary-700 hover:text-primary-800 mb-6"
          >
            <FiArrowLeft className="mr-2 h-4 w-4" />
            Back to Students List
          </Link>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
            <h1 className="text-2xl font-semibold text-gray-900">Student not found</h1>
            <p className="text-gray-600 mt-2">
              This student is not enrolled in your courses.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <Link
          to="/instructor/dashboard#students-list"
          className="inline-flex items-center text-sm text-primary-700 hover:text-primary-800 mb-6"
        >
          <FiArrowLeft className="mr-2 h-4 w-4" />
          Back to Students List
        </Link>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900">{student.full_name}</h1>
          <p className="text-gray-600 mt-1">{student.email || 'No email available'}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">Enrolled Courses</p>
              <FiBook className="h-5 w-5 text-primary-600" />
            </div>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{summary.totalCourses}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">Average Progress</p>
              <FiBarChart2 className="h-5 w-5 text-blue-600" />
            </div>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{summary.averageProgress}%</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">Submitted</p>
              <FiCheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{summary.submittedAssignments}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">Pending</p>
              <FiClock className="h-5 w-5 text-amber-600" />
            </div>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{summary.pendingAssignments}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Course Progress</h2>
          </div>
          <div className="p-6 overflow-x-auto">
            {courseProgress.length === 0 ? (
              <p className="text-sm text-gray-600">No course progress available.</p>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Course</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Progress</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Completed Items</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Avg Grade</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {courseProgress.map((item) => (
                    <tr key={item.course_id}>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.course_title}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        <div className="w-40 bg-gray-200 rounded-full h-2.5">
                          <div
                            className="bg-primary-600 h-2.5 rounded-full"
                            style={{ width: `${Math.max(0, Math.min(item.progress_percentage, 100))}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-gray-600 mt-1 inline-block">{Math.round(item.progress_percentage)}%</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {item.completed_items}/{item.total_items}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {item.average_grade === null || item.average_grade === undefined
                          ? '-'
                          : `${Math.round(item.average_grade)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Assignment Activity</h2>
            <FiClipboard className="h-5 w-5 text-gray-500" />
          </div>
          <div className="p-6 overflow-x-auto">
            {assignmentRows.length === 0 ? (
              <p className="text-sm text-gray-600">No assignments available for this student yet.</p>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Assignment</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Course</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Due Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {assignmentRows.map((item) => (
                    <tr key={`${item.id}-${item.course_title}`}>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.title}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{item.course_title}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{formatDate(item.due_date)}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          item.submitted
                            ? 'bg-green-100 text-green-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {item.submitted ? 'Submitted' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {item.grade === null || item.grade === undefined ? '-' : item.grade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstructorStudentProgress;
