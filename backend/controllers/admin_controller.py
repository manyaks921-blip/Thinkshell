from datetime import datetime
import json
import re
import traceback
import bcrypt
from flask import jsonify
from config.config import Config
from utils.password_policy import validate_password_policy

# ✅ Import SQLAlchemy db and models
from extensions import db
from sqlalchemy import func, or_
from models.user import User
from models.course import Course
from models.content import Content
from models.assignment import Assignment
from models.submission import Submission
from models.enrollment import Enrollment
from models.progress import Progress
from models.quiz import Quiz, QuizAttempt, Question, QuizAnswer
from models.admin_setting import AdminSetting

class AdminController:
    """Admin operations controller (SQLite/SQLAlchemy Version)."""
    SETTINGS_KEY = 'platform_admin_settings'

    @staticmethod
    def _to_int(value):
        """Safely convert string IDs to integers for SQLite."""
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _normalize_role(value):
        role = str(value or '').strip().lower()
        if role in ['teacher', 'faculty', 'lecturer']:
            return 'instructor'
        if role in ['administrator', 'superadmin', 'super_admin', 'root']:
            return 'admin'
        return role if role in ['admin', 'instructor', 'student'] else 'student'

    @staticmethod
    def _coerce_bool(value):
        if isinstance(value, bool):
            return value
        if isinstance(value, (int, float)):
            return value != 0
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in ['true', '1', 'yes', 'y', 'on']:
                return True
            if normalized in ['false', '0', 'no', 'n', 'off']:
                return False
            return None
        return bool(value)

    @staticmethod
    def _extract_is_active(data):
        payload = data or {}
        if not isinstance(payload, dict):
            return False, None

        if 'is_active' in payload:
            return True, payload.get('is_active')
        if 'isActive' in payload:
            return True, payload.get('isActive')
        return False, None

    @staticmethod
    def _serialize_user(user):
        """Serialize a SQLAlchemy User object for API responses."""
        if isinstance(user, dict):
            # Fallback if raw dict is passed somehow
            return user
            
        raw_password = getattr(user, 'password', '')
        password_set = bool(raw_password)
        password_preview = ''
        
        if isinstance(raw_password, str) and raw_password:
            if len(raw_password) > 16:
                password_preview = f"{raw_password[:10]}...{raw_password[-4:]}"
            else:
                password_preview = raw_password

        created_at = getattr(user, 'created_at', None)
        updated_at = getattr(user, 'updated_at', None)

        return {
            'id': str(user.id),
            '_id': str(user.id), # Compatibility for frontend
            'full_name': getattr(user, 'full_name', '') or getattr(user, 'name', '') or 'User',
            'email': getattr(user, 'email', ''),
            'role': AdminController._normalize_role(getattr(user, 'role', 'student')),
            'is_active': getattr(user, 'is_active', True),
            'created_at': created_at.isoformat() if isinstance(created_at, datetime) else created_at,
            'updated_at': updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at,
            'credentials': {
                'password_set': password_set,
                'password_hash_preview': password_preview
            }
        }

    @staticmethod
    def _default_settings():
        return {
            'platform_name': 'Thinkshell LMS',
            'allow_self_registration': True,
            'maintenance_mode': False,
            'default_user_role': 'student',
            'session_timeout_minutes': 60,
            'min_password_length': 8,
            'announcement_enabled': False,
            'announcement_message': ''
        }

    @staticmethod
    def _normalize_settings(data):
        defaults = AdminController._default_settings()
        merged = {**defaults, **(data or {})}

        role = AdminController._normalize_role(merged.get('default_user_role'))
        if role not in ['student', 'instructor']:
            role = defaults['default_user_role']

        session_timeout = merged.get('session_timeout_minutes', defaults['session_timeout_minutes'])
        min_password = merged.get('min_password_length', defaults['min_password_length'])

        try:
            session_timeout = int(session_timeout)
        except (TypeError, ValueError):
            session_timeout = defaults['session_timeout_minutes']
        try:
            min_password = int(min_password)
        except (TypeError, ValueError):
            min_password = defaults['min_password_length']

        return {
            'platform_name': str(merged.get('platform_name') or defaults['platform_name']).strip()[:100] or defaults['platform_name'],
            'allow_self_registration': bool(merged.get('allow_self_registration', defaults['allow_self_registration'])),
            'maintenance_mode': bool(merged.get('maintenance_mode', defaults['maintenance_mode'])),
            'default_user_role': role,
            'session_timeout_minutes': max(5, min(1440, session_timeout)),
            'min_password_length': max(6, min(32, min_password)),
            'announcement_enabled': bool(merged.get('announcement_enabled', defaults['announcement_enabled'])),
            'announcement_message': str(merged.get('announcement_message') or '').strip()[:500]
        }

    @staticmethod
    def _get_settings_record():
        return AdminSetting.query.filter_by(key=AdminController.SETTINGS_KEY).first()

    @staticmethod
    def get_summary():
        try:
            total_users = User.query.count()
            total_students = User.query.filter(User.role.ilike('student')).count()
            total_instructors = User.query.filter(User.role.ilike('instructor')).count()
            total_admins = User.query.filter(User.role.ilike('admin')).count()
            active_users = User.query.filter_by(is_active=True).count()
            inactive_users = total_users - active_users

            return jsonify({
                'summary': {
                    'total_users': total_users,
                    'total_students': total_students,
                    'total_instructors': total_instructors,
                    'total_admins': total_admins,
                    'active_users': active_users,
                    'inactive_users': inactive_users
                }
            }), 200
        except Exception as e:
            print(f"Error in get_summary: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_performance():
        try:
            total_courses = Course.query.count()
            published_courses = Course.query.filter_by(is_published=True).count()
            total_assignments = Assignment.query.count()
            total_enrollments = Enrollment.query.count()
            total_submissions = Submission.query.count()
            total_quizzes = Quiz.query.count()
            avg_quiz_score = db.session.query(func.avg(QuizAttempt.percentage)).scalar()

            return jsonify({
                'performance': {
                    'total_courses': total_courses,
                    'published_courses': published_courses,
                    'unpublished_courses': max(0, total_courses - published_courses),
                    'total_assignments': total_assignments,
                    'total_enrollments': total_enrollments,
                    'total_submissions': total_submissions,
                    'total_quizzes': total_quizzes,
                    'avg_quiz_score': round(float(avg_quiz_score), 2) if avg_quiz_score is not None else 0,
                    'generated_at': datetime.utcnow().isoformat(),
                    'system_status': 'healthy'
                }
            }), 200
        except Exception as e:
            print(f"Error in get_performance: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_settings():
        try:
            settings_record = AdminController._get_settings_record()
            if not settings_record:
                defaults = AdminController._default_settings()
                settings_record = AdminSetting(
                    key=AdminController.SETTINGS_KEY,
                    value=json.dumps(defaults)
                )
                db.session.add(settings_record)
                db.session.commit()
                return jsonify({'settings': defaults}), 200

            stored_settings = {}
            try:
                stored_settings = json.loads(settings_record.value or '{}')
            except json.JSONDecodeError:
                stored_settings = {}

            normalized = AdminController._normalize_settings(stored_settings)
            if normalized != stored_settings:
                settings_record.value = json.dumps(normalized)
                db.session.commit()

            return jsonify({'settings': normalized}), 200
        except Exception as e:
            print(f"Error in get_settings: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def update_settings(data):
        try:
            payload = data if isinstance(data, dict) else {}
            if not payload:
                return jsonify({'error': 'Settings payload is required'}), 400

            normalized = AdminController._normalize_settings(payload)
            settings_record = AdminController._get_settings_record()
            if not settings_record:
                settings_record = AdminSetting(
                    key=AdminController.SETTINGS_KEY,
                    value=json.dumps(normalized)
                )
                db.session.add(settings_record)
            else:
                settings_record.value = json.dumps(normalized)

            settings_record.updated_at = datetime.utcnow()
            db.session.commit()

            return jsonify({
                'message': 'Settings updated successfully',
                'settings': normalized
            }), 200
        except Exception as e:
            print(f"Error in update_settings: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_announcement():
        try:
            settings_record = AdminController._get_settings_record()
            if not settings_record:
                defaults = AdminController._default_settings()
                return jsonify({
                    'announcement': {
                        'enabled': defaults['announcement_enabled'],
                        'message': defaults['announcement_message'],
                        'updated_at': None
                    }
                }), 200

            stored_settings = {}
            try:
                stored_settings = json.loads(settings_record.value or '{}')
            except json.JSONDecodeError:
                stored_settings = {}

            normalized = AdminController._normalize_settings(stored_settings)

            return jsonify({
                'announcement': {
                    'enabled': normalized.get('announcement_enabled', False),
                    'message': normalized.get('announcement_message', ''),
                    'updated_at': settings_record.updated_at.isoformat() if settings_record.updated_at else None
                }
            }), 200
        except Exception as e:
            print(f"Error in get_announcement: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_users(role=None, search=None):
        try:
            query = User.query

            normalized_role = AdminController._normalize_role(role) if role else None
            if role and role != 'all' and normalized_role in ['admin', 'instructor', 'student']:
                query = query.filter(User.role.ilike(normalized_role))

            if search:
                search_term = f"%{str(search).strip()}%"
                query = query.filter(
                    or_(
                        User.email.ilike(search_term),
                        User.full_name.ilike(search_term)
                    )
                )

            users = query.order_by(User.created_at.desc()).all()
            serialized_users = [AdminController._serialize_user(user) for user in users]

            return jsonify({'users': serialized_users}), 200
        except Exception as e:
            print(f"Error in get_users: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def activate_all_inactive(role=None, search=None):
        try:
            query = User.query.filter_by(is_active=False)

            normalized_role = AdminController._normalize_role(role) if role else None
            if role and role != 'all' and normalized_role in ['admin', 'instructor', 'student']:
                query = query.filter(User.role.ilike(normalized_role))

            if search:
                search_term = f"%{str(search).strip()}%"
                query = query.filter(
                    or_(
                        User.email.ilike(search_term),
                        User.full_name.ilike(search_term)
                    )
                )

            inactive_users = query.all()
            if not inactive_users:
                return jsonify({
                    'message': 'No inactive users found',
                    'activated_count': 0
                }), 200

            activated_count = 0
            for user in inactive_users:
                user.is_active = True
                user.updated_at = datetime.utcnow()
                activated_count += 1
                
            db.session.commit()

            return jsonify({
                'message': 'Inactive users activated successfully',
                'activated_count': activated_count
            }), 200
        except Exception as e:
            print(f"Error in activate_all_inactive: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_user(user_id):
        try:
            user = User.query.get(AdminController._to_int(user_id))

            if not user:
                return jsonify({'error': 'User not found'}), 404

            return jsonify({'user': AdminController._serialize_user(user)}), 200
        except Exception as e:
            print(f"Error in get_user: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def update_user(user_id, data, admin_user_id=None):
        try:
            user = User.query.get(AdminController._to_int(user_id))

            if not user:
                return jsonify({'error': 'User not found'}), 404

            updated = False
            
            if 'full_name' in data:
                full_name = str(data.get('full_name', '')).strip()
                if len(full_name) < 2:
                    return jsonify({'error': 'full_name must be at least 2 characters'}), 400
                user.full_name = full_name
                updated = True

            if 'role' in data:
                new_role = AdminController._normalize_role(data.get('role'))
                if new_role not in ['admin', 'instructor', 'student']:
                    return jsonify({'error': 'Invalid role'}), 400

                if str(user.id) == str(admin_user_id) and new_role != 'admin':
                    return jsonify({'error': 'You cannot remove your own admin role'}), 400

                user.role = new_role
                updated = True

            has_is_active, raw_is_active = AdminController._extract_is_active(data)
            if has_is_active:
                is_active = AdminController._coerce_bool(raw_is_active)
                if is_active is None:
                    return jsonify({'error': 'is_active must be a boolean'}), 400

                if str(user.id) == str(admin_user_id) and not is_active:
                    return jsonify({'error': 'You cannot deactivate your own account'}), 400

                is_current_admin = AdminController._normalize_role(user.role) == 'admin'
                if is_current_admin and not is_active:
                    active_admins = User.query.filter(User.role.ilike('admin'), User.is_active == True).count()
                    if active_admins <= 1:
                        return jsonify({'error': 'You cannot deactivate the last active admin'}), 400

                user.is_active = is_active
                updated = True

            if not updated:
                return jsonify({'error': 'No valid fields provided'}), 400

            user.updated_at = datetime.utcnow()
            db.session.commit()

            return jsonify({
                'message': 'User updated successfully',
                'user': AdminController._serialize_user(user)
            }), 200
        except Exception as e:
            print(f"Error in update_user: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def update_user_status(user_id, data, admin_user_id=None):
        has_is_active, _ = AdminController._extract_is_active(data)
        if not has_is_active:
            return jsonify({'error': 'is_active is required'}), 400
        return AdminController.update_user(user_id, data, admin_user_id=admin_user_id)

    @staticmethod
    def reset_user_password(user_id, data):
        try:
            new_password = (data or {}).get('new_password')
            if not new_password:
                return jsonify({'error': 'new_password is required'}), 400

            user = User.query.get(AdminController._to_int(user_id))

            if not user:
                return jsonify({'error': 'User not found'}), 404

            password_errors = validate_password_policy(
                str(new_password),
                getattr(user, 'full_name', '') or getattr(user, 'name', '') or '',
                getattr(user, 'email', '')
            )
            if password_errors:
                return jsonify({
                    'error': password_errors[0],
                    'password_policy_errors': password_errors
                }), 400

            hashed_password = bcrypt.hashpw(
                str(new_password).encode('utf-8'),
                bcrypt.gensalt(rounds=Config.BCRYPT_ROUNDS)
            ).decode('utf-8')

            user.password = hashed_password
            user.updated_at = datetime.utcnow()
            db.session.commit()

            return jsonify({'message': 'Password reset successfully'}), 200
        except Exception as e:
            print(f"Error in reset_user_password: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def delete_user(user_id, admin_user_id=None):
        try:
            u_id = AdminController._to_int(user_id)
            user = User.query.get(u_id)

            if not user:
                return jsonify({'error': 'User not found'}), 404

            if str(admin_user_id) == str(user.id):
                return jsonify({'error': 'You cannot delete your own account'}), 400

            if getattr(user, 'is_active', True):
                return jsonify({'error': 'Deactivate the user before deleting'}), 400

            normalized_role = AdminController._normalize_role(user.role)
            if normalized_role == 'admin':
                total_admins = User.query.filter(User.role.ilike('admin')).count()
                if total_admins <= 1:
                    return jsonify({'error': 'You cannot delete the last admin account'}), 400

            # 1. Remove records directly tied to the user as a student
            Enrollment.query.filter_by(student_id=user.id).delete()
            Submission.query.filter_by(student_id=user.id).delete()
            Progress.query.filter_by(student_id=user.id).delete()
            
            attempts = QuizAttempt.query.filter_by(student_id=user.id).all()
            for attempt in attempts:
                QuizAnswer.query.filter_by(attempt_id=attempt.id).delete()
                db.session.delete(attempt)

            # 2. If the user is an instructor/admin with courses, remove related course data
            instructor_courses = Course.query.filter_by(instructor_id=user.id).all()
            if instructor_courses:
                course_ids = [course.id for course in instructor_courses]
                
                # Delete Submissions for Assignments in these courses
                assignments = Assignment.query.filter(Assignment.course_id.in_(course_ids)).all()
                assignment_ids = [a.id for a in assignments]
                if assignment_ids:
                    Submission.query.filter(Submission.assignment_id.in_(assignment_ids)).delete()
                
                # Delete Quiz Attempts and Questions for Quizzes in these courses
                quizzes = Quiz.query.filter(Quiz.course_id.in_(course_ids)).all()
                quiz_ids = [q.id for q in quizzes]
                if quiz_ids:
                    attempts_to_del = QuizAttempt.query.filter(QuizAttempt.quiz_id.in_(quiz_ids)).all()
                    for att in attempts_to_del:
                        QuizAnswer.query.filter_by(attempt_id=att.id).delete()
                        db.session.delete(att)
                    Question.query.filter(Question.quiz_id.in_(quiz_ids)).delete()
                
                # Delete related course items
                Assignment.query.filter(Assignment.course_id.in_(course_ids)).delete()
                Quiz.query.filter(Quiz.course_id.in_(course_ids)).delete()
                Content.query.filter(Content.course_id.in_(course_ids)).delete()
                Enrollment.query.filter(Enrollment.course_id.in_(course_ids)).delete()
                Progress.query.filter(Progress.course_id.in_(course_ids)).delete()
                Course.query.filter(Course.instructor_id == user.id).delete()

            # 3. Finally, delete the user
            db.session.delete(user)
            db.session.commit()

            return jsonify({'message': 'User deleted successfully'}), 200
        except Exception as e:
            print(f"Error in delete_user: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
