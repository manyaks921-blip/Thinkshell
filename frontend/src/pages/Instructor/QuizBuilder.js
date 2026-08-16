import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { quizAPI } from '../../services/api';
import { 
  FiPlus, 
  FiTrash2, 
  FiEdit2, 
  FiSave, 
  FiX, 
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiAward,
  FiCalendar,
  FiToggleLeft,
  FiToggleRight,
  FiHelpCircle,
  FiCheckCircle,
  FiList,
  FiType,
  FiCheckSquare
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const QuizBuilder = () => {
  const { courseId, quizId } = useParams();
  const navigate = useNavigate();
  const { user, isInstructor, isAdmin } = useAuth();
  const role = (user?.role || '').toString().trim().toLowerCase();
  const canManageQuizzes =
    isInstructor ||
    isAdmin ||
    ['teacher', 'faculty', 'lecturer', 'administrator', 'superadmin', 'super_admin', 'root'].includes(role);
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [quiz, setQuiz] = useState({
    title: '',
    description: '',
    time_limit: 30,
    attempts_allowed: 1,
    passing_score: 70,
    shuffle_questions: false,
    show_answers: true,
    due_date: '',
    is_published: false,
    questions: []
  });

  useEffect(() => {
    if (!canManageQuizzes) {
      toast.error('Only instructors/admins can manage quizzes');
      navigate('/courses', { replace: true });
      return;
    }

    console.log('QuizBuilder mounted with:', { courseId, quizId });
    
    // Only fetch if we have a valid quizId (editing mode)
    if (quizId && quizId !== 'undefined' && quizId !== 'create') {
      setIsEditing(true);
      fetchQuiz();
    } else {
      setIsEditing(false);
    }
  }, [quizId, courseId, canManageQuizzes, navigate]);

  const fetchQuiz = async () => {
    if (!quizId || quizId === 'undefined' || quizId === 'create') {
      console.log('No valid quizId to fetch');
      return;
    }

    setLoading(true);
    try {
      console.log('Fetching quiz with ID:', quizId);
      const response = await quizAPI.getQuiz(quizId);
      console.log('Quiz data received:', response.data);
      
      const quizData = response.data.quiz;
      quizData.id = quizData.id || quizData._id;
      
      // Format due date for input if it exists
      if (quizData.due_date) {
        try {
          quizData.due_date = new Date(quizData.due_date).toISOString().split('T')[0];
        } catch (e) {
          console.error('Error formatting date:', e);
          quizData.due_date = '';
        }
      } else {
        quizData.due_date = '';
      }
      
      setQuiz(quizData);
    } catch (error) {
      console.error('Failed to fetch quiz:', error);
      const status = error.response?.status;
      const backendError = error.response?.data?.error;
      if (status === 403) {
        toast.error(backendError || 'You do not have permission to access this quiz');
      } else if (status === 404) {
        toast.error('Quiz not found');
      } else if (status === 401) {
        toast.error('Please login again');
      } else {
        toast.error(backendError || 'Failed to load quiz');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuizChange = (e) => {
    const { name, value, type, checked } = e.target;
    const numericFields = ['time_limit', 'attempts_allowed', 'passing_score'];
    const normalizedValue = numericFields.includes(name)
      ? (value === '' ? '' : parseInt(value, 10))
      : value;
    setQuiz({
      ...quiz,
      [name]: type === 'checkbox' ? checked : normalizedValue
    });
  };

  const validateQuiz = () => {
    if (!quiz.title.trim()) {
      toast.error('Quiz title is required');
      return false;
    }

    if (quiz.questions.length === 0) {
      toast.error('Add at least one question');
      return false;
    }

    // Validate each question has correct answer
    for (let i = 0; i < quiz.questions.length; i++) {
      const q = quiz.questions[i];
      if (!q.correct_answer) {
        toast.error(`Question ${i + 1} does not have a correct answer selected`);
        return false;
      }
    }

    return true;
  };

  const handleSaveQuiz = async () => {
    if (!validateQuiz()) {
      return;
    }

    setSaving(true);
    try {
      console.log('Saving quiz for course:', courseId);
      
      // Prepare quiz data - remove empty due_date to avoid backend error
      const quizData = { ...quiz };
      if (!quizData.due_date || quizData.due_date === '') {
        delete quizData.due_date; // Remove empty date to avoid backend error
      }
      
      console.log('Quiz data being sent:', quizData);
      
      let response;
      if (isEditing && quizId && quizId !== 'undefined') {
        console.log('Updating existing quiz:', quizId);
        response = await quizAPI.updateQuiz(quizId, quizData);
        toast.success('Quiz updated successfully');
      } else {
        console.log('Creating new quiz for course:', courseId);
        response = await quizAPI.createQuiz(courseId, quizData);
        toast.success('Quiz created successfully');
        
        // Navigate to edit page for the new quiz
        if (response.data && response.data.quiz && response.data.quiz.id) {
          navigate(`/courses/${courseId}/quizzes/${response.data.quiz.id}/edit`);
        }
      }
    } catch (error) {
      console.error('Failed to save quiz:', error);
      console.error('Error response:', error.response?.data);
      
      if (error.response?.status === 404) {
        toast.error('Course not found. Please make sure the course exists.');
      } else if (error.response?.status === 401) {
        toast.error('You are not authorized to create quizzes for this course');
      } else if (error.response?.status === 403) {
        toast.error('You do not have permission to modify this course');
      } else {
        toast.error(error.response?.data?.error || 'Failed to save quiz');
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePublishToggle = async () => {
    const currentQuizId = quiz.id || quiz._id;
    if (!currentQuizId) {
      toast.error('Please save the quiz first');
      return;
    }

    try {
      await quizAPI.togglePublish(currentQuizId, !quiz.is_published);
      setQuiz({ ...quiz, is_published: !quiz.is_published });
      toast.success(`Quiz ${!quiz.is_published ? 'published' : 'unpublished'}`);
    } catch (error) {
      toast.error('Failed to update quiz status');
    }
  };

  const handleDeleteQuiz = async () => {
    const currentQuizId = quiz.id || quiz._id || quizId;
    if (!currentQuizId) {
      toast.error('Quiz not found');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this quiz? This action cannot be undone.')) {
      return;
    }

    try {
      await quizAPI.deleteQuiz(currentQuizId);
      toast.success('Quiz deleted successfully');
      navigate(`/courses/${courseId}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete quiz');
    }
  };

  // Question Management
  const [expandedQuestions, setExpandedQuestions] = useState({});
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [questionForm, setQuestionForm] = useState({
    question_text: '',
    question_type: 'multiple_choice',
    points: 1,
    options: ['', ''],
    correct_answer: '',
    explanation: ''
  });

  const handleAddQuestion = () => {
    setEditingQuestion(null);
    setQuestionForm({
      question_text: '',
      question_type: 'multiple_choice',
      points: 1,
      options: ['', ''],
      correct_answer: '',
      explanation: ''
    });
    setShowQuestionModal(true);
  };

  const handleEditQuestion = (index) => {
    const question = quiz.questions[index];
    setEditingQuestion(index);
    setQuestionForm({
      question_text: question.question_text,
      question_type: question.question_type,
      points: question.points,
      options: question.options || ['', ''],
      correct_answer: question.correct_answer || '',
      explanation: question.explanation || ''
    });
    setShowQuestionModal(true);
  };

  const handleDeleteQuestion = (index) => {
    if (window.confirm('Are you sure you want to delete this question?')) {
      const updatedQuestions = quiz.questions.filter((_, i) => i !== index);
      setQuiz({ ...quiz, questions: updatedQuestions });
      toast.success('Question deleted');
    }
  };

  const handleQuestionSubmit = () => {
    if (!questionForm.question_text.trim()) {
      toast.error('Question text is required');
      return;
    }

    if (questionForm.question_type === 'multiple_choice') {
      const validOptions = questionForm.options.filter(opt => opt.trim() !== '');
      if (validOptions.length < 2) {
        toast.error('Add at least 2 answer options');
        return;
      }
      questionForm.options = validOptions;
      
      if (!questionForm.correct_answer) {
        toast.error('Select the correct answer');
        return;
      }
    }

    if (questionForm.question_type === 'true_false') {
      questionForm.options = ['True', 'False'];
      if (!questionForm.correct_answer) {
        toast.error('Select the correct answer (True/False)');
        return;
      }
    }

    if (questionForm.question_type === 'short_answer') {
      if (!questionForm.correct_answer.trim()) {
        toast.error('Enter the correct answer');
        return;
      }
    }

    const updatedQuestions = [...quiz.questions];
    if (editingQuestion !== null) {
      updatedQuestions[editingQuestion] = questionForm;
      toast.success('Question updated');
    } else {
      updatedQuestions.push(questionForm);
      toast.success('Question added');
    }

    setQuiz({ ...quiz, questions: updatedQuestions });
    setShowQuestionModal(false);
  };

  const handleAddOption = () => {
    setQuestionForm({
      ...questionForm,
      options: [...questionForm.options, '']
    });
  };

  const handleRemoveOption = (index) => {
    if (questionForm.options.length > 2) {
      const newOptions = questionForm.options.filter((_, i) => i !== index);
      setQuestionForm({ ...questionForm, options: newOptions });
      
      if (questionForm.correct_answer === questionForm.options[index]) {
        setQuestionForm({ ...questionForm, correct_answer: '' });
      }
    }
  };

  const handleOptionChange = (index, value) => {
    const newOptions = [...questionForm.options];
    newOptions[index] = value;
    setQuestionForm({ ...questionForm, options: newOptions });
  };

  const toggleQuestion = (index) => {
    setExpandedQuestions({
      ...expandedQuestions,
      [index]: !expandedQuestions[index]
    });
  };

  const getTotalPoints = () => {
    return quiz.questions.reduce((sum, q) => sum + (q.points || 1), 0);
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
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center space-x-4 mb-4">
                <h1 className="text-2xl font-bold text-gray-900">
                  {isEditing ? 'Edit Quiz' : 'Create New Quiz'}
                </h1>
                {(quiz.id || quiz._id) && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handlePublishToggle}
                      className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium ${
                        quiz.is_published
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                      }`}
                    >
                      {quiz.is_published ? (
                        <FiToggleRight className="mr-2 h-5 w-5" />
                      ) : (
                        <FiToggleLeft className="mr-2 h-5 w-5" />
                      )}
                      {quiz.is_published ? 'Published' : 'Draft'}
                    </button>
                    <button
                      onClick={handleDeleteQuiz}
                      className="flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-red-100 text-red-700 hover:bg-red-200"
                    >
                      <FiTrash2 className="mr-2 h-4 w-4" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quiz Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={quiz.title}
                    onChange={handleQuizChange}
                    className="input-field"
                    placeholder="e.g., Module 1 Assessment"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    name="due_date"
                    value={quiz.due_date}
                    onChange={handleQuizChange}
                    className="input-field"
                  />
                  <p className="mt-1 text-xs text-gray-500">Leave empty if no due date</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Time Limit (minutes)
                  </label>
                  <input
                    type="number"
                    name="time_limit"
                    value={quiz.time_limit}
                    onChange={handleQuizChange}
                    className="input-field"
                    min="1"
                    max="180"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Attempts Allowed
                  </label>
                  <select
                    name="attempts_allowed"
                    value={quiz.attempts_allowed}
                    onChange={handleQuizChange}
                    className="input-field"
                  >
                    <option value="1">1 attempt</option>
                    <option value="2">2 attempts</option>
                    <option value="3">3 attempts</option>
                    <option value="5">5 attempts</option>
                    <option value="999">Unlimited</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Passing Score (%)
                  </label>
                  <input
                    type="number"
                    name="passing_score"
                    value={quiz.passing_score}
                    onChange={handleQuizChange}
                    className="input-field"
                    min="0"
                    max="100"
                  />
                </div>
                
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={quiz.description}
                    onChange={handleQuizChange}
                    className="input-field"
                    rows="3"
                    placeholder="Provide instructions or information about this quiz..."
                  />
                </div>
                
                <div className="col-span-2">
                  <div className="flex items-center space-x-6">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        name="shuffle_questions"
                        checked={quiz.shuffle_questions}
                        onChange={handleQuizChange}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-700">
                        Shuffle questions
                      </span>
                    </label>
                    
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        name="show_answers"
                        checked={quiz.show_answers}
                        onChange={handleQuizChange}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-700">
                        Show answers after submission
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="ml-6 flex flex-col space-y-3">
              <button
                onClick={handleSaveQuiz}
                disabled={saving}
                className="btn-primary"
              >
                <FiSave className="mr-2 h-4 w-4 inline" />
                {saving ? 'Saving...' : 'Save Quiz'}
              </button>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-600">
                  <div className="flex justify-between mb-1">
                    <span>Questions:</span>
                    <span className="font-semibold">{quiz.questions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total Points:</span>
                    <span className="font-semibold">{getTotalPoints()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Questions Section */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-primary-600 to-primary-700 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-white flex items-center">
              <FiList className="mr-2 h-5 w-5" />
              Questions
            </h2>
            <button
              onClick={handleAddQuestion}
              className="flex items-center px-4 py-2 bg-white text-primary-600 rounded-lg hover:bg-gray-100 transition"
            >
              <FiPlus className="mr-2 h-4 w-4" />
              Add Question
            </button>
          </div>
          
          <div className="p-6">
            {quiz.questions.length === 0 ? (
              <div className="text-center py-12">
                <FiHelpCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Questions Yet</h3>
                <p className="text-gray-600 mb-4">
                  Start building your quiz by adding your first question.
                </p>
                <button
                  onClick={handleAddQuestion}
                  className="btn-primary"
                >
                  <FiPlus className="mr-2 h-4 w-4 inline" />
                  Add Your First Question
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {quiz.questions.map((question, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-lg overflow-hidden"
                  >
                    <div
                      className="px-6 py-4 bg-gray-50 flex justify-between items-center cursor-pointer"
                      onClick={() => toggleQuestion(index)}
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <span className="flex-shrink-0 w-6 h-6 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-sm font-medium">
                            {index + 1}
                          </span>
                          <h3 className="font-medium text-gray-900">
                            {question.question_text || 'Untitled Question'}
                          </h3>
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                            {question.points} {question.points === 1 ? 'point' : 'points'}
                          </span>
                          <span className="px-2 py-1 bg-gray-200 text-gray-700 rounded-full text-xs font-medium">
                            {question.question_type === 'multiple_choice' ? 'Multiple Choice' :
                             question.question_type === 'true_false' ? 'True/False' : 'Short Answer'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditQuestion(index);
                          }}
                          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                        >
                          <FiEdit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteQuestion(index);
                          }}
                          className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        >
                          <FiTrash2 className="h-4 w-4" />
                        </button>
                        {expandedQuestions[index] ? (
                          <FiChevronUp className="h-5 w-5 text-gray-500" />
                        ) : (
                          <FiChevronDown className="h-5 w-5 text-gray-500" />
                        )}
                      </div>
                    </div>
                    
                    {expandedQuestions[index] && (
                      <div className="px-6 py-4 border-t border-gray-200">
                        <div className="space-y-3">
                          {question.question_type === 'multiple_choice' && (
                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-2">Options:</p>
                              <div className="space-y-2">
                                {question.options.map((option, optIndex) => (
                                  <div key={optIndex} className="flex items-center">
                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2 ${
                                      option === question.correct_answer
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-gray-100 text-gray-600'
                                    }`}>
                                      {String.fromCharCode(65 + optIndex)}
                                    </span>
                                    <span className={option === question.correct_answer ? 'font-medium' : ''}>
                                      {option}
                                    </span>
                                    {option === question.correct_answer && (
                                      <FiCheckCircle className="ml-2 h-4 w-4 text-green-600" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {question.question_type === 'true_false' && (
                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-2">Correct Answer:</p>
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                question.correct_answer === 'True'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-red-100 text-red-700'
                              }`}>
                                {question.correct_answer}
                              </span>
                            </div>
                          )}
                          
                          {question.question_type === 'short_answer' && (
                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-2">Correct Answer:</p>
                              <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                                {question.correct_answer}
                              </span>
                            </div>
                          )}
                          
                          {question.explanation && (
                            <div className="mt-3 pt-3 border-t border-gray-200">
                              <p className="text-sm font-medium text-gray-700 mb-1">Explanation:</p>
                              <p className="text-sm text-gray-600">{question.explanation}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Question Modal */}
      {showQuestionModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-3xl shadow-lg rounded-lg bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-medium text-gray-900">
                  {editingQuestion !== null ? 'Edit Question' : 'Add New Question'}
                </h3>
                <button
                  onClick={() => setShowQuestionModal(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition"
                >
                  <FiX className="h-5 w-5 text-gray-500" />
                </button>
              </div>
              
              <div className="space-y-6">
                {/* Question Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question Type
                  </label>
                  <select
                    className="input-field"
                    value={questionForm.question_type}
                    onChange={(e) => {
                      const type = e.target.value;
                      setQuestionForm({
                        ...questionForm,
                        question_type: type,
                        options: type === 'multiple_choice' ? ['', ''] : 
                                type === 'true_false' ? ['True', 'False'] : [],
                        correct_answer: ''
                      });
                    }}
                  >
                    <option value="multiple_choice">Multiple Choice</option>
                    <option value="true_false">True/False</option>
                    <option value="short_answer">Short Answer</option>
                  </select>
                </div>
                
                {/* Question Text */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question Text
                  </label>
                  <textarea
                    className="input-field"
                    rows="3"
                    value={questionForm.question_text}
                    onChange={(e) => setQuestionForm({...questionForm, question_text: e.target.value})}
                    placeholder="Enter your question here..."
                  />
                </div>
                
                {/* Points */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Points
                  </label>
                  <input
                    type="number"
                    className="input-field max-w-xs"
                    value={questionForm.points}
                    onChange={(e) => setQuestionForm({...questionForm, points: parseInt(e.target.value) || 1})}
                    min="1"
                    max="100"
                  />
                </div>
                
                {/* Multiple Choice Options */}
                {questionForm.question_type === 'multiple_choice' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Answer Options
                    </label>
                    <div className="space-y-3">
                      {questionForm.options.map((option, index) => (
                        <div key={index} className="flex items-center space-x-3">
                          <span className="flex-shrink-0 w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-sm font-medium text-gray-600">
                            {String.fromCharCode(65 + index)}
                          </span>
                          <input
                            type="text"
                            className="input-field flex-1"
                            value={option}
                            onChange={(e) => handleOptionChange(index, e.target.value)}
                            placeholder={`Option ${String.fromCharCode(65 + index)}`}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveOption(index)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            disabled={questionForm.options.length <= 2}
                          >
                            <FiTrash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                      
                      <button
                        type="button"
                        onClick={handleAddOption}
                        className="flex items-center px-4 py-2 text-sm text-primary-600 hover:text-primary-700 border border-primary-200 rounded-lg hover:bg-primary-50 transition"
                      >
                        <FiPlus className="mr-2 h-4 w-4" />
                        Add Option
                      </button>
                    </div>
                    
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Correct Answer
                      </label>
                      <select
                        className="input-field"
                        value={questionForm.correct_answer}
                        onChange={(e) => setQuestionForm({...questionForm, correct_answer: e.target.value})}
                      >
                        <option value="">Select the correct answer</option>
                        {questionForm.options.filter(opt => opt.trim() !== '').map((opt, idx) => (
                          <option key={idx} value={opt}>
                            {String.fromCharCode(65 + idx)}. {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                
                {/* True/False */}
                {questionForm.question_type === 'true_false' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Correct Answer
                    </label>
                    <div className="flex space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="correct_answer"
                          value="True"
                          checked={questionForm.correct_answer === 'True'}
                          onChange={(e) => setQuestionForm({...questionForm, correct_answer: e.target.value})}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                        />
                        <span className="ml-2 text-sm text-gray-700">True</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="correct_answer"
                          value="False"
                          checked={questionForm.correct_answer === 'False'}
                          onChange={(e) => setQuestionForm({...questionForm, correct_answer: e.target.value})}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                        />
                        <span className="ml-2 text-sm text-gray-700">False</span>
                      </label>
                    </div>
                  </div>
                )}
                
                {/* Short Answer */}
                {questionForm.question_type === 'short_answer' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Correct Answer
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      value={questionForm.correct_answer}
                      onChange={(e) => setQuestionForm({...questionForm, correct_answer: e.target.value})}
                      placeholder="Enter the exact correct answer"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Comparison is case-insensitive and ignores extra spaces.
                    </p>
                  </div>
                )}
                
                {/* Explanation */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Explanation (Optional)
                  </label>
                  <textarea
                    className="input-field"
                    rows="2"
                    value={questionForm.explanation}
                    onChange={(e) => setQuestionForm({...questionForm, explanation: e.target.value})}
                    placeholder="Explain why this answer is correct..."
                  />
                </div>
              </div>
              
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowQuestionModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleQuestionSubmit}
                  className="btn-primary"
                >
                  {editingQuestion !== null ? 'Update Question' : 'Add Question'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizBuilder;
