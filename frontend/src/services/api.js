import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = (error.config?.url || '').toLowerCase();
      const isAuthRequest =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      const errorMessage = String(error.response?.data?.error || '').toLowerCase();
      const isInfraIssue =
        errorMessage.includes('dns operation timed out') ||
        errorMessage.includes('resolution lifetime expired') ||
        errorMessage.includes('server selection timeout') ||
        errorMessage.includes('service unavailable');

      if (!isAuthRequest && !isInfraIssue) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        toast.error('Session expired. Please login again.');
      }
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (userData) => api.post('/auth/register', userData),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  verifyToken: () => api.get('/auth/verify-token'),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (profileData) => api.put('/auth/profile', profileData),
};

// Instructor APIs - COMPLETE VERSION
export const instructorAPI = {
  // Course Management
  createCourse: (courseData) => api.post('/instructor/courses', courseData),
  getCourses: (params) => api.get('/instructor/courses', { params }),
  getCourseById: (courseId) => api.get(`/instructor/courses/${courseId}`),
  updateCourse: (courseId, courseData) => api.put(`/instructor/courses/${courseId}`, courseData),
  deleteCourse: (courseId) => api.delete(`/instructor/courses/${courseId}`),
  togglePublishCourse: (courseId, publish) => api.patch(`/instructor/courses/${courseId}/publish`, { publish }),
  
  // Content Management
  getCourseContents: (courseId, params) => api.get(`/instructor/courses/${courseId}/contents`, { params }),
  addContent: (courseId, contentData) => api.post(`/instructor/courses/${courseId}/content`, contentData),
  updateContent: (contentId, contentData) => api.put(`/instructor/content/${contentId}`, contentData),
  deleteContent: (contentId) => api.delete(`/instructor/content/${contentId}`),
  
  // Assignment Management
  getCourseAssignments: (courseId, params) => api.get(`/instructor/courses/${courseId}/assignments`, { params }),
  createAssignment: (courseId, assignmentData) => api.post(`/instructor/courses/${courseId}/assignments`, assignmentData),
  updateAssignment: (assignmentId, assignmentData) => api.put(`/instructor/assignments/${assignmentId}`, assignmentData),
  deleteAssignment: (assignmentId) => api.delete(`/instructor/assignments/${assignmentId}`),
  
  // Student Management
  getEnrolledStudents: (courseId, params) => api.get(`/instructor/courses/${courseId}/students`, { params }),
  getCourseProgress: (courseId) => api.get(`/instructor/courses/${courseId}/progress`),
  getCourseFeedback: (courseId) => api.get(`/instructor/courses/${courseId}/feedback`),
  
  // Grading
  gradeSubmission: (submissionId, gradeData) => api.put(`/instructor/submissions/${submissionId}/grade`, gradeData),
  getSubmissions: (assignmentId, params) => api.get(`/instructor/assignments/${assignmentId}/submissions`, { params }),
};

// Student APIs - COMPLETE VERSION
export const studentAPI = {
  // Course Management
  getAvailableCourses: (params) => api.get('/student/courses', { params }),
  getMyCourses: (params) => api.get('/student/my-courses', { params }),
  enrollCourse: (courseId) => api.post(`/student/courses/${courseId}/enroll`),
  unenrollCourse: (courseId) => api.delete(`/student/courses/${courseId}/enroll`),
  submitCourseFeedback: (courseId, feedbackData) => api.post(`/student/courses/${courseId}/feedback`, feedbackData),
  
  // Content
  getCourseContent: (courseId) => api.get(`/student/courses/${courseId}/content`),
  markContentComplete: (contentId) => api.post(`/student/content/${contentId}/mark-complete`),
  
  // Assignments
  getAssignments: (courseId, params) => api.get(`/student/courses/${courseId}/assignments`, { params }),
  submitAssignment: (assignmentId, submissionData) => api.post(`/student/assignments/${assignmentId}/submit`, submissionData),
  
  // Progress
  getProgress: () => api.get('/student/progress'),
};

// Course APIs (Public)
export const courseAPI = {
  getCourses: (params) => api.get('/courses/', { params }),
  getCourseById: (courseId) => api.get(`/courses/${courseId}`),
};

// Quiz APIs
export const quizAPI = {
  // Instructor Quiz Management
  createQuiz: (courseId, quizData) => api.post(`/instructor/courses/${courseId}/quizzes`, quizData),
  getCourseQuizzes: (courseId, params) => api.get(`/instructor/courses/${courseId}/quizzes`, { params }),
  getQuiz: (quizId) => api.get(`/instructor/quizzes/${quizId}`),
  updateQuiz: (quizId, quizData) => api.put(`/instructor/quizzes/${quizId}`, quizData),
  deleteQuiz: (quizId) => api.delete(`/instructor/quizzes/${quizId}`),
  togglePublish: (quizId, publish) => api.patch(`/instructor/quizzes/${quizId}/publish`, { publish }),
  getQuizResults: (quizId) => api.get(`/instructor/quizzes/${quizId}/results`),
  
  // Student Quiz Taking - THIS IS THE IMPORTANT PART!
  getAvailableQuizzes: (courseId, params) => api.get(`/student/courses/${courseId}/quizzes`, { params }), // Make sure this endpoint exists
  startQuiz: (quizId) => api.post(`/student/quizzes/${quizId}/start`),
  submitQuiz: (quizId, answers) => api.post(`/student/quizzes/${quizId}/submit`, answers),
  getAttemptResults: (attemptId) => api.get(`/student/attempts/${attemptId}`),
};

// Admin APIs
export const adminAPI = {
  getSummary: () => api.get('/admin/summary'),
  getPerformance: () => api.get('/admin/performance'),
  getSettings: () => api.get('/admin/settings'),
  updateSettings: (data) => api.patch('/admin/settings', data),
  getAnnouncement: () => api.get('/admin/announcement'),
  getUsers: (params) => api.get('/admin/users', { params }),
  getUser: (userId) => api.get(`/admin/users/${userId}`),
  updateUser: (userId, data) => api.patch(`/admin/users/${userId}`, data),
  updateUserStatus: (userId, is_active) => api.patch(`/admin/users/${userId}/status`, { is_active }),
  activateAllInactive: (params) => api.patch('/admin/users/activate-all', {}, { params }),
  deleteUser: (userId) => api.delete(`/admin/users/${userId}`),
  resetUserPassword: (userId, new_password) => api.patch(`/admin/users/${userId}/reset-password`, { new_password }),
};

export default api;
