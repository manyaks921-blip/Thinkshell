import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { quizAPI } from '../../services/api';
import { 
  FiArrowLeft, 
  FiDownload, 
  FiUsers, 
  FiAward, 
  FiTrendingUp,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiBarChart2,
  FiPieChart,
  FiEye
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const QuizResults = () => {
  const { courseId, quizId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [quizData, setQuizData] = useState(null);
  const [results, setResults] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    fetchResults();
  }, [quizId]);

  const fetchResults = async () => {
    setLoading(true);
    try {
      const response = await quizAPI.getQuizResults(quizId);
      setQuizData({
        title: response.data.quiz_title,
        total_points: response.data.total_points,
        passing_score: response.data.passing_score
      });
      setResults(response.data.results);
      setStatistics(response.data.statistics);
    } catch (error) {
      console.error('Failed to fetch results:', error);
      toast.error('Failed to load quiz results');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    const headers = ['Student Name', 'Email', 'Attempt', 'Score', 'Percentage', 'Passed', 'Time Taken', 'Completed At'];
    const csvData = results.map(r => [
      r.student_name,
      r.student_email,
      r.attempt_number,
      `${r.earned_points}/${r.total_points}`,
      `${r.percentage.toFixed(1)}%`,
      r.passed ? 'Yes' : 'No',
      `${Math.floor(r.time_taken / 60)}:${(r.time_taken % 60).toString().padStart(2, '0')}`,
      new Date(r.completed_at).toLocaleString()
    ]);

    const csvContent = [
      headers.join(','),
      ...csvData.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quizData.title.replace(/\s+/g, '_')}_results.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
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
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate(`/courses/${courseId}`)}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <FiArrowLeft className="mr-2 h-4 w-4" />
            Back to Course
          </button>
          
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{quizData?.title}</h1>
              <p className="text-gray-600 mt-1">Quiz Results & Analytics</p>
            </div>
            
            <button
              onClick={exportToCSV}
              className="flex items-center px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
            >
              <FiDownload className="mr-2 h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Statistics Cards */}
        {statistics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Attempts</p>
                  <h3 className="text-3xl font-bold text-gray-900">{statistics.total_attempts}</h3>
                </div>
                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                  <FiUsers className="h-6 w-6 text-primary-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                {statistics.unique_students} unique students
              </p>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Average Score</p>
                  <h3 className="text-3xl font-bold text-gray-900">
                    {statistics.average_score.toFixed(1)}%
                  </h3>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <FiTrendingUp className="h-6 w-6 text-green-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Passing: {quizData?.passing_score}%
              </p>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Passing Rate</p>
                  <h3 className="text-3xl font-bold text-gray-900">
                    {statistics.passing_rate.toFixed(1)}%
                  </h3>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FiAward className="h-6 w-6 text-blue-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                {results.filter(r => r.passed).length} passed
              </p>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Score Range</p>
                  <h3 className="text-3xl font-bold text-gray-900">
                    {statistics.lowest_score.toFixed(0)}% - {statistics.highest_score.toFixed(0)}%
                  </h3>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <FiBarChart2 className="h-6 w-6 text-purple-600" />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Lowest / Highest
              </p>
            </div>
          </div>
        )}

        {/* Results Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Student Attempts</h2>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Student
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Attempt
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Score
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Result
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Time Taken
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Completed
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {results.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center">
                      <FiUsers className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No attempts yet</h3>
                      <p className="text-gray-600">Students haven't taken this quiz yet.</p>
                    </td>
                  </tr>
                ) : (
                  results.map((result, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                            <span className="text-primary-600 font-medium">
                              {result.student_name.charAt(0)}
                            </span>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {result.student_name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {result.student_email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                          Attempt #{result.attempt_number}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {result.earned_points}/{result.total_points}
                        </div>
                        <div className="text-xs text-gray-500">
                          {result.percentage.toFixed(1)}%
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          result.passed
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {result.passed ? 'Passed' : 'Failed'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {Math.floor(result.time_taken / 60)}:{(result.time_taken % 60).toString().padStart(2, '0')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(result.completed_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => {
                            setSelectedStudent(result);
                            setShowDetails(true);
                          }}
                          className="text-primary-600 hover:text-primary-900"
                        >
                          <FiEye className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Score Distribution Summary */}
        {results.length > 0 && (
          <div className="mt-8 bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Score Distribution</h3>
            <div className="space-y-4">
              {[
                { range: '90-100%', color: 'bg-green-500', count: results.filter(r => r.percentage >= 90).length },
                { range: '80-89%', color: 'bg-green-400', count: results.filter(r => r.percentage >= 80 && r.percentage < 90).length },
                { range: '70-79%', color: 'bg-yellow-500', count: results.filter(r => r.percentage >= 70 && r.percentage < 80).length },
                { range: '60-69%', color: 'bg-orange-500', count: results.filter(r => r.percentage >= 60 && r.percentage < 70).length },
                { range: 'Below 60%', color: 'bg-red-500', count: results.filter(r => r.percentage < 60).length }
              ].map((bucket, index) => (
                <div key={index} className="flex items-center">
                  <span className="w-20 text-sm text-gray-600">{bucket.range}</span>
                  <div className="flex-1 mx-4">
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div
                        className={`${bucket.color} h-3 rounded-full`}
                        style={{ width: `${(bucket.count / results.length) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    {bucket.count} students
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Student Attempt Details Modal */}
      {showDetails && selectedStudent && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-lg bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">
                    Attempt Details
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {selectedStudent.student_name} - Attempt #{selectedStudent.attempt_number}
                  </p>
                </div>
                <button
                  onClick={() => setShowDetails(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition"
                >
                  <FiX className="h-5 w-5 text-gray-500" />
                </button>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Score</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {selectedStudent.percentage.toFixed(1)}%
                    </p>
                    <p className="text-xs text-gray-500">
                      {selectedStudent.earned_points}/{selectedStudent.total_points} points
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Result</p>
                    <span className={`inline-flex px-2 py-1 text-sm font-semibold rounded-full ${
                      selectedStudent.passed
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {selectedStudent.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Time Taken</p>
                    <p className="font-medium text-gray-900">
                      {Math.floor(selectedStudent.time_taken / 60)} minutes {selectedStudent.time_taken % 60} seconds
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Completed</p>
                    <p className="font-medium text-gray-900">
                      {new Date(selectedStudent.completed_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowDetails(false)}
                  className="btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizResults;