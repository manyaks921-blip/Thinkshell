import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { courseAPI, studentAPI, instructorAPI, quizAPI } from '../services/api';
import {
    FiBook,
    FiVideo,
    FiFileText,
    FiDownload,
    FiCheckCircle,
    FiCircle,
    FiArrowLeft,
    FiUpload,
    FiStar,
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiLink,
    FiYoutube,
    FiFile,
    FiImage,
    FiChevronDown,
    FiChevronUp,
    FiCalendar,
    FiClock,
    FiUsers,
    FiAward,
    FiHelpCircle,
    FiBarChart2,
    FiRefreshCw
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const CourseDetail = () => {
    const { courseId } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, isInstructor, isStudent } = useAuth();
    const normalizedRole = (user?.role || '').toString().trim().toLowerCase();
    const canManageCourse = isInstructor || normalizedRole === 'admin' || normalizedRole === 'teacher';
    const requestedTab = (searchParams.get('tab') || '').toLowerCase();

    const [course, setCourse] = useState(null);
    const [contents, setContents] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [quizzes, setQuizzes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [enrolled, setEnrolled] = useState(false);
    const [enrollmentProgress, setEnrollmentProgress] = useState(0);
    const [enrolling, setEnrolling] = useState(false);
    const [activeTab, setActiveTab] = useState('content');
    const [contentLoading, setContentLoading] = useState(false);

    // Content Management States
    const [showContentModal, setShowContentModal] = useState(false);
    const [editingContent, setEditingContent] = useState(null);
    const [contentForm, setContentForm] = useState({
        title: '',
        description: '',
        content_type: 'video',
        url: '',
        order: 0
    });

    // Assignment Management States
    const [showAssignmentModal, setShowAssignmentModal] = useState(false);
    const [editingAssignment, setEditingAssignment] = useState(null);
    const [assignmentForm, setAssignmentForm] = useState({
        title: '',
        description: '',
        due_date: '',
        total_points: 100
    });

    // Submission States
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [selectedAssignment, setSelectedAssignment] = useState(null);
    const [submissionUrl, setSubmissionUrl] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Student Progress States
    const [students, setStudents] = useState([]);
    const [progress, setProgress] = useState([]);
    const [expandedSections, setExpandedSections] = useState({});
    const [assignmentSubmissions, setAssignmentSubmissions] = useState([]);
    const [quizAttempts, setQuizAttempts] = useState([]);
    const [resultsLoading, setResultsLoading] = useState(false);
    const [resultsFetched, setResultsFetched] = useState(false);
    const [feedbackRating, setFeedbackRating] = useState(0);
    const [feedbackText, setFeedbackText] = useState('');
    const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
    const [feedbackEntries, setFeedbackEntries] = useState([]);
    const [feedbackLoading, setFeedbackLoading] = useState(false);
    const [feedbackSummary, setFeedbackSummary] = useState({
        average_rating: null,
        ratings_count: 0,
        total_feedback: 0
    });

    const normalizeStudentId = (value) => String(value ?? '').trim();
    const normalizeCourseId = (value) => String(value ?? '').trim();
    const normalizeContent = (item = {}) => ({
        ...item,
        _id: item._id || item.id || ''
    });

    const mergeStudentsAndProgress = (studentList = [], progressList = []) => {
        const merged = new Map();

        studentList.forEach((student) => {
            const id = normalizeStudentId(student.id || student._id || student.student_id);
            if (!id) return;

            merged.set(id, {
                id,
                full_name: student.full_name || student.student_name || 'Student',
                email: student.email || '',
                enrolled_at: student.enrolled_at || null,
                last_activity: student.last_activity || null
            });
        });

        progressList.forEach((item) => {
            const id = normalizeStudentId(item.student_id || item.id || item._id);
            if (!id) return;

            const existing = merged.get(id);
            if (existing) {
                merged.set(id, {
                    ...existing,
                    full_name: existing.full_name || item.student_name || 'Student',
                    last_activity: existing.last_activity || item.last_activity || null
                });
            } else {
                merged.set(id, {
                    id,
                    full_name: item.student_name || 'Student',
                    email: '',
                    enrolled_at: null,
                    last_activity: item.last_activity || null
                });
            }
        });

        return Array.from(merged.values()).sort((a, b) =>
            (a.full_name || '').localeCompare(b.full_name || '')
        );
    };

    useEffect(() => {
        fetchCourseData();
    }, [courseId, canManageCourse, isStudent]);

    const fetchCourseData = async () => {
        setLoading(true);
        try {
            let response;

            if (canManageCourse) {
                try {
                    response = await instructorAPI.getCourseById(courseId);
                } catch (instructorError) {
                    // Fallback keeps instructor access working even if role checks or route config differ.
                    response = await courseAPI.getCourseById(courseId);
                }
            } else {
                response = await courseAPI.getCourseById(courseId);
            }

            setCourse(response.data.course);

            setLoading(false);

            if (isStudent) {
                checkEnrollmentStatus();
            } else if (canManageCourse) {
                setContentLoading(true);
                Promise.all([
                    fetchContents(),
                    fetchAssignments(),
                    fetchQuizzes(),
                    fetchStudents(),
                    fetchProgress(),
                    fetchCourseFeedback()
                ]).finally(() => setContentLoading(false));
            }
        } catch (error) {
            console.error('Failed to fetch course:', error);
            toast.error('Failed to load course details');
        } finally {
            setLoading(false);
        }
    };

    const checkEnrollmentStatus = async () => {
        try {
            const response = await studentAPI.getMyCourses();
            const enrolledCourses = response.data.courses || [];

            const targetCourseId = normalizeCourseId(courseId);
            const enrolledCourse = enrolledCourses.find((courseItem) => {
                const candidateId = normalizeCourseId(
                    courseItem._id || courseItem.id || courseItem.course_id
                );
                return candidateId && candidateId === targetCourseId;
            });
            const isEnrolled = Boolean(enrolledCourse);

            setEnrolled(isEnrolled);

            if (isEnrolled) {
                const existingRating = Number(enrolledCourse?.rating || 0);
                const existingProgress = Number(enrolledCourse?.progress || 0);
                setFeedbackRating(Number.isFinite(existingRating) ? Math.max(0, Math.min(5, existingRating)) : 0);
                setEnrollmentProgress(Number.isFinite(existingProgress) ? Math.max(0, Math.min(100, existingProgress)) : 0);
                setFeedbackText(enrolledCourse?.feedback || '');
                await fetchAllStudentContent();
            } else {
                setEnrollmentProgress(0);
                setFeedbackRating(0);
                setFeedbackText('');
            }
        } catch (error) {
            console.error('Failed to check enrollment:', error);
        }
    };

    const fetchAllStudentContent = async () => {
        setContentLoading(true);
        try {
            await Promise.all([
                fetchContents(),
                fetchAssignments(),
                fetchQuizzes()
            ]);

        } catch (error) {
            console.error('Error fetching content:', error);
        } finally {
            setContentLoading(false);
        }
    };

    const fetchContents = async () => {
        try {
            let response;

            if (canManageCourse) {
                response = await instructorAPI.getCourseContents(courseId);
            } else if (isStudent) {
                response = await studentAPI.getCourseContent(courseId);
            }

            if (response && response.data) {
                const normalizedContents = (response.data.contents || []).map(normalizeContent);
                setContents(normalizedContents);
            }
        } catch (error) {
            console.error('Failed to fetch contents:', error);
            toast.error('Failed to load course content');
        }
    };

    const fetchAssignments = async () => {
        try {
            let response;

            if (canManageCourse) {
                response = await instructorAPI.getCourseAssignments(courseId);
            } else if (isStudent) {
                response = await studentAPI.getAssignments(courseId);
            }

            if (response && response.data) {
                setAssignments(response.data.assignments || []);
            }
        } catch (error) {
            console.error('Failed to fetch assignments:', error);
            toast.error('Failed to load assignments');
        }
    };

    const fetchQuizzes = async () => {
        try {
            let response;

            if (canManageCourse) {
                response = await quizAPI.getCourseQuizzes(courseId);
            } else if (isStudent) {
                response = await quizAPI.getAvailableQuizzes(courseId);
            }

            if (response && response.data) {
                setQuizzes(response.data.quizzes || []);
            }
        } catch (error) {
            console.error('Failed to fetch quizzes:', error);
            toast.error('Failed to load quizzes');
        }
    };

    const fetchStudents = async () => {
        try {
            const response = await instructorAPI.getEnrolledStudents(courseId);
            const studentList = response.data.students || [];
            setStudents((prev) => {
                const currentProgress = progress.length > 0 ? progress : [];
                return mergeStudentsAndProgress(studentList, currentProgress);
            });
        } catch (error) {
            console.error('Failed to fetch students:', error);
        }
    };

    const fetchProgress = async () => {
        try {
            const response = await instructorAPI.getCourseProgress(courseId);
            const progressList = response.data.progress || [];
            setProgress(progressList);
            setStudents((prev) => mergeStudentsAndProgress(prev, progressList));
        } catch (error) {
            console.error('Failed to fetch progress:', error);
        }
    };

    const fetchCourseFeedback = async () => {
        if (!canManageCourse) return;

        setFeedbackLoading(true);
        try {
            const response = await instructorAPI.getCourseFeedback(courseId);
            const feedbackList = response.data?.feedback || [];
            const summary = response.data?.summary || {};

            setFeedbackEntries(feedbackList);
            setFeedbackSummary({
                average_rating: summary.average_rating ?? null,
                ratings_count: summary.ratings_count || 0,
                total_feedback: summary.total_feedback || feedbackList.length
            });
        } catch (error) {
            console.error('Failed to fetch course feedback:', error);
            toast.error(error.response?.data?.error || 'Failed to load course feedback');
        } finally {
            setFeedbackLoading(false);
        }
    };

    const fetchInstructorResults = async () => {
        if (!canManageCourse) return;

        setResultsLoading(true);
        try {
            const assignmentSubmissionLists = await Promise.all(
                assignments.map(async (assignment) => {
                    const assignmentId = assignment._id || assignment.id;
                    if (!assignmentId) return [];

                    try {
                        const response = await instructorAPI.getSubmissions(assignmentId);
                        const submissions = response.data?.submissions || [];
                        return submissions.map((submission) => ({
                            ...submission,
                            assignment_title:
                                submission.assignment_title ||
                                assignment.title ||
                                'Assignment'
                        }));
                    } catch (error) {
                        console.error(`Failed to fetch submissions for assignment ${assignmentId}:`, error);
                        return [];
                    }
                })
            );

            const quizAttemptLists = await Promise.all(
                quizzes.map(async (quiz) => {
                    const quizId = quiz.id || quiz._id;
                    if (!quizId) return [];

                    try {
                        const response = await quizAPI.getQuizResults(quizId);
                        const results = response.data?.results || [];
                        const quizTitle = response.data?.quiz_title || quiz.title || 'Quiz';
                        return results.map((attempt) => ({
                            ...attempt,
                            quiz_id: quizId,
                            quiz_title: quizTitle
                        }));
                    } catch (error) {
                        console.error(`Failed to fetch quiz results for quiz ${quizId}:`, error);
                        return [];
                    }
                })
            );

            const allAssignmentSubmissions = assignmentSubmissionLists
                .flat()
                .sort((a, b) => new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0));
            const allQuizAttempts = quizAttemptLists
                .flat()
                .sort((a, b) => new Date(b.completed_at || 0) - new Date(a.completed_at || 0));

            setAssignmentSubmissions(allAssignmentSubmissions);
            setQuizAttempts(allQuizAttempts);
            setResultsFetched(true);
        } catch (error) {
            console.error('Failed to fetch instructor results:', error);
            toast.error('Failed to load student results');
        } finally {
            setResultsLoading(false);
        }
    };

    useEffect(() => {
        if (canManageCourse && activeTab === 'results' && !resultsFetched) {
            fetchInstructorResults();
        }
    }, [activeTab, canManageCourse, resultsFetched]);

    useEffect(() => {
        if (!requestedTab) return;

        const studentTabs = ['content', 'assignments', 'quizzes'];
        const instructorTabs = [...studentTabs, 'results', 'feedback', 'students'];
        const allowedTabs = canManageCourse ? instructorTabs : studentTabs;

        if (allowedTabs.includes(requestedTab)) {
            setActiveTab(requestedTab);
        }
    }, [requestedTab, canManageCourse]);

    useEffect(() => {
        if (canManageCourse) {
            setResultsFetched(false);
        }
    }, [canManageCourse, assignments, quizzes]);

    // ============ STUDENT ACTIONS ============
    const handleEnroll = async () => {
        setEnrolling(true);
        try {
            await studentAPI.enrollCourse(courseId);
            toast.success('Successfully enrolled in course!');

            setEnrolled(true);
            setEnrollmentProgress(0);
            setFeedbackRating(0);
            setFeedbackText('');

            await fetchAllStudentContent();

        } catch (error) {
            console.error('Enrollment error:', error);
            const status = error?.response?.status;
            const apiError = String(error?.response?.data?.error || '').toLowerCase();

            if (status === 400 && apiError.includes('already enrolled')) {
                setEnrolled(true);
                setFeedbackRating(0);
                setFeedbackText('');
                await fetchAllStudentContent();
                toast.success('You are already enrolled in this course.');
            } else {
                toast.error(error.response?.data?.error || 'Failed to enroll');
            }
        } finally {
            setEnrolling(false);
        }
    };

    const handleSubmitCourseFeedback = async (e) => {
        e.preventDefault();

        if (!enrolled) {
            toast.error('You need to enroll in this course first.');
            return;
        }

        if (!feedbackRating || feedbackRating < 1 || feedbackRating > 5) {
            toast.error('Please select a star rating between 1 and 5.');
            return;
        }

        const completedItems = contents.filter((item) => item.completed).length;
        const contentProgress = contents.length > 0
            ? Math.round((completedItems / contents.length) * 100)
            : 0;
        const completionProgress = Math.max(Number(enrollmentProgress || 0), contentProgress);

        if (completionProgress < 100) {
            toast.error('Complete the course to submit your review and rating.');
            return;
        }

        setFeedbackSubmitting(true);
        try {
            await studentAPI.submitCourseFeedback(courseId, {
                rating: feedbackRating,
                feedback: feedbackText.trim()
            });
            toast.success('Thanks! Your feedback has been submitted.');
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to submit feedback');
        } finally {
            setFeedbackSubmitting(false);
        }
    };

    const handleMarkComplete = async (contentId) => {
        try {
            await studentAPI.markContentComplete(contentId);
            toast.success('Content marked as completed!');

            const updatedContents = contents.map(c =>
                c._id === contentId ? { ...c, completed: true } : c
            );
            setContents(updatedContents);

            const completedItems = updatedContents.filter((item) => item.completed).length;
            const contentProgress = updatedContents.length > 0
                ? Math.round((completedItems / updatedContents.length) * 100)
                : 0;
            setEnrollmentProgress((prev) => Math.max(prev, contentProgress));
        } catch (error) {
            toast.error('Failed to mark content as complete');
        }
    };

    const handleSubmitAssignment = async (e) => {
        e.preventDefault();
        if (!submissionUrl) {
            toast.error('Please enter a submission URL');
            return;
        }

        setSubmitting(true);
        try {
            await studentAPI.submitAssignment(selectedAssignment._id, {
                submission_url: submissionUrl
            });
            toast.success('Assignment submitted successfully!');
            setShowSubmitModal(false);
            setSubmissionUrl('');
            fetchAssignments();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to submit assignment');
        } finally {
            setSubmitting(false);
        }
    };

    const handleStartQuiz = (quizId) => {
        navigate(`/quizzes/${quizId}/take`);
    };

    const handleToggleQuizPublish = async (quizId, currentStatus) => {
        try {
            await quizAPI.togglePublish(quizId, !currentStatus);
            setQuizzes((prev) =>
                prev.map((q) => {
                    const id = q.id || q._id;
                    if (id !== quizId) return q;
                    return { ...q, is_published: !currentStatus };
                })
            );
            toast.success(`Quiz ${!currentStatus ? 'published' : 'unpublished'} successfully`);
        } catch (error) {
            console.error('Failed to update quiz publish status:', error);
            toast.error('Failed to update quiz publish status');
        }
    };

    const handleDeleteQuiz = async (quizId) => {
        if (!window.confirm('Are you sure you want to delete this quiz? This action cannot be undone.')) {
            return;
        }

        try {
            await quizAPI.deleteQuiz(quizId);
            setQuizzes((prev) => prev.filter((q) => (q.id || q._id) !== quizId));
            toast.success('Quiz deleted successfully');
        } catch (error) {
            console.error('Failed to delete quiz:', error);
            toast.error(error.response?.data?.error || 'Failed to delete quiz');
        }
    };

    // ============ INSTRUCTOR ACTIONS ============
    const handleAddContent = () => {
        setEditingContent(null);
        setContentForm({
            title: '',
            description: '',
            content_type: 'video',
            url: '',
            order: contents.length
        });
        setShowContentModal(true);
    };

    const handleEditContent = (content) => {
        setEditingContent(content);
        setContentForm({
            title: content.title,
            description: content.description || '',
            content_type: content.content_type,
            url: content.url,
            order: content.order
        });
        setShowContentModal(true);
    };

    const handleDeleteContent = async (contentId) => {
        if (!window.confirm('Are you sure you want to delete this content?')) {
            return;
        }

        try {
            await instructorAPI.deleteContent(contentId);
            setContents(contents.filter(c => c._id !== contentId));
            toast.success('Content deleted successfully');
        } catch (error) {
            console.error('Failed to delete content:', error);
            toast.error('Failed to delete content');
        }
    };

    const handleContentSubmit = async (e) => {
        e.preventDefault();

        try {
            if (editingContent) {
                const response = await instructorAPI.updateContent(editingContent._id, contentForm);
                setContents(contents.map(c =>
                    c._id === editingContent._id ? normalizeContent(response.data.content) : c
                ));
                toast.success('Content updated successfully');
            } else {
                const response = await instructorAPI.addContent(courseId, contentForm);
                setContents([...contents, normalizeContent(response.data.content)]);
                toast.success('Content added successfully');
            }
            setShowContentModal(false);
        } catch (error) {
            console.error('Failed to save content:', error);
            toast.error(error.response?.data?.error || 'Failed to save content');
        }
    };

    const handleAddAssignment = () => {
        setEditingAssignment(null);
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 7);
        const dueDate = tomorrow.toISOString().split('T')[0];

        setAssignmentForm({
            title: '',
            description: '',
            due_date: dueDate,
            total_points: 100
        });
        setShowAssignmentModal(true);
    };

    const handleEditAssignment = (assignment) => {
        setEditingAssignment(assignment);
        const dueDate = new Date(assignment.due_date).toISOString().split('T')[0];
        setAssignmentForm({
            title: assignment.title,
            description: assignment.description,
            due_date: dueDate,
            total_points: assignment.total_points
        });
        setShowAssignmentModal(true);
    };

    const handleDeleteAssignment = async (assignmentId) => {
        if (!window.confirm('Are you sure you want to delete this assignment?')) {
            return;
        }

        try {
            await instructorAPI.deleteAssignment(assignmentId);
            setAssignments(assignments.filter(a => a._id !== assignmentId));
            toast.success('Assignment deleted successfully');
        } catch (error) {
            console.error('Failed to delete assignment:', error);
            toast.error('Failed to delete assignment');
        }
    };

    const handleAssignmentSubmit = async (e) => {
        e.preventDefault();

        try {
            if (editingAssignment) {
                const response = await instructorAPI.updateAssignment(editingAssignment._id, assignmentForm);
                setAssignments(assignments.map(a =>
                    a._id === editingAssignment._id ? response.data.assignment : a
                ));
                toast.success('Assignment updated successfully');
            } else {
                const response = await instructorAPI.createAssignment(courseId, assignmentForm);
                setAssignments([...assignments, response.data.assignment]);
                toast.success('Assignment created successfully');
            }
            setShowAssignmentModal(false);
        } catch (error) {
            console.error('Failed to save assignment:', error);
            toast.error(error.response?.data?.error || 'Failed to save assignment');
        }
    };

    const handleDeleteCourse = async () => {
        if (!window.confirm('Are you sure you want to delete this course? This action cannot be undone.')) {
            return;
        }

        try {
            await instructorAPI.deleteCourse(courseId);
            toast.success('Course deleted successfully');
            navigate('/instructor/dashboard');
        } catch (error) {
            console.error('Failed to delete course:', error);
            toast.error(error.response?.data?.error || 'Failed to delete course');
        }
    };

    const handleTogglePublish = async () => {
        try {
            await instructorAPI.togglePublishCourse(courseId, !course.is_published);
            setCourse({ ...course, is_published: !course.is_published });
            toast.success(`Course ${!course.is_published ? 'published' : 'unpublished'} successfully`);
        } catch (error) {
            console.error('Failed to toggle publish status:', error);
            toast.error('Failed to update course status');
        }
    };

    // ============ HELPER FUNCTIONS ============
    const getContentIcon = (type) => {
        switch (type) {
            case 'video':
                return <FiVideo className="h-5 w-5" />;
            case 'pdf':
                return <FiFileText className="h-5 w-5" />;
            case 'youtube':
                return <FiYoutube className="h-5 w-5" />;
            case 'link':
                return <FiLink className="h-5 w-5" />;
            case 'image':
                return <FiImage className="h-5 w-5" />;
            case 'document':
                return <FiFile className="h-5 w-5" />;
            default:
                return <FiBook className="h-5 w-5" />;
        }
    };

    const getContentTypeLabel = (type) => {
        const types = {
            'video': 'Video',
            'pdf': 'PDF Document',
            'youtube': 'YouTube Video',
            'link': 'External Link',
            'image': 'Image',
            'document': 'Document'
        };
        return types[type] || type;
    };

    const getExternalUrl = (url) => {
        const rawUrl = String(url || '').trim();
        if (!rawUrl) {
            return '';
        }

        if (/^(https?:)?\/\//i.test(rawUrl)) {
            return rawUrl;
        }

        return `https://${rawUrl}`;
    };

    const handleOpenContent = (url) => {
        const targetUrl = getExternalUrl(url);
        if (!targetUrl) {
            toast.error('No file link available for this content');
            return;
        }

        window.open(targetUrl, '_blank', 'noopener,noreferrer');
    };

    const toggleSection = (sectionId) => {
        setExpandedSections({
            ...expandedSections,
            [sectionId]: !expandedSections[sectionId]
        });
    };

    const completedContentCount = contents.filter((content) => content.completed).length;
    const contentCompletion = contents.length
        ? Math.round((completedContentCount / contents.length) * 100)
        : 0;
    const pendingAssignments = assignments.filter((assignment) => !assignment.submission);
    const overdueAssignmentCount = pendingAssignments.filter((assignment) => {
        if (!assignment.due_date) return false;
        return new Date(assignment.due_date).getTime() < Date.now();
    }).length;
    const nextDueAssignment = pendingAssignments
        .filter((assignment) => assignment.due_date)
        .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())[0];
    const availableQuizCount = quizzes.filter((quiz) => quiz.can_attempt !== false).length;
    const attemptedQuizCount = quizzes.filter((quiz) => (quiz.attempts_count || 0) > 0).length;
    const studentCompletedItems = contents.filter((item) => item.completed).length;
    const studentContentProgress = contents.length > 0
        ? Math.round((studentCompletedItems / contents.length) * 100)
        : 0;
    const studentCompletionProgress = Math.max(
        Number.isFinite(Number(enrollmentProgress)) ? Number(enrollmentProgress) : 0,
        studentContentProgress
    );
    const canSubmitCourseFeedback = studentCompletionProgress >= 100;
    const averageFeedbackRating = feedbackSummary.average_rating !== null
        ? Number(feedbackSummary.average_rating).toFixed(1)
        : null;

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">Course not found</h2>
                    <button onClick={() => navigate(-1)} className="btn-primary">
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                            <button
                                onClick={() => navigate(-1)}
                                className="p-2 hover:bg-gray-100 rounded-full transition"
                            >
                                <FiArrowLeft className="h-5 w-5 text-gray-600" />
                            </button>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{course.title}</h1>
                                <div className="flex items-center space-x-4 mt-1">
                                    <span className="flex items-center text-sm text-gray-500">
                                        <FiBook className="mr-1 h-4 w-4" />
                                        {course.instructor_name}
                                    </span>
                                    <span className="flex items-center text-sm text-gray-500">
                                        <FiStar className="mr-1 h-4 w-4" />
                                        {course.difficulty || 'Beginner'}
                                    </span>
                                    {canManageCourse && (
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                            course.is_published
                                                ? 'bg-green-100 text-green-700'
                                                : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                            {course.is_published ? 'Published' : 'Draft'}
                                        </span>
                                    )}
                                    {isStudent && enrolled && (
                                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                                            Enrolled
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center space-x-3">
                            {isStudent && !enrolled && (
                                <button
                                    onClick={handleEnroll}
                                    disabled={enrolling}
                                    className="btn-primary"
                                >
                                    {enrolling ? 'Enrolling...' : 'Enroll Now'}
                                </button>
                            )}

                            {isStudent && enrolled && (
                                <button
                                    type="button"
                                    disabled
                                    className="flex items-center px-4 py-2 bg-green-100 text-green-700 rounded-lg cursor-not-allowed"
                                >
                                    <FiCheckCircle className="mr-2 h-4 w-4" />
                                    Enrolled
                                </button>
                            )}

                            {canManageCourse && (
                                <>
                                    <button
                                        onClick={handleTogglePublish}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium ${
                                            course.is_published
                                                ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                                                : 'bg-green-100 text-green-700 hover:bg-green-200'
                                        }`}
                                    >
                                        {course.is_published ? 'Unpublish' : 'Publish'}
                                    </button>
                                    <button
                                        onClick={handleDeleteCourse}
                                        className="px-4 py-2 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200"
                                    >
                                        <FiTrash2 className="inline mr-2 h-4 w-4" />
                                        Delete Course
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="border-b border-gray-200 bg-gradient-to-r from-slate-50 via-white to-blue-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
                            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Course Content</p>
                            <p className="text-lg font-semibold text-gray-900">
                                {contents.length} item{contents.length !== 1 ? 's' : ''}
                            </p>
                            {isStudent && enrolled && (
                                <p className="text-xs text-primary-700 mt-1">
                                    {completedContentCount}/{contents.length} completed
                                </p>
                            )}
                        </div>
                        <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
                            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Assignments</p>
                            <p className="text-lg font-semibold text-gray-900">
                                {isStudent ? pendingAssignments.length : assignments.length}
                            </p>
                            <p className={`text-xs mt-1 ${overdueAssignmentCount > 0 ? 'text-red-700' : 'text-gray-500'}`}>
                                {overdueAssignmentCount > 0
                                    ? `${overdueAssignmentCount} overdue`
                                    : 'No overdue items'}
                            </p>
                        </div>
                        <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
                            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">
                                {isStudent ? 'Learning Progress' : 'Course Status'}
                            </p>
                            <p className="text-lg font-semibold text-gray-900">
                                {isStudent ? `${contentCompletion}%` : (course.is_published ? 'Published' : 'Draft')}
                            </p>
                            {isStudent && (
                                <p className="text-xs text-gray-500 mt-1">
                                    Based on completed course content
                                </p>
                            )}
                        </div>
                        <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
                            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">
                                {isStudent ? 'Quiz Readiness' : 'Quiz Inventory'}
                            </p>
                            <p className="text-lg font-semibold text-gray-900">
                                {isStudent ? `${availableQuizCount} available` : `${quizzes.length} total`}
                            </p>
                            {isStudent && (
                                <p className="text-xs text-gray-500 mt-1">
                                    {attemptedQuizCount} attempted
                                </p>
                            )}
                        </div>
                    </div>
                    {isStudent && enrolled && nextDueAssignment && (
                        <div className="mt-4 text-sm text-gray-700">
                            <span className="font-medium">Next deadline:</span>{' '}
                            {nextDueAssignment.title} on {new Date(nextDueAssignment.due_date).toLocaleString()}
                        </div>
                    )}
                    {isStudent && enrolled && (
                        <div id="course-feedback" className="mt-6 bg-white border border-gray-200 rounded-xl p-5">
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <h3 className="text-lg font-semibold text-gray-900">Course Feedback</h3>
                                    <p className="text-sm text-gray-600 mt-1">
                                        Rating unlocks after completion. Progress: {studentCompletionProgress}%.
                                    </p>
                                </div>
                                {feedbackRating > 0 && (
                                    <span className="text-sm font-medium text-gray-700">
                                        {feedbackRating}/5 stars
                                    </span>
                                )}
                            </div>
                            <form onSubmit={handleSubmitCourseFeedback} className="mt-4 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Your Rating
                                    </label>
                                    <div className="flex items-center gap-1">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <button
                                                key={star}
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
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Feedback (optional)
                                    </label>
                                    <textarea
                                        className="input-field"
                                        rows="4"
                                        maxLength={1000}
                                        value={feedbackText}
                                        onChange={(e) => setFeedbackText(e.target.value)}
                                        placeholder="Tell your instructor what is working well and what can be improved."
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        {feedbackText.length}/1000 characters
                                    </p>
                                </div>
                                <button
                                    type="submit"
                                    disabled={feedbackSubmitting || !canSubmitCourseFeedback}
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition disabled:opacity-50"
                                >
                                    {feedbackSubmitting
                                        ? 'Saving...'
                                        : (canSubmitCourseFeedback ? 'Save Feedback' : 'Complete Course to Review')}
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <nav className="-mb-px flex space-x-8">
                        <button
                            onClick={() => setActiveTab('content')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                activeTab === 'content'
                                    ? 'border-primary-600 text-primary-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            Course Content
                            {isStudent && enrolled && contents.length > 0 && (
                                <span className="ml-2 px-2 py-0.5 bg-primary-100 text-primary-600 rounded-full text-xs">
                                    {contents.length}
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('assignments')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                activeTab === 'assignments'
                                    ? 'border-primary-600 text-primary-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            Assignments
                            {isStudent && enrolled && assignments.length > 0 && (
                                <span className="ml-2 px-2 py-0.5 bg-primary-100 text-primary-600 rounded-full text-xs">
                                    {assignments.length}
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('quizzes')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                activeTab === 'quizzes'
                                    ? 'border-primary-600 text-primary-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            Quizzes & Assessments
                            {isStudent && enrolled && quizzes.length > 0 && (
                                <span className="ml-2 px-2 py-0.5 bg-primary-100 text-primary-600 rounded-full text-xs">
                                    {quizzes.length}
                                </span>
                            )}
                        </button>
                        {canManageCourse && (
                            <button
                                onClick={() => setActiveTab('results')}
                                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                    activeTab === 'results'
                                        ? 'border-primary-600 text-primary-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                            >
                                Student Results
                            </button>
                        )}
                        {canManageCourse && (
                            <button
                                onClick={() => setActiveTab('feedback')}
                                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                    activeTab === 'feedback'
                                        ? 'border-primary-600 text-primary-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                            >
                                Course Feedback
                                {feedbackSummary.total_feedback > 0 && (
                                    <span className="ml-2 px-2 py-0.5 bg-primary-100 text-primary-600 rounded-full text-xs">
                                        {feedbackSummary.total_feedback}
                                    </span>
                                )}
                            </button>
                        )}
                        {canManageCourse && (
                            <button
                                onClick={() => setActiveTab('students')}
                                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                                    activeTab === 'students'
                                        ? 'border-primary-600 text-primary-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                            >
                                Students & Progress
                                {students.length > 0 && (
                                    <span className="ml-2 px-2 py-0.5 bg-primary-100 text-primary-600 rounded-full text-xs">
                                        {students.length}
                                    </span>
                                )}
                            </button>
                        )}
                    </nav>
                </div>
            </div>

            {/* Content Area */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Loading indicator for content */}
                {contentLoading && (
                    <div className="flex justify-center py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
                    </div>
                )}

                {/* Course Content Tab */}
                {activeTab === 'content' && (
                    <div className="bg-white rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Course Content</h2>
                            {canManageCourse && (
                                <button
                                    onClick={handleAddContent}
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                                >
                                    <FiPlus className="mr-2 h-4 w-4" />
                                    Add Content
                                </button>
                            )}
                        </div>

                        <div className="p-6">
                            {isStudent && !enrolled ? (
                                <div className="text-center py-12">
                                    <FiBook className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">Enroll to Access Content</h3>
                                    <p className="text-gray-600 mb-4">You need to enroll in this course to view the content.</p>
                                    <button onClick={handleEnroll} disabled={enrolling} className="btn-primary">
                                        {enrolling ? 'Enrolling...' : 'Enroll Now'}
                                    </button>
                                </div>
                            ) : contents.length === 0 ? (
                                <div className="text-center py-12">
                                    <FiBook className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Content Yet</h3>
                                    <p className="text-gray-600">
                                        {canManageCourse
                                            ? 'Start adding course content using the "Add Content" button above.'
                                            : 'The instructor hasn\'t added any content to this course yet.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {contents.sort((a, b) => (a.order || 0) - (b.order || 0)).map((content, index) => (
                                        <div
                                            key={content._id}
                                            className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition group"
                                        >
                                            <div className="flex items-center space-x-4 flex-1">
                                                <div className="flex-shrink-0 w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                                                    <span className="text-sm font-medium text-primary-600">{index + 1}</span>
                                                </div>
                                                <div className="flex-shrink-0 text-gray-500">
                                                    {getContentIcon(content.content_type)}
                                                </div>
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-2">
                                                        <h4 className="font-medium text-gray-900">{content.title}</h4>
                                                        <span className="px-2 py-0.5 bg-gray-200 rounded-full text-xs text-gray-600">
                                                            {getContentTypeLabel(content.content_type)}
                                                        </span>
                                                    </div>
                                                    {content.description && (
                                                        <p className="text-sm text-gray-500 mt-1">{content.description}</p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-2">
                                                {isStudent && enrolled ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenContent(content.url)}
                                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition"
                                                    >
                                                        Open
                                                    </button>
                                                ) : (
                                                    <a
                                                        href={getExternalUrl(content.url)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition"
                                                    >
                                                        <FiDownload className="h-5 w-5" />
                                                    </a>
                                                )}

                                                {isStudent && enrolled && (
                                                    <button
                                                        onClick={() => handleMarkComplete(content._id)}
                                                        disabled={content.completed}
                                                        className={`p-2 rounded-lg transition ${
                                                            content.completed
                                                                ? 'text-green-600 bg-green-50 cursor-default'
                                                                : 'text-gray-500 hover:text-primary-600 hover:bg-primary-50'
                                                        }`}
                                                    >
                                                        {content.completed ? (
                                                            <FiCheckCircle className="h-5 w-5" />
                                                        ) : (
                                                            <FiCircle className="h-5 w-5" />
                                                        )}
                                                    </button>
                                                )}

                                                {canManageCourse && (
                                                    <>
                                                        <button
                                                            onClick={() => handleEditContent(content)}
                                                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                        >
                                                            <FiEdit2 className="h-5 w-5" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteContent(content._id)}
                                                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                        >
                                                            <FiTrash2 className="h-5 w-5" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Assignments Tab */}
                {activeTab === 'assignments' && (
                    <div className="bg-white rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Assignments</h2>
                            {canManageCourse && (
                                <button
                                    onClick={handleAddAssignment}
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                                >
                                    <FiPlus className="mr-2 h-4 w-4" />
                                    Create Assignment
                                </button>
                            )}
                        </div>

                        <div className="p-6">
                            {isStudent && !enrolled ? (
                                <div className="text-center py-12">
                                    <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">Enroll to Access Assignments</h3>
                                    <p className="text-gray-600 mb-4">You need to enroll in this course to view and submit assignments.</p>
                                    <button onClick={handleEnroll} disabled={enrolling} className="btn-primary">
                                        {enrolling ? 'Enrolling...' : 'Enroll Now'}
                                    </button>
                                </div>
                            ) : assignments.length === 0 ? (
                                <div className="text-center py-12">
                                    <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Assignments</h3>
                                    <p className="text-gray-600">
                                        {canManageCourse
                                            ? 'Create your first assignment using the "Create Assignment" button above.'
                                            : 'The instructor hasn\'t posted any assignments yet.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {assignments.map((assignment) => (
                                        <div key={assignment._id} className="border border-gray-200 rounded-lg overflow-hidden">
                                            <div
                                                className="px-6 py-4 bg-gray-50 flex justify-between items-center cursor-pointer"
                                                onClick={() => toggleSection(assignment._id)}
                                            >
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-3">
                                                        <h3 className="text-lg font-semibold text-gray-900">{assignment.title}</h3>
                                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                            new Date(assignment.due_date) < new Date()
                                                                ? 'bg-red-100 text-red-700'
                                                                : 'bg-green-100 text-green-700'
                                                        }`}>
                                                            {new Date(assignment.due_date) < new Date() ? 'Overdue' : 'Active'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center space-x-4 mt-2 text-sm text-gray-500">
                                                        <span className="flex items-center">
                                                            <FiCalendar className="mr-1 h-4 w-4" />
                                                            Due: {new Date(assignment.due_date).toLocaleDateString()}
                                                        </span>
                                                        <span className="flex items-center">
                                                            <FiAward className="mr-1 h-4 w-4" />
                                                            Points: {assignment.total_points}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    {expandedSections[assignment._id] ? (
                                                        <FiChevronUp className="h-5 w-5 text-gray-500" />
                                                    ) : (
                                                        <FiChevronDown className="h-5 w-5 text-gray-500" />
                                                    )}
                                                </div>
                                            </div>

                                            {expandedSections[assignment._id] && (
                                                <div className="px-6 py-4 border-t border-gray-200">
                                                    <p className="text-gray-700 mb-4">{assignment.description}</p>

                                                    {canManageCourse && (
                                                        <div className="flex items-center space-x-3 mb-4">
                                                            <button
                                                                onClick={() => handleEditAssignment(assignment)}
                                                                className="flex items-center px-3 py-1.5 text-sm text-blue-600 hover:text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50"
                                                            >
                                                                <FiEdit2 className="mr-1.5 h-4 w-4" />
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteAssignment(assignment._id)}
                                                                className="flex items-center px-3 py-1.5 text-sm text-red-600 hover:text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                                                            >
                                                                <FiTrash2 className="mr-1.5 h-4 w-4" />
                                                                Delete
                                                            </button>
                                                        </div>
                                                    )}

                                                    {isStudent && (
                                                        <div className="mt-4">
                                                            {assignment.submission ? (
                                                                <div className="bg-gray-50 p-4 rounded-lg">
                                                                    <div className="flex items-center justify-between">
                                                                        <div>
                                                                            <p className="text-sm font-medium text-gray-700">Your Submission</p>
                                                                            <a
                                                                                href={assignment.submission.submission_url}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="text-sm text-primary-600 hover:text-primary-700 mt-1 inline-block"
                                                                            >
                                                                                View Submission
                                                                            </a>
                                                                            <p className="text-xs text-gray-500 mt-1">
                                                                                Submitted: {new Date(assignment.submission.submitted_at).toLocaleString()}
                                                                            </p>
                                                                        </div>
                                                                        {assignment.submission.grade && (
                                                                            <div className="text-right">
                                                                                <p className="text-sm font-medium text-gray-700">Grade</p>
                                                                                <p className="text-2xl font-bold text-primary-600">
                                                                                    {assignment.submission.grade}/{assignment.total_points}
                                                                                </p>
                                                                                {assignment.submission.feedback && (
                                                                                    <p className="text-sm text-gray-600 mt-1">
                                                                                        Feedback: {assignment.submission.feedback}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedAssignment(assignment);
                                                                        setShowSubmitModal(true);
                                                                    }}
                                                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                                                                >
                                                                    <FiUpload className="mr-2 h-4 w-4" />
                                                                    Submit Assignment
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Quizzes Tab */}
                {activeTab === 'quizzes' && (
                    <div className="bg-white rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Quizzes & Assessments</h2>
                            {canManageCourse && (
                                <button
                                    onClick={() => navigate(`/courses/${courseId}/quizzes/create`)}
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                                >
                                    <FiPlus className="mr-2 h-4 w-4" />
                                    Create Quiz
                                </button>
                            )}
                        </div>

                        <div className="p-6">
                            {isStudent && !enrolled ? (
                                <div className="text-center py-12">
                                    <FiHelpCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">Enroll to Access Quizzes</h3>
                                    <p className="text-gray-600 mb-4">You need to enroll in this course to take quizzes.</p>
                                    <button onClick={handleEnroll} disabled={enrolling} className="btn-primary">
                                        {enrolling ? 'Enrolling...' : 'Enroll Now'}
                                    </button>
                                </div>
                            ) : quizzes.length === 0 ? (
                                <div className="text-center py-12">
                                    <FiHelpCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Quizzes Yet</h3>
                                    <p className="text-gray-600">
                                        {canManageCourse
                                            ? 'Create your first quiz using the "Create Quiz" button above.'
                                            : 'The instructor hasn\'t created any quizzes yet.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {quizzes.map((quiz) => {
                                        const quizId = quiz.id || quiz._id;
                                        const isPublished = quiz.is_published !== false;
                                        const attemptsAllowed = quiz.attempts_allowed || 1;
                                        const attemptedCount = Math.min(quiz.attempts_count || 0, attemptsAllowed);
                                        return (
                                        <div key={quizId} className="border border-gray-200 rounded-lg overflow-hidden">
                                            <div className="px-6 py-4 bg-gray-50">
                                                <div className="flex justify-between items-start">
                                                    <div className="flex-1">
                                                        <div className="flex items-center space-x-3">
                                                            <h3 className="text-lg font-semibold text-gray-900">{quiz.title}</h3>
                                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                                isPublished
                                                                    ? 'bg-green-100 text-green-700'
                                                                    : 'bg-yellow-100 text-yellow-700'
                                                            }`}>
                                                                {isPublished ? 'Published' : 'Draft'}
                                                            </span>
                                                        </div>
                                                        <p className="text-gray-600 mt-2">{quiz.description}</p>

                                                        <div className="flex items-center space-x-6 mt-4 text-sm text-gray-500">
                                                            <span className="flex items-center">
                                                                <FiHelpCircle className="mr-1 h-4 w-4" />
                                                                {quiz.questions_count || 0} Questions
                                                            </span>
                                                            <span className="flex items-center">
                                                                <FiAward className="mr-1 h-4 w-4" />
                                                                {quiz.total_points || 0} Points
                                                            </span>
                                                            <span className="flex items-center">
                                                                <FiClock className="mr-1 h-4 w-4" />
                                                                {quiz.time_limit} mins
                                                            </span>
                                                            {quiz.due_date && (
                                                                <span className="flex items-center">
                                                                    <FiCalendar className="mr-1 h-4 w-4" />
                                                                    Due: {new Date(quiz.due_date).toLocaleDateString()}
                                                                </span>
                                                            )}
                                                            {isStudent && (
                                                                <span className="flex items-center">
                                                                    <FiBarChart2 className="mr-1 h-4 w-4" />
                                                                    Attempted: {attemptedCount}/{attemptsAllowed}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center space-x-3">
                                                        {canManageCourse && (
                                                            <>
                                                                <button
                                                                    onClick={() => handleToggleQuizPublish(quizId, isPublished)}
                                                                    className={`flex items-center px-3 py-1.5 text-sm rounded-lg border ${
                                                                        isPublished
                                                                            ? 'text-yellow-700 border-yellow-200 hover:bg-yellow-50'
                                                                            : 'text-green-700 border-green-200 hover:bg-green-50'
                                                                    }`}
                                                                >
                                                                    {isPublished ? 'Unpublish' : 'Publish'}
                                                                </button>
                                                                <button
                                                                    onClick={() => navigate(`/courses/${courseId}/quizzes/${quizId}/edit`)}
                                                                    className="flex items-center px-3 py-1.5 text-sm text-blue-600 hover:text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50"
                                                                >
                                                                    <FiEdit2 className="mr-1.5 h-4 w-4" />
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    onClick={() => navigate(`/courses/${courseId}/quizzes/${quizId}/results`)}
                                                                    className="flex items-center px-3 py-1.5 text-sm text-purple-600 hover:text-purple-700 border border-purple-200 rounded-lg hover:bg-purple-50"
                                                                >
                                                                    <FiBarChart2 className="mr-1.5 h-4 w-4" />
                                                                    Results
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteQuiz(quizId)}
                                                                    className="flex items-center px-3 py-1.5 text-sm text-red-600 hover:text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                                                                >
                                                                    <FiTrash2 className="mr-1.5 h-4 w-4" />
                                                                    Delete
                                                                </button>
                                                            </>
                                                        )}

                                                        {isStudent && (
                                                            <button
                                                                onClick={() => handleStartQuiz(quizId)}
                                                                disabled={!quiz.can_attempt}
                                                                className={`flex items-center px-4 py-2 rounded-lg transition ${
                                                                    quiz.can_attempt
                                                                        ? 'bg-primary-600 text-white hover:bg-primary-700'
                                                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                                                }`}
                                                            >
                                                                {quiz.can_attempt ? 'Start Quiz' : 'Submitted'}
                                                            </button>
                                                        )}

                                                        {isStudent && quiz.last_score !== null && (
                                                            <div className="text-right">
                                                                <p className="text-sm text-gray-600">Last Score</p>
                                                                <p className={`text-lg font-bold ${
                                                                    quiz.last_passed ? 'text-green-600' : 'text-red-600'
                                                                }`}>
                                                                    {quiz.last_score}%
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Instructor Results Tab */}
                {canManageCourse && activeTab === 'results' && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-xl shadow-sm px-6 py-4 border border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold text-gray-900">Student Results</h2>
                                <p className="text-sm text-gray-600 mt-1">
                                    Quiz attempts and assignment submissions for this course
                                </p>
                            </div>
                            <button
                                onClick={fetchInstructorResults}
                                disabled={resultsLoading}
                                className="flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition disabled:opacity-50"
                            >
                                <FiRefreshCw className={`mr-2 h-4 w-4 ${resultsLoading ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>
                        </div>

                        {resultsLoading ? (
                            <div className="bg-white rounded-xl shadow-sm p-8 flex justify-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                            </div>
                        ) : (
                            <>
                                <div className="bg-white rounded-xl shadow-sm">
                                    <div className="px-6 py-4 border-b border-gray-200">
                                        <h3 className="text-lg font-semibold text-gray-900">Quiz Attempts</h3>
                                    </div>
                                    <div className="p-6">
                                        {quizAttempts.length === 0 ? (
                                            <p className="text-gray-600">No quiz attempts yet.</p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="min-w-full divide-y divide-gray-200">
                                                    <thead className="bg-gray-50">
                                                        <tr>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quiz</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Score</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Result</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Submitted</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="bg-white divide-y divide-gray-200">
                                                        {quizAttempts.map((attempt) => (
                                                            <tr key={attempt.attempt_id}>
                                                                <td className="px-4 py-3 text-sm text-gray-900">{attempt.quiz_title}</td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    <div>{attempt.student_name}</div>
                                                                    <div className="text-xs text-gray-500">{attempt.student_email}</div>
                                                                </td>
                                                                <td className="px-4 py-3 text-sm text-gray-900">
                                                                    {attempt.earned_points}/{attempt.total_points} ({Number(attempt.percentage || 0).toFixed(1)}%)
                                                                </td>
                                                                <td className="px-4 py-3 text-sm">
                                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                                        attempt.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                                                    }`}>
                                                                        {attempt.passed ? 'Passed' : 'Failed'}
                                                                    </span>
                                                                </td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    {attempt.completed_at ? new Date(attempt.completed_at).toLocaleString() : '-'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-white rounded-xl shadow-sm">
                                    <div className="px-6 py-4 border-b border-gray-200">
                                        <h3 className="text-lg font-semibold text-gray-900">Assignment Submissions</h3>
                                    </div>
                                    <div className="p-6">
                                        {assignmentSubmissions.length === 0 ? (
                                            <p className="text-gray-600">No assignment submissions yet.</p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="min-w-full divide-y divide-gray-200">
                                                    <thead className="bg-gray-50">
                                                        <tr>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assignment</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Submission</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Grade</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Submitted</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="bg-white divide-y divide-gray-200">
                                                        {assignmentSubmissions.map((submission) => (
                                                            <tr key={submission.id}>
                                                                <td className="px-4 py-3 text-sm text-gray-900">{submission.assignment_title}</td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    <div>{submission.student_name}</div>
                                                                    <div className="text-xs text-gray-500">{submission.student_email}</div>
                                                                </td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    {submission.submission_url ? (
                                                                        <a
                                                                            href={submission.submission_url}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="text-primary-600 hover:text-primary-700"
                                                                        >
                                                                            Open Submission
                                                                        </a>
                                                                    ) : (
                                                                        '-'
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    {submission.grade !== null && submission.grade !== undefined ? submission.grade : 'Not graded'}
                                                                </td>
                                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                                    {submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : '-'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* Instructor Feedback Tab */}
                {canManageCourse && activeTab === 'feedback' && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-xl shadow-sm px-6 py-4 border border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold text-gray-900">Course Feedback</h2>
                                <p className="text-sm text-gray-600 mt-1">
                                    Star ratings and comments submitted by enrolled students
                                </p>
                            </div>
                            <button
                                onClick={fetchCourseFeedback}
                                disabled={feedbackLoading}
                                className="flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition disabled:opacity-50"
                            >
                                <FiRefreshCw className={`mr-2 h-4 w-4 ${feedbackLoading ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Average Rating</p>
                                <p className="text-2xl font-semibold text-gray-900">
                                    {averageFeedbackRating ? `${averageFeedbackRating}/5` : 'N/A'}
                                </p>
                            </div>
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Ratings Count</p>
                                <p className="text-2xl font-semibold text-gray-900">{feedbackSummary.ratings_count || 0}</p>
                            </div>
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Responses</p>
                                <p className="text-2xl font-semibold text-gray-900">{feedbackSummary.total_feedback || 0}</p>
                            </div>
                        </div>

                        {feedbackLoading ? (
                            <div className="bg-white rounded-xl shadow-sm p-8 flex justify-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                            </div>
                        ) : feedbackEntries.length === 0 ? (
                            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                                <FiStar className="mx-auto h-10 w-10 text-gray-300 mb-3" />
                                <h3 className="text-lg font-medium text-gray-900 mb-1">No Feedback Yet</h3>
                                <p className="text-gray-600">Student ratings and comments will appear here.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {feedbackEntries.map((item, index) => (
                                    <div
                                        key={`${item.student_id || item.student_email || 'student'}-${item.feedback_updated_at || index}`}
                                        className="bg-white rounded-xl shadow-sm border border-gray-100 p-5"
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div>
                                                <p className="font-semibold text-gray-900">{item.student_name || 'Student'}</p>
                                                <p className="text-sm text-gray-500">{item.student_email || 'No email available'}</p>
                                            </div>
                                            <p className="text-xs text-gray-500">
                                                {item.feedback_updated_at
                                                    ? new Date(item.feedback_updated_at).toLocaleString()
                                                    : item.enrolled_at
                                                        ? new Date(item.enrolled_at).toLocaleString()
                                                        : 'Date unavailable'}
                                            </p>
                                        </div>

                                        <div className="mt-3 flex items-center gap-1">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <FiStar
                                                    key={star}
                                                    className={`h-4 w-4 ${
                                                        Number(item.rating || 0) >= star ? 'text-yellow-500 fill-current' : 'text-gray-300'
                                                    }`}
                                                />
                                            ))}
                                            <span className="ml-2 text-sm text-gray-600">
                                                {item.rating ? `${item.rating}/5` : 'No rating'}
                                            </span>
                                        </div>

                                        <p className="mt-3 text-sm text-gray-700 whitespace-pre-wrap">
                                            {item.feedback || 'No written comment provided.'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Students & Progress Tab */}
                {canManageCourse && activeTab === 'students' && (
                    <div className="bg-white rounded-xl shadow-sm">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h2 className="text-xl font-semibold text-gray-900">Enrolled Students</h2>
                        </div>
                        <div className="p-6">
                            {students.length === 0 ? (
                                <div className="text-center py-12">
                                    <FiUsers className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Students Yet</h3>
                                    <p className="text-gray-600">No students have enrolled in this course.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Student
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Enrolled Date
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Progress
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Last Activity
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Actions
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {students.map((student) => {
                                                const studentProgress = progress.find(
                                                    (p) => normalizeStudentId(p.student_id) === normalizeStudentId(student.id)
                                                );
                                                return (
                                                    <tr key={student.id} className="hover:bg-gray-50">
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-primary-600 font-medium">
                                                                        {student.full_name.charAt(0)}
                                                                    </span>
                                                                </div>
                                                                <div className="ml-4">
                                                                    <div className="text-sm font-medium text-gray-900">
                                                                        {student.full_name}
                                                                    </div>
                                                                    <div className="text-sm text-gray-500">
                                                                        {student.email}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {new Date(student.enrolled_at).toLocaleDateString()}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <div className="w-32 bg-gray-200 rounded-full h-2">
                                                                    <div
                                                                        className="bg-primary-600 h-2 rounded-full"
                                                                        style={{ width: `${studentProgress?.progress_percentage || 0}%` }}
                                                                    ></div>
                                                                </div>
                                                                <span className="ml-2 text-sm text-gray-500">
                                                                    {studentProgress?.progress_percentage || 0}%
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {student.last_activity
                                                                ? new Date(student.last_activity).toLocaleDateString()
                                                                : 'Never'}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                            <button
                                                                onClick={() => navigate(`/instructor/student/${student.id}/progress`)}
                                                                className="text-primary-600 hover:text-primary-900"
                                                            >
                                                                View Details
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Content Modal */}
            {showContentModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-lg bg-white">
                        <div className="mt-3">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">
                                {editingContent ? 'Edit Content' : 'Add New Content'}
                            </h3>

                            <form onSubmit={handleContentSubmit}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Content Type
                                        </label>
                                        <select
                                            className="input-field"
                                            value={contentForm.content_type}
                                            onChange={(e) => setContentForm({ ...contentForm, content_type: e.target.value })}
                                            required
                                        >
                                            <option value="video">Video (MP4, WebM)</option>
                                            <option value="youtube">YouTube Video</option>
                                            <option value="pdf">PDF Document</option>
                                            <option value="document">Word Document</option>
                                            <option value="image">Image</option>
                                            <option value="link">External Link</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Title
                                        </label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            value={contentForm.title}
                                            onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                                            placeholder="e.g., Introduction to Python"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Description (Optional)
                                        </label>
                                        <textarea
                                            className="input-field"
                                            rows="3"
                                            value={contentForm.description}
                                            onChange={(e) => setContentForm({ ...contentForm, description: e.target.value })}
                                            placeholder="Brief description of this content..."
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            {contentForm.content_type === 'youtube' ? 'YouTube URL' :
                                                contentForm.content_type === 'link' ? 'External URL' :
                                                    'Content URL'}
                                        </label>
                                        <input
                                            type="url"
                                            className="input-field"
                                            value={contentForm.url}
                                            onChange={(e) => setContentForm({ ...contentForm, url: e.target.value })}
                                            placeholder={contentForm.content_type === 'youtube'
                                                ? 'https://youtube.com/watch?v=...'
                                                : 'https://...'}
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Order
                                        </label>
                                        <input
                                            type="number"
                                            className="input-field max-w-xs"
                                            value={contentForm.order}
                                            onChange={(e) => setContentForm({ ...contentForm, order: parseInt(e.target.value) })}
                                            min="0"
                                            required
                                        />
                                        <p className="mt-1 text-xs text-gray-500">
                                            Lower numbers appear first
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-6 flex justify-end space-x-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowContentModal(false)}
                                        className="btn-secondary"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn-primary"
                                    >
                                        {editingContent ? 'Update Content' : 'Add Content'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Assignment Modal */}
            {showAssignmentModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-lg bg-white">
                        <div className="mt-3">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">
                                {editingAssignment ? 'Edit Assignment' : 'Create New Assignment'}
                            </h3>

                            <form onSubmit={handleAssignmentSubmit}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Assignment Title
                                        </label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            value={assignmentForm.title}
                                            onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
                                            placeholder="e.g., Final Project Submission"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Description
                                        </label>
                                        <textarea
                                            className="input-field"
                                            rows="5"
                                            value={assignmentForm.description}
                                            onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })}
                                            placeholder="Detailed instructions for the assignment..."
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Due Date
                                            </label>
                                            <input
                                                type="date"
                                                className="input-field"
                                                value={assignmentForm.due_date}
                                                onChange={(e) => setAssignmentForm({ ...assignmentForm, due_date: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Total Points
                                            </label>
                                            <input
                                                type="number"
                                                className="input-field"
                                                value={assignmentForm.total_points}
                                                onChange={(e) => setAssignmentForm({ ...assignmentForm, total_points: parseInt(e.target.value) })}
                                                min="0"
                                                max="1000"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 flex justify-end space-x-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowAssignmentModal(false)}
                                        className="btn-secondary"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn-primary"
                                    >
                                        {editingAssignment ? 'Update Assignment' : 'Create Assignment'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Submit Assignment Modal */}
            {showSubmitModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-lg bg-white">
                        <div className="mt-3">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">
                                Submit: {selectedAssignment?.title}
                            </h3>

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
                                    <p className="mt-2 text-xs text-gray-500">
                                        Upload your work to Google Drive, GitHub, or any cloud storage and paste the shareable link here.
                                    </p>
                                </div>

                                <div className="flex justify-end space-x-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowSubmitModal(false);
                                            setSubmissionUrl('');
                                            setSelectedAssignment(null);
                                        }}
                                        className="btn-secondary"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="btn-primary"
                                    >
                                        {submitting ? 'Submitting...' : 'Submit Assignment'}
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

export default CourseDetail;
