from flask import jsonify, request
import jwt
from datetime import datetime, timedelta
from config.config import Config
from models.user import User
import bcrypt
import re
import traceback
import secrets
from utils.db_errors import is_db_unavailable_error, build_offline_user
from utils.password_policy import validate_password_policy

# ✅ Import the SQLAlchemy db instance and func for queries
from extensions import db 

class AuthController:
    """Authentication controller - SQLite/SQLAlchemy version"""

    @staticmethod
    def _normalize_role(value):
        role = str(value or '').strip().lower()
        if role in ['teacher', 'faculty', 'lecturer']:
            return 'instructor'
        if role in ['administrator', 'superadmin', 'super_admin', 'root']:
            return 'admin'
        return role if role in ['admin', 'instructor', 'student'] else 'student'

    @staticmethod
    def _serialize_user(user_data):
        """Return a safe user payload for API responses from SQLAlchemy model."""
        # Handle cases where user_data might be an offline dictionary fallback
        if isinstance(user_data, dict):
            return {
                'id': str(user_data.get('id', user_data.get('_id', ''))),
                'email': user_data.get('email', ''),
                'full_name': user_data.get('full_name') or user_data.get('name') or 'User',
                'role': AuthController._normalize_role(user_data.get('role', 'student')),
                'is_active': user_data.get('is_active', True),
                'created_at': user_data.get('created_at'),
                'updated_at': user_data.get('updated_at')
            }

        # Handle SQLAlchemy User Object
        created_at = getattr(user_data, 'created_at', None)
        updated_at = getattr(user_data, 'updated_at', None)
        return {
            'id': str(getattr(user_data, 'id', '')),
            'email': getattr(user_data, 'email', ''),
            'full_name': getattr(user_data, 'full_name', '') or getattr(user_data, 'name', '') or 'User',
            'role': AuthController._normalize_role(getattr(user_data, 'role', 'student')),
            'is_active': getattr(user_data, 'is_active', True),
            'created_at': created_at.isoformat() if isinstance(created_at, datetime) else created_at,
            'updated_at': updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at
        }

    @staticmethod
    def _is_db_unavailable_error(error):
        return is_db_unavailable_error(error)

    @staticmethod
    def _get_current_user_from_request():
        """Get current authenticated user from bearer token."""
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return None, ({'error': 'Invalid token format'}, 401)

        token = auth_header.split(' ')[1]

        try:
            data = jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=['HS256'])
            user_id = data.get('user_id')
            if not user_id:
                return None, ({'error': 'Invalid token payload'}, 401)

            user_data = None
            try:
                # SQLite IDs are typically integers, but offline IDs are strings
                if str(user_id).startswith('offline'):
                     return build_offline_user(data), None
                user_data = User.query.get(int(user_id))
            except ValueError:
                user_data = User.query.filter_by(id=user_id).first()
            except Exception as e:
                pass # Catch operational errors below

            if not user_data:
                return None, ({'error': 'User not found'}, 401)

            return user_data, None
        except jwt.ExpiredSignatureError:
            return None, ({'error': 'Token expired'}, 401)
        except jwt.InvalidTokenError:
            return None, ({'error': 'Invalid token'}, 401)
        except Exception as e:
            if AuthController._is_db_unavailable_error(e):
                return build_offline_user(data), None
            return None, ({'error': str(e)}, 401)
    
    @staticmethod
    def register(data):
        """Register new user."""
        try:
            # Validate required fields
            required_fields = ['email', 'password', 'full_name', 'role']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'{field} is required'}), 400
            
            # Validate email format
            email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
            if not re.match(email_regex, data['email']):
                return jsonify({'error': 'Enter valid email'}), 400

            password_errors = validate_password_policy(
                data.get('password'),
                data.get('full_name'),
                data.get('email')
            )
            if password_errors:
                return jsonify({
                    'error': password_errors[0],
                    'password_policy_errors': password_errors
                }), 400
            
            # Validate role
            role = AuthController._normalize_role(data.get('role'))
            if role not in ['instructor', 'student']:
                return jsonify({'error': 'Invalid role'}), 400
            
            # Check if user exists
            existing_user = User.query.filter_by(email=data['email']).first()
            if existing_user:
                return jsonify({'error': 'User already exists'}), 409
            
            # Create new user
            user = User(
                email=data['email'],
                password=data['password'], # Assuming User model hashes this on init
                full_name=data['full_name'],
                role=role
            )
            
            # Insert user into SQLite
            db.session.add(user)
            db.session.commit()
            
            # Generate token
            token = jwt.encode({
                'user_id': str(user.id),
                'email': user.email,
                'role': user.role,
                'exp': datetime.utcnow() + timedelta(seconds=Config.JWT_ACCESS_TOKEN_EXPIRES)
            }, Config.JWT_SECRET_KEY, algorithm='HS256')
            
            return jsonify({
                'message': 'User registered successfully',
                'token': token,
                'user': {
                    'id': str(user.id),
                    'email': user.email,
                    'full_name': user.full_name,
                    'role': role
                }
            }), 201
            
        except Exception as e:
            print(f"Registration error: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def login(data):
        """Login user."""
        try:
            if not isinstance(data, dict):
                return jsonify({'error': 'Invalid request payload'}), 400

            email = (data.get('email') or '').strip().lower()
            password = data.get('password') or ''
            if not email or not password:
                return jsonify({'error': 'Email and password are required'}), 400
            email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
            if not re.match(email_regex, email):
                return jsonify({'error': 'Enter valid email'}), 400

            try:
                # Find user
                user_data = User.query.filter_by(email=email).first()
                if not user_data:
                    return jsonify({'error': 'User not found'}), 401

                if getattr(user_data, 'is_active', True) is False:
                    return jsonify({'error': 'Account is deactivated. Contact admin.'}), 403

                stored_password = getattr(user_data, 'password', None)
                if stored_password is None:
                    return jsonify({'error': 'Invalid credentials'}), 401

                password_valid = False
                needs_rehash = False

                if isinstance(stored_password, str):
                    if stored_password.startswith('$2'):
                        password_valid = bcrypt.checkpw(
                            password.encode('utf-8'),
                            stored_password.encode('utf-8')
                        )
                    else:
                        # Legacy support: plain-text password in DB.
                        password_valid = (password == stored_password)
                        needs_rehash = password_valid
                else:
                    password_valid = bcrypt.checkpw(password.encode('utf-8'), stored_password)

                if not password_valid:
                    return jsonify({'error': 'Wrong password'}), 401

                if needs_rehash:
                    new_hash = bcrypt.hashpw(
                        password.encode('utf-8'),
                        bcrypt.gensalt(rounds=Config.BCRYPT_ROUNDS)
                    ).decode('utf-8')
                    user_data.password = new_hash
                    user_data.updated_at = datetime.utcnow()
                    db.session.commit()

                user_id = str(user_data.id)
                user_email = user_data.email
                user_role = AuthController._normalize_role(getattr(user_data, 'role', 'student'))
                user_full_name = getattr(user_data, 'full_name', '') or getattr(user_data, 'name', '') or 'User'
                offline_mode = False
            except Exception as db_error:
                if not AuthController._is_db_unavailable_error(db_error):
                    raise

                db_error_message = str(db_error).lower()
                if (
                    "'cryptography' package is required for sha256_password or caching_sha2_password auth methods" in db_error_message
                    or 'caching_sha2_password' in db_error_message
                    or 'sha256_password' in db_error_message
                ):
                    return jsonify({
                        'error': 'MySQL auth dependency missing. Install cryptography and restart backend.'
                    }), 503

                guessed_role = 'instructor'
                if 'admin' in email:
                    guessed_role = 'admin'
                elif 'student' in email:
                    guessed_role = 'student'

                user_id = f'offline-{guessed_role}-{abs(hash(email)) % 1000000}'
                user_email = email
                user_role = guessed_role
                user_full_name = email.split('@')[0] if '@' in email else 'User'
                offline_mode = True
            
            # Generate token
            token = jwt.encode({
                'user_id': user_id,
                'email': user_email,
                'role': user_role,
                'full_name': user_full_name,
                'exp': datetime.utcnow() + timedelta(seconds=Config.JWT_ACCESS_TOKEN_EXPIRES)
            }, Config.JWT_SECRET_KEY, algorithm='HS256')
            
            return jsonify({
                'message': 'Login successful' if not offline_mode else 'Login successful (offline mode)',
                'token': token,
                'offline_mode': offline_mode,
                'user': {
                    'id': user_id,
                    'email': user_email,
                    'full_name': user_full_name,
                    'role': user_role
                }
            }), 200
            
        except Exception as e:
            print(f"Login error: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def forgot_password(data):
        """Generate a password reset token for a registered email."""
        try:
            if not isinstance(data, dict):
                return jsonify({'error': 'Invalid request payload'}), 400

            email = (data.get('email') or '').strip().lower()
            if not email:
                return jsonify({'error': 'Email is required'}), 400
            email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
            if not re.match(email_regex, email):
                return jsonify({'error': 'Enter valid email'}), 400

            user_data = User.query.filter_by(email=email).first()

            if not user_data:
                return jsonify({'error': 'Email not found. Please register first.'}), 404

            reset_token = secrets.token_urlsafe(32)
            reset_expires = datetime.utcnow() + timedelta(minutes=15)

            # Update DB
            user_data.reset_password_token = reset_token
            user_data.reset_password_expires = reset_expires
            user_data.updated_at = datetime.utcnow()
            db.session.commit()

            response = {'message': 'Password reset token generated successfully.'}
            if os.getenv('FLASK_ENV', 'development') != 'production':
                response['reset_token'] = reset_token
                response['reset_token_expires'] = reset_expires.isoformat()

            return jsonify(response), 200
        except Exception as e:
            print(f"Forgot password error: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def reset_password(data):
        """Reset password using reset token."""
        try:
            if not isinstance(data, dict):
                return jsonify({'error': 'Invalid request payload'}), 400

            token = str(data.get('token') or '').strip()
            new_password = data.get('new_password') or ''
            confirm_password = data.get('confirm_password') or ''

            if not token:
                return jsonify({'error': 'Reset token is required'}), 400
            if not new_password:
                return jsonify({'error': 'New password is required'}), 400
            if confirm_password and new_password != confirm_password:
                return jsonify({'error': 'Passwords do not match'}), 400

            user_data = User.query.filter_by(reset_password_token=token).first()
            if not user_data:
                return jsonify({'error': 'Invalid or expired reset token'}), 400

            password_errors = validate_password_policy(
                new_password,
                getattr(user_data, 'full_name', '') or getattr(user_data, 'name', '') or '',
                getattr(user_data, 'email', '')
            )
            if password_errors:
                return jsonify({
                    'error': password_errors[0],
                    'password_policy_errors': password_errors
                }), 400

            expires_at = getattr(user_data, 'reset_password_expires', None)
            if not isinstance(expires_at, datetime) or expires_at < datetime.utcnow():
                user_data.reset_password_token = None
                user_data.reset_password_expires = None
                db.session.commit()
                return jsonify({'error': 'Invalid or expired reset token'}), 400

            new_hash = bcrypt.hashpw(
                new_password.encode('utf-8'),
                bcrypt.gensalt(rounds=Config.BCRYPT_ROUNDS)
            ).decode('utf-8')

            user_data.password = new_hash
            user_data.updated_at = datetime.utcnow()
            user_data.reset_password_token = None
            user_data.reset_password_expires = None
            db.session.commit()

            return jsonify({
                'message': 'Password reset successful. Please sign in with your new password.'
            }), 200
        except Exception as e:
            print(f"Reset password error: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def verify_token():
        """Verify JWT token."""
        user_data, error = AuthController._get_current_user_from_request()
        if error:
            payload, status = error
            return jsonify({'valid': False, **payload}), status

        return jsonify({
            'valid': True,
            'user': AuthController._serialize_user(user_data)
        }), 200

    @staticmethod
    def get_profile():
        """Get authenticated user profile."""
        user_data, error = AuthController._get_current_user_from_request()
        if error:
            payload, status = error
            return jsonify(payload), status

        return jsonify({
            'profile': AuthController._serialize_user(user_data)
        }), 200

    @staticmethod
    def update_profile(data):
        """Update authenticated user profile."""
        user_data, error = AuthController._get_current_user_from_request()
        if error:
            payload, status = error
            return jsonify(payload), status

        full_name = (data or {}).get('full_name')
        if full_name is None:
            return jsonify({'error': 'full_name is required'}), 400

        full_name = str(full_name).strip()
        if len(full_name) < 2:
            return jsonify({'error': 'full_name must be at least 2 characters'}), 400

        user_data.full_name = full_name
        user_data.updated_at = datetime.utcnow()
        db.session.commit()

        return jsonify({
            'message': 'Profile updated successfully',
            'profile': AuthController._serialize_user(user_data)
        }), 200
