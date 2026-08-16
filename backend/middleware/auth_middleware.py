from functools import wraps
from flask import request, jsonify
import jwt
from config.config import Config
from extensions import db
from models.user import User
from utils.db_errors import is_db_unavailable_error, build_offline_user

def _normalize_role(value):
    role = str(value or '').strip().lower()
    if role in ['teacher', 'faculty', 'lecturer']:
        return 'instructor'
    if role in ['administrator', 'superadmin', 'super_admin', 'root']:
        return 'admin'
    return role

def token_required(f):
    """JWT token validation middleware - SQLite/SQLAlchemy version."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
            
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
            
        try:
            data = jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=['HS256'])
            current_user_id = data.get('user_id')
            
            # Use SQLAlchemy to find the user instead of MongoClient
            user = None
            try:
                # SQLite IDs are typically integers. Handle strings from offline mode gracefully.
                if str(current_user_id).startswith('offline'):
                    user = build_offline_user(data)
                else:
                    user_obj = User.query.get(int(current_user_id))
                    if user_obj:
                        # Convert SQLAlchemy object to dict for consistency with your existing code
                        user = user_obj.to_dict()
            except (ValueError, TypeError):
                user_obj = User.query.get(current_user_id)
                if user_obj:
                    user = user_obj.to_dict()
            
            if not user:
                return jsonify({'error': 'User not found'}), 401

            user['role'] = _normalize_role(user.get('role'))
            request.current_user = user
            
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Invalid token'}), 401
        except Exception as e:
            if is_db_unavailable_error(e):
                request.current_user = build_offline_user(data)
                return f(*args, **kwargs)
            return jsonify({'error': str(e)}), 401
            
        return f(*args, **kwargs)
    return decorated

def instructor_required(f):
    """Role-based middleware for instructors only."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not hasattr(request, 'current_user'):
            return jsonify({'error': 'Authentication required'}), 401

        role = _normalize_role(request.current_user.get('role'))
        if role not in ['instructor', 'admin']:
            return jsonify({'error': 'Instructor access required'}), 403
            
        return f(*args, **kwargs)
    return decorated

def student_required(f):
    """Role-based middleware for students only."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not hasattr(request, 'current_user'):
            return jsonify({'error': 'Authentication required'}), 401

        role = _normalize_role(request.current_user.get('role'))
        if role != 'student':
            return jsonify({'error': 'Student access required'}), 403
            
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    """Role-based middleware for admins only."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not hasattr(request, 'current_user'):
            return jsonify({'error': 'Authentication required'}), 401

        role = _normalize_role(request.current_user.get('role'))
        if role != 'admin':
            return jsonify({'error': 'Admin access required'}), 403

        return f(*args, **kwargs)
    return decorated