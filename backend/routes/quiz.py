from flask import Blueprint, request, jsonify
from middleware.auth_middleware import token_required, instructor_required, student_required
from controllers.quiz_controller import QuizController

quiz_bp = Blueprint('quiz', __name__, url_prefix='/api')

# ============ INSTRUCTOR QUIZ ROUTES ============

@quiz_bp.route('/instructor/courses/<course_id>/quizzes', methods=['POST'])
@token_required
@instructor_required
def create_quiz(course_id):
    """Create a new quiz for a course."""
    data = request.get_json()
    data['course_id'] = course_id
    return QuizController.create_quiz(data)

@quiz_bp.route('/instructor/courses/<course_id>/quizzes', methods=['GET'])
@token_required
@instructor_required
def get_course_quizzes(course_id):
    """Get all quizzes for a course."""
    return QuizController.get_course_quizzes(course_id)

@quiz_bp.route('/instructor/quizzes/<quiz_id>', methods=['GET'])
@token_required
@instructor_required
def get_quiz(quiz_id):
    """Get a single quiz with questions."""
    return QuizController.get_quiz(quiz_id)

@quiz_bp.route('/instructor/quizzes/<quiz_id>', methods=['PUT'])
@token_required
@instructor_required
def update_quiz(quiz_id):
    """Update a quiz."""
    data = request.get_json()
    return QuizController.update_quiz(quiz_id, data)

@quiz_bp.route('/instructor/quizzes/<quiz_id>', methods=['DELETE'])
@token_required
@instructor_required
def delete_quiz(quiz_id):
    """Delete a quiz."""
    return QuizController.delete_quiz(quiz_id)

@quiz_bp.route('/instructor/quizzes/<quiz_id>/publish', methods=['PATCH'])
@token_required
@instructor_required
def toggle_publish(quiz_id):
    """Publish or unpublish a quiz."""
    data = request.get_json()
    return QuizController.toggle_publish(quiz_id, data.get('publish'))

@quiz_bp.route('/instructor/quizzes/<quiz_id>/results', methods=['GET'])
@token_required
@instructor_required
def get_quiz_results(quiz_id):
    """Get all results for a quiz."""
    return QuizController.get_quiz_results(quiz_id)


# ============ STUDENT QUIZ ROUTES ============

@quiz_bp.route('/student/courses/<course_id>/quizzes', methods=['GET'])
@token_required
@student_required
def get_course_quizzes_student(course_id):
    """Get available quizzes for a student in a course."""
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return QuizController.get_student_quizzes(student_id, course_id)

@quiz_bp.route('/student/quizzes', methods=['GET'])
@token_required
@student_required
def get_all_quizzes_student():
    """Get all available quizzes for a student."""
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return QuizController.get_student_quizzes(student_id)

@quiz_bp.route('/student/quizzes/<quiz_id>/start', methods=['POST'])
@token_required
@student_required
def start_quiz(quiz_id):
    """Start a quiz attempt."""
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return QuizController.start_quiz(quiz_id, student_id)

@quiz_bp.route('/student/quizzes/<quiz_id>/submit', methods=['POST'])
@token_required
@student_required
def submit_quiz(quiz_id):
    """Submit quiz answers."""
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    data = request.get_json()
    return QuizController.submit_quiz(quiz_id, student_id, data)

@quiz_bp.route('/student/attempts/<attempt_id>', methods=['GET'])
@token_required
@student_required
def get_attempt_results(attempt_id):
    """Get results for a specific attempt."""
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return QuizController.get_attempt_results(attempt_id, student_id)
