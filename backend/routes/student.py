from flask import Blueprint, request, jsonify
from middleware.auth_middleware import token_required, student_required
from controllers.student_controller import StudentController

student_bp = Blueprint('student', __name__, url_prefix='/api/student')

@student_bp.route('/courses', methods=['GET'])
@token_required
@student_required
def get_available_courses():
    return StudentController.get_available_courses()

@student_bp.route('/courses/<course_id>/enroll', methods=['POST'])
@token_required
@student_required
def enroll_course(course_id):
    # Safe retrieval of ID for SQLite/SQLAlchemy
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.enroll_course(course_id, student_id)

@student_bp.route('/courses/<course_id>/enroll', methods=['DELETE'])
@token_required
@student_required
def unenroll_course(course_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.unenroll_course(course_id, student_id)

@student_bp.route('/courses/<course_id>/feedback', methods=['POST'])
@token_required
@student_required
def submit_course_feedback(course_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    data = request.get_json() or {}
    return StudentController.submit_course_feedback(course_id, student_id, data)

@student_bp.route('/my-courses', methods=['GET'])
@token_required
@student_required
def get_my_courses():
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.get_my_courses(student_id)

@student_bp.route('/courses/<course_id>/content', methods=['GET'])
@token_required
@student_required
def get_course_content(course_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.get_course_content(course_id, student_id)

@student_bp.route('/courses/<course_id>/assignments', methods=['GET'])
@token_required
@student_required
def get_assignments(course_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.get_assignments(course_id, student_id)

@student_bp.route('/courses/<course_id>/quizzes', methods=['GET'])
@token_required
@student_required
def get_quizzes(course_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.get_quizzes(course_id, student_id)

@student_bp.route('/assignments/<assignment_id>/submit', methods=['POST'])
@token_required
@student_required
def submit_assignment(assignment_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    data = request.get_json()
    return StudentController.submit_assignment(assignment_id, student_id, data)

@student_bp.route('/progress', methods=['GET'])
@token_required
@student_required
def get_progress():
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.get_progress(student_id)

@student_bp.route('/content/<content_id>/mark-complete', methods=['POST'])
@token_required
@student_required
def mark_content_complete(content_id):
    student_id = request.current_user.get('id') or request.current_user.get('_id')
    return StudentController.mark_content_complete(content_id, student_id)
