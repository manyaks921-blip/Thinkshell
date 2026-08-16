import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { quizAPI } from '../../services/api';
import { 
  FiClock, 
  FiAlertCircle, 
  FiCheckCircle, 
  FiXCircle,
  FiHelpCircle,
  FiArrowLeft,
  FiArrowRight,
  FiSend
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const TakeQuiz = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [quiz, setQuiz] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [results, setResults] = useState(null);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    startQuiz();
  }, [quizId]);

  useEffect(() => {
    if (timeLeft !== null && timeLeft > 0 && !showResults) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            handleSubmitQuiz();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(timer);
    }
  }, [timeLeft, showResults]);

  const startQuiz = async () => {
    setLoading(true);
    try {
      const response = await quizAPI.startQuiz(quizId);
      setQuiz(response.data.quiz);
      setTimeLeft(response.data.quiz.time_limit * 60); // Convert to seconds
      
      // Initialize answers object
      const initialAnswers = {};
      response.data.quiz.questions.forEach((_, index) => {
        initialAnswers[index] = '';
      });
      setAnswers(initialAnswers);
    } catch (error) {
      console.error('Failed to start quiz:', error);
      toast.error(error.response?.data?.error || 'Failed to start quiz');
      navigate(-1);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionIndex, answer) => {
    setAnswers({
      ...answers,
      [questionIndex]: answer
    });
  };

  const handleSubmitQuiz = async () => {
    // Check if all questions are answered
    const unanswered = Object.values(answers).filter(a => !a).length;
    if (unanswered > 0 && !window.confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)) {
      return;
    }

    setSubmitting(true);
    try {
      // Format answers for submission
      const formattedAnswers = Object.entries(answers).map(([index, answer]) => ({
        question_index: parseInt(index),
        answer: answer
      }));

      const response = await quizAPI.submitQuiz(quizId, {
        answers: formattedAnswers,
        time_taken: (quiz.time_limit * 60) - timeLeft
      });

      setResults(response.data);
      setShowResults(true);
      toast.success('Quiz submitted successfully!');
    } catch (error) {
      console.error('Failed to submit quiz:', error);
      toast.error(error.response?.data?.error || 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    const answered = Object.values(answers).filter(a => a).length;
    return (answered / quiz?.questions?.length * 100) || 0;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (showResults && results) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            {/* Results Header */}
            <div className={`p-8 text-center ${
              results.passed ? 'bg-green-600' : 'bg-red-600'
            }`}>
              {results.passed ? (
                <FiCheckCircle className="mx-auto h-16 w-16 text-white mb-4" />
              ) : (
                <FiXCircle className="mx-auto h-16 w-16 text-white mb-4" />
              )}
              <h1 className="text-3xl font-bold text-white mb-2">
                {results.passed ? 'Congratulations!' : 'Keep Practicing!'}
              </h1>
              <p className="text-white text-lg opacity-90">
                You scored {results.score.toFixed(1)}% - {results.passed ? 'Passed' : 'Not Passed'}
              </p>
            </div>
            
            {/* Results Stats */}
            <div className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-gray-50 rounded-lg p-6 text-center">
                  <p className="text-sm text-gray-600 mb-2">Your Score</p>
                  <p className="text-3xl font-bold text-gray-900">{results.score.toFixed(1)}%</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-6 text-center">
                  <p className="text-sm text-gray-600 mb-2">Points Earned</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {results.earned_points}/{results.total_points}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-6 text-center">
                  <p className="text-sm text-gray-600 mb-2">Passing Score</p>
                  <p className="text-3xl font-bold text-gray-900">{results.passing_score}%</p>
                </div>
              </div>
              
              {/* Detailed Answers */}
              {results.answers && (
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 mb-4">Detailed Review</h2>
                  <div className="space-y-4">
                    {results.answers.map((answer, index) => (
                      <div
                        key={index}
                        className={`border rounded-lg p-4 ${
                          answer.is_correct
                            ? 'border-green-200 bg-green-50'
                            : 'border-red-200 bg-red-50'
                        }`}
                      >
                        <div className="flex items-start">
                          <div className="flex-shrink-0 mt-1">
                            {answer.is_correct ? (
                              <FiCheckCircle className="h-5 w-5 text-green-600" />
                            ) : (
                              <FiXCircle className="h-5 w-5 text-red-600" />
                            )}
                          </div>
                          <div className="ml-3 flex-1">
                            <p className="text-sm font-medium text-gray-900 mb-2">
                              Question {index + 1}: {answer.question_text}
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              <div>
                                <p className="text-gray-600">Your answer:</p>
                                <p className="font-medium text-gray-900">{answer.your_answer}</p>
                              </div>
                              {answer.correct_answer && (
                                <div>
                                  <p className="text-gray-600">Correct answer:</p>
                                  <p className="font-medium text-gray-900">{answer.correct_answer}</p>
                                </div>
                              )}
                            </div>
                            <div className="mt-2 flex items-center justify-between">
                              <span className="text-sm text-gray-600">
                                Points: {answer.points_earned}/{answer.points_possible}
                              </span>
                              {answer.explanation && (
                                <span className="text-sm text-gray-600">
                                  {answer.explanation}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => navigate(-1)}
                  className="btn-primary"
                >
                  Back to Course
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">Quiz not available</p>
      </div>
    );
  }

  const currentQ = quiz.questions[currentQuestion];
  const progress = getProgressPercentage();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Timer Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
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
                <h1 className="text-lg font-semibold text-gray-900">{quiz.title}</h1>
                <p className="text-sm text-gray-600">{quiz.description}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-6">
              {/* Timer */}
              <div className="flex items-center space-x-2">
                <FiClock className="h-5 w-5 text-gray-500" />
                <span className={`font-mono text-lg ${
                  timeLeft < 300 ? 'text-red-600 font-bold' : 'text-gray-700'
                }`}>
                  {formatTime(timeLeft)}
                </span>
              </div>
              
              {/* Progress */}
              <div className="flex items-center space-x-2">
                <div className="w-32 bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <span className="text-sm text-gray-600">
                  {Object.values(answers).filter(a => a).length}/{quiz.questions.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quiz Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-sm p-8">
          {/* Question Number */}
          <div className="mb-6">
            <span className="text-sm text-gray-500">
              Question {currentQuestion + 1} of {quiz.questions.length}
            </span>
            <div className="w-full bg-gray-200 rounded-full h-1 mt-2">
              <div
                className="bg-primary-600 h-1 rounded-full transition-all duration-300"
                style={{ width: `${((currentQuestion + 1) / quiz.questions.length) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* Question */}
          <div className="mb-8">
            <h2 className="text-xl font-medium text-gray-900 mb-2">
              {currentQ.question_text}
            </h2>
            <p className="text-sm text-gray-500">
              {currentQ.points} {currentQ.points === 1 ? 'point' : 'points'}
            </p>
          </div>

          {/* Answer Options */}
          <div className="space-y-4 mb-8">
            {currentQ.question_type === 'multiple_choice' && currentQ.options.map((option, index) => (
              <label
                key={index}
                onClick={() => handleAnswerChange(currentQuestion, option)}
                className={`block p-4 border rounded-lg cursor-pointer transition ${
                  answers[currentQuestion] === option
                    ? 'border-primary-600 bg-primary-50'
                    : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                    <span className={`text-sm font-medium ${
                      answers[currentQuestion] === option
                        ? 'text-primary-600'
                        : 'text-gray-500'
                    }`}>
                      {String.fromCharCode(65 + index)}.
                    </span>
                  </div>
                  <div className="ml-3 flex-1">
                    <span className={`text-sm ${
                      answers[currentQuestion] === option
                        ? 'font-medium text-gray-900'
                        : 'text-gray-700'
                    }`}>
                      {option}
                    </span>
                  </div>
                  <div className="flex-shrink-0 ml-3">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      answers[currentQuestion] === option
                        ? 'border-primary-600 bg-primary-600'
                        : 'border-gray-300'
                    }`}>
                      {answers[currentQuestion] === option && (
                        <div className="w-2 h-2 rounded-full bg-white"></div>
                      )}
                    </div>
                  </div>
                </div>
              </label>
            ))}

            {currentQ.question_type === 'true_false' && (
              <div className="grid grid-cols-2 gap-4">
                {['True', 'False'].map((option) => (
                  <label
                    key={option}
                    onClick={() => handleAnswerChange(currentQuestion, option)}
                    className={`block p-4 border rounded-lg cursor-pointer transition text-center ${
                      answers[currentQuestion] === option
                        ? 'border-primary-600 bg-primary-50'
                        : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-center space-x-3">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        answers[currentQuestion] === option
                          ? 'border-primary-600 bg-primary-600'
                          : 'border-gray-300'
                      }`}>
                        {answers[currentQuestion] === option && (
                          <div className="w-2 h-2 rounded-full bg-white"></div>
                        )}
                      </div>
                      <span className={`text-sm ${
                        answers[currentQuestion] === option
                          ? 'font-medium text-gray-900'
                          : 'text-gray-700'
                      }`}>
                        {option}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {currentQ.question_type === 'short_answer' && (
              <div>
                <textarea
                  className="input-field"
                  rows="4"
                  value={answers[currentQuestion] || ''}
                  onChange={(e) => handleAnswerChange(currentQuestion, e.target.value)}
                  placeholder="Type your answer here..."
                />
                <p className="mt-2 text-xs text-gray-500">
                  Write your answer in the text box above.
                </p>
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-6 border-t border-gray-200">
            <button
              onClick={() => setCurrentQuestion(prev => Math.max(0, prev - 1))}
              disabled={currentQuestion === 0}
              className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiArrowLeft className="mr-2 h-4 w-4" />
              Previous
            </button>
            
            <div className="flex items-center space-x-4">
              <button
                onClick={() => {
                  if (currentQuestion < quiz.questions.length - 1) {
                    setCurrentQuestion(prev => prev + 1);
                  } else {
                    handleSubmitQuiz();
                  }
                }}
                disabled={submitting}
                className="flex items-center px-6 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {currentQuestion === quiz.questions.length - 1 ? (
                  <>
                    <FiSend className="mr-2 h-4 w-4" />
                    {submitting ? 'Submitting...' : 'Submit Quiz'}
                  </>
                ) : (
                  <>
                    Next
                    <FiArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Question Navigator */}
        <div className="mt-6 bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-sm font-medium text-gray-700 mb-4">Question Navigator</h3>
          <div className="flex flex-wrap gap-2">
            {quiz.questions.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentQuestion(index)}
                className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-medium transition ${
                  currentQuestion === index
                    ? 'bg-primary-600 text-white'
                    : answers[index]
                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TakeQuiz;
