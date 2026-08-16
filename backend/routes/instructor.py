from flask import Blueprint, request, jsonify
from middleware.auth_middleware import token_required, instructor_required
from controllers.instructor_controller import InstructorController

instructor_bp = Blueprint('instructor', __name__, url_prefix='/api/instructor')

# ============ COURSE MANAGEMENT ============
@instructor_bp.route('/courses', methods=['POST'])
@token_required
@instructor_required
def create_course():
    data = request.get_json()
    data['instructor_id'] = request.current_user.get('id') or request.current_user.get('_id')
    return InstructorController.create_course(data)

@instructor_bp.route('/courses', methods=['GET'])
@token_required
@instructor_required
def get_courses():
    instructor_id = request.current_user.get('id') or request.current_user.get('_id')
    return InstructorController.get_courses(instructor_id)

@instructor_bp.route('/courses/<course_id>', methods=['GET'])
@token_required
@instructor_required
def get_course(course_id):
    return InstructorController.get_course(course_id)

@instructor_bp.route('/courses/<course_id>', methods=['PUT'])
@token_required
@instructor_required
def update_course(course_id):
    data = request.get_json()
    return InstructorController.update_course(course_id, data)

@instructor_bp.route('/courses/<course_id>', methods=['DELETE'])
@token_required
@instructor_required
def delete_course(course_id):
    return InstructorController.delete_course(course_id)

@instructor_bp.route('/courses/<course_id>/publish', methods=['PATCH'])
@token_required
@instructor_required
def toggle_publish(course_id):
    data = request.get_json()
    return InstructorController.toggle_publish(course_id, data.get('publish'))

# ============ CONTENT MANAGEMENT ============
@instructor_bp.route('/courses/<course_id>/contents', methods=['GET'])
@token_required
@instructor_required
def get_course_contents(course_id):
    return InstructorController.get_course_contents(course_id)

@instructor_bp.route('/courses/<course_id>/content', methods=['POST'])
@token_required
@instructor_required
def add_content(course_id):
    data = request.get_json()
    data['course_id'] = course_id
    return InstructorController.add_content(data)

@instructor_bp.route('/content/<content_id>', methods=['PUT'])
@token_required
@instructor_required
def update_content(content_id):
    data = request.get_json()
    return InstructorController.update_content(content_id, data)

@instructor_bp.route('/content/<content_id>', methods=['DELETE'])
@token_required
@instructor_required
def delete_content(content_id):
    return InstructorController.delete_content(content_id)

# ============ ASSIGNMENT MANAGEMENT ============
@instructor_bp.route('/courses/<course_id>/assignments', methods=['GET'])
@token_required
@instructor_required
def get_course_assignments(course_id):
    return InstructorController.get_course_assignments(course_id)

@instructor_bp.route('/courses/<course_id>/assignments', methods=['POST'])
@token_required
@instructor_required
def create_assignment(course_id):
    data = request.get_json()
    data['course_id'] = course_id
    return InstructorController.create_assignment(data)

@instructor_bp.route('/assignments/<assignment_id>', methods=['PUT'])
@token_required
@instructor_required
def update_assignment(assignment_id):
    data = request.get_json()
    return InstructorController.update_assignment(assignment_id, data)

@instructor_bp.route('/assignments/<assignment_id>', methods=['DELETE'])
@token_required
@instructor_required
def delete_assignment(assignment_id):
    return InstructorController.delete_assignment(assignment_id)

@instructor_bp.route('/assignments/<assignment_id>/submissions', methods=['GET'])
@token_required
@instructor_required
def get_assignment_submissions(assignment_id):
    return InstructorController.get_assignment_submissions(assignment_id)

# ============ STUDENT & GRADING MANAGEMENT ============
@instructor_bp.route('/courses/<course_id>/students', methods=['GET'])
@token_required
@instructor_required
def get_enrolled_students(course_id):
    return InstructorController.get_enrolled_students(course_id)

@instructor_bp.route('/courses/<course_id>/progress', methods=['GET'])
@token_required
@instructor_required
def get_course_progress(course_id):
    return InstructorController.get_course_progress(course_id)

@instructor_bp.route('/courses/<course_id>/feedback', methods=['GET'])
@token_required
@instructor_required
def get_course_feedback(course_id):
    instructor_id = request.current_user.get('id') or request.current_user.get('_id')
    return InstructorController.get_course_feedback(course_id, instructor_id)

@instructor_bp.route('/submissions/<submission_id>/grade', methods=['PUT'])
@token_required
@instructor_required
def grade_submission(submission_id):
    data = request.get_json()
    return InstructorController.grade_submission(submission_id, data)