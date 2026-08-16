from flask import Blueprint, jsonify
from config.config import Config
from utils.db_errors import is_db_unavailable_error
from extensions import db
from models.course import Course
from models.user import User
from models.content import Content

courses_bp = Blueprint('courses', __name__, url_prefix='/api/courses')

def _resolve_instructor_name(instructor_id):
    """Resolve instructor name using SQLAlchemy."""
    if instructor_id is None:
        return 'Unknown'
    
    try:
        # Convert to int if necessary, depending on how your model stores it
        id_val = int(instructor_id) if not str(instructor_id).startswith('offline') else instructor_id
        instructor = User.query.get(id_val)
        if instructor:
            return getattr(instructor, 'full_name', 'Unknown') or getattr(instructor, 'name', 'Unknown')
    except Exception:
        pass
    
    return 'Unknown'

@courses_bp.route('/', methods=['GET'])
def get_all_courses():
    """Get all published courses (public)."""
    try:
        # Query all published courses using SQLAlchemy
        courses_objs = Course.query.filter_by(is_published=True).all()
        
        courses_list = []
        for course in courses_objs:
            # Convert model to dict
            course_data = course.to_dict() if hasattr(course, 'to_dict') else {
                '_id': str(course.id),
                'id': str(course.id),
                'title': course.title,
                'description': course.description,
                'instructor_id': str(course.instructor_id),
                'category': getattr(course, 'category', 'General'),
                'difficulty': getattr(course, 'difficulty', 'Beginner'),
                'is_published': course.is_published
            }
            
            # Add instructor name
            course_data['instructor_name'] = _resolve_instructor_name(course.instructor_id)
            courses_list.append(course_data)
        
        return jsonify({'courses': courses_list}), 200
        
    except Exception as e:
        if is_db_unavailable_error(e):
            return jsonify({'courses': []}), 200
        return jsonify({'error': str(e)}), 500

@courses_bp.route('/<course_id>', methods=['GET'])
def get_course(course_id):
    """Get course by ID."""
    try:
        # Standard SQLAlchemy get by primary key
        try:
            target_id = int(course_id)
        except ValueError:
            target_id = course_id

        course = Course.query.get(target_id)
        
        if not course:
            return jsonify({'error': 'Course not found'}), 404
        
        # Convert model to dict
        course_data = course.to_dict() if hasattr(course, 'to_dict') else {
            '_id': str(course.id),
            'id': str(course.id),
            'title': course.title,
            'description': course.description,
            'instructor_id': str(course.instructor_id),
            'category': getattr(course, 'category', 'General'),
            'difficulty': getattr(course, 'difficulty', 'Beginner'),
            'duration': getattr(course, 'duration', 0)
        }
        
        # Add instructor name
        course_data['instructor_name'] = _resolve_instructor_name(course.instructor_id)

        # Get content count using SQLAlchemy count()
        content_count = Content.query.filter_by(course_id=course.id).count()
        course_data['content_count'] = content_count
        
        return jsonify({'course': course_data}), 200
        
    except Exception as e:
        if is_db_unavailable_error(e):
            return jsonify({'error': 'Course not available while database is offline'}), 404
        return jsonify({'error': str(e)}), 500