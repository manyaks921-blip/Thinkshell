import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { adminAPI } from './services/api';

// Pages
import AdminDashboard from './pages/AdminDashboard';
import Assignments from './pages/Assignments';
import CourseDetail from './pages/CourseDetail';
import Courses from './pages/Courses';
import CreateCourse from './pages/CreateCourse';
import InstructorDashboard from './pages/InstructorDashboard';
import InstructorProfile from './pages/InstructorProfile';
import InstructorStudentProgress from './pages/InstructorStudentProgress';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import StudentDashboard from './pages/StudentDashboard';
import StudentProfile from './pages/StudentProfile';

// Components
import ProtectedRoute from './components/Common/ProtectedRoute';

// Quiz pages
import QuizBuilder from './pages/Instructor/QuizBuilder';
import QuizResults from './pages/Instructor/QuizResults';
import TakeQuiz from './pages/Student/TakeQuiz';

const AdminRoute = () => {
  const { isAdmin, isInstructor, isStudent } = useAuth();

  if (isAdmin) {
    return <AdminDashboard />;
  }

  if (isInstructor) {
    return <Navigate to="/instructor/dashboard" replace />;
  }

  if (isStudent) {
    return <Navigate to="/student/dashboard" replace />;
  }

  return <Navigate to="/login" replace />;
};

const ProfileRoute = () => {
  const { isAdmin, isInstructor, isStudent } = useAuth();

  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (isInstructor) {
    return <Navigate to="/instructor/profile" replace />;
  }

  if (isStudent) {
    return <Navigate to="/student/profile" replace />;
  }

  return <Navigate to="/login" replace />;
};

const GlobalAnnouncementBar = () => {
  const { isAuthenticated } = useAuth();
  const [announcement, setAnnouncement] = useState(null);

  useEffect(() => {
    const loadAnnouncement = async () => {
      if (!isAuthenticated) {
        setAnnouncement(null);
        return;
      }

      try {
        const response = await adminAPI.getAnnouncement();
        const incoming = response.data?.announcement || null;
        if (incoming?.enabled && incoming?.message) {
          setAnnouncement(incoming);
        } else {
          setAnnouncement(null);
        }
      } catch (error) {
        setAnnouncement(null);
      }
    };

    loadAnnouncement();
  }, [isAuthenticated]);

  if (!announcement) {
    return null;
  }

  return (
    <div className="bg-amber-100 border-b border-amber-200 px-4 py-2 text-amber-900 text-sm text-center">
      <span className="font-semibold mr-2">Admin announcement:</span>
      <span>{announcement.message}</span>
    </div>
  );
};

function App() {
  return (
    <Router
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <AuthProvider>
        <div className="min-h-screen bg-gray-50">
          <GlobalAnnouncementBar />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#1C1C1C',
                color: '#F5F5F5',
                border: '1px solid #C9A227',
              },
              success: {
                duration: 3000,
                iconTheme: {
                  primary: '#C9A227',
                  secondary: '#1C1C1C',
                },
              },
              error: {
                duration: 4000,
                iconTheme: {
                  primary: '#DC2626',
                  secondary: '#F5F5F5',
                },
              },
            }}
          />

          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/admin/dashboard" element={<AdminRoute />} />
              <Route path="/instructor/dashboard" element={<InstructorDashboard />} />
              <Route path="/student/dashboard" element={<StudentDashboard />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="/courses/create" element={<CreateCourse />} />
              <Route path="/courses/:courseId/edit" element={<CreateCourse />} />
              <Route path="/courses/:courseId" element={<CourseDetail />} />
              <Route path="/assignments" element={<Assignments />} />
              <Route path="/profile" element={<ProfileRoute />} />
              <Route path="/student/profile" element={<StudentProfile />} />
              <Route path="/instructor/profile" element={<InstructorProfile />} />
              <Route
                path="/instructor/student/:studentId/progress"
                element={<InstructorStudentProgress />}
              />
              <Route path="/courses/:courseId/quizzes/create" element={<QuizBuilder />} />
              <Route path="/courses/:courseId/quizzes/:quizId/edit" element={<QuizBuilder />} />
              <Route path="/quizzes/:quizId/take" element={<TakeQuiz />} />
              <Route
                path="/courses/:courseId/quizzes/:quizId/results"
                element={<QuizResults />}
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
