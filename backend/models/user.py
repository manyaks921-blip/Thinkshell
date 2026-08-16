from extensions import db
from datetime import datetime
import bcrypt

class User(db.Model):
    """User model for admins, instructors, and students (SQLite Version)."""
    
    __tablename__ = 'users'
    
    # SQLAlchemy Columns
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    role = db.Column(db.String(20), nullable=False)  # 'admin', 'instructor', or 'student'
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)

    # Added for password reset functionality used in auth_controller
    reset_password_token = db.Column(db.String(100), nullable=True)
    reset_password_expires = db.Column(db.DateTime, nullable=True)

    def __init__(self, email, password, full_name, role, **kwargs):
        self.email = email
        self.password = self._hash_password(password)
        self.full_name = full_name
        self.role = role
        self.is_active = kwargs.get('is_active', True)
        if 'created_at' in kwargs:
            self.created_at = kwargs['created_at']
            
    def _hash_password(self, password):
        """Hash password using bcrypt and return as string for SQLite storage."""
        if isinstance(password, str):
            password = password.encode('utf-8')
        salt = bcrypt.gensalt(rounds=12)
        hashed_bytes = bcrypt.hashpw(password, salt)
        # SQLite stores strings better than raw bytes
        return hashed_bytes.decode('utf-8')
    
    def check_password(self, password):
        """Verify password - Preserved logic."""
        # Convert input password to bytes if it's string
        if isinstance(password, str):
            password = password.encode('utf-8')
        
        # Ensure stored password is bytes for bcrypt
        stored_password = self.password
        if isinstance(stored_password, str):
            stored_password = stored_password.encode('utf-8')
            
        return bcrypt.checkpw(password, stored_password)
    
    def to_dict(self):
        """Convert user to dictionary for API responses."""
        return {
            'id': self.id, # Changed from _id to id
            'email': self.email,
            'full_name': self.full_name,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'is_active': self.is_active
        }
    
    @staticmethod
    def from_dict(data):
        """Create user from dictionary (Compatibility method)."""
        user = User(
            email=data['email'],
            password="temp_password",  # Temporary value, will be replaced
            full_name=data['full_name'],
            role=data['role'],
            is_active=data.get('is_active', True)
        )
        
        if 'created_at' in data:
            user.created_at = data['created_at']
        if '_id' in data or 'id' in data:
            user.id = data.get('id', data.get('_id'))
            
        # Set the password directly from stored data without re-hashing
        user.password = data['password']
        # Ensure it's a string for SQLAlchemy
        if isinstance(user.password, bytes):
            user.password = user.password.decode('utf-8')
            
        return user