import React, { useState } from 'react';
import { FiStar, FiMessageSquare, FiCheck } from 'react-icons/fi';
import toast from 'react-hot-toast';

const GradeSubmission = ({ submission, onGrade, onClose }) => {
  const [grade, setGrade] = useState(submission.grade || '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!grade || grade < 0 || grade > 100) {
      toast.error('Please enter a valid grade between 0 and 100');
      return;
    }
    
    setLoading(true);
    try {
      await onGrade(submission._id, { grade: parseInt(grade), feedback });
      toast.success('Submission graded successfully');
      onClose();
    } catch (error) {
      toast.error('Failed to grade submission');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-lg shadow-lg rounded-lg bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Grade Submission
          </h3>
          
          <div className="mb-4 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm font-medium text-gray-700">Student: {submission.student_name}</p>
            <p className="text-sm text-gray-600 mt-1">Assignment: {submission.assignment_title}</p>
            <a 
              href={submission.submission_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:text-primary-700 mt-2 inline-block"
            >
              View Submission
            </a>
          </div>
          
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Grade (0-100)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <FiStar className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="number"
                  className="input-field pl-10"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  min="0"
                  max="100"
                  required
                />
              </div>
            </div>
            
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Feedback
              </label>
              <div className="relative">
                <div className="absolute top-3 left-3 pointer-events-none">
                  <FiMessageSquare className="h-5 w-5 text-gray-400" />
                </div>
                <textarea
                  className="input-field pl-10"
                  rows="4"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Provide constructive feedback to the student..."
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary"
              >
                <FiCheck className="mr-2 h-4 w-4 inline" />
                {loading ? 'Grading...' : 'Submit Grade'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default GradeSubmission;