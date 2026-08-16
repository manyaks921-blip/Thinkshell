from extensions import db
from datetime import datetime

class Course(db.Model):
    """Course model for LMS (SQLite Version)."""
    
    __tablename__ = 'courses'
    
    # Primary Key
    id = db.Column(db.Integer, primary_key=True)
    
    # Course Info
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    
    # Foreign Key linking to the User table
    instructor_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    
    # Settings & Metadata
    is_published = db.Column(db.Boolean, default=False)
    category = db.Column(db.String(100), default='General')
    difficulty = db.Column(db.String(50), default='Beginner')
    duration = db.Column(db.Integer, default=0)
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, title, description, instructor_id, **kwargs):
        self.title = title
        self.description = description
        
        # Ensure instructor_id handles strings from old requests gracefully
        try:
            self.instructor_id = int(instructor_id)
        except (ValueError, TypeError):
            self.instructor_id = instructor_id
            
        self.is_published = kwargs.get('is_published', False)
        self.category = kwargs.get('category', 'General')
        self.difficulty = kwargs.get('difficulty', 'Beginner')
        self.duration = kwargs.get('duration', 0)
        
        if 'created_at' in kwargs:
            self.created_at = kwargs['created_at']

    def to_dict(self):
        """Convert course to dictionary for API responses."""
        course_dict = {
            'id': str(self.id) if self.id else None,
            '_id': str(self.id) if self.id else None,  # Kept for frontend backwards compatibility
            'title': self.title,
            'description': self.description,
            'instructor_id': str(self.instructor_id),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'is_published': self.is_published,
            'category': self.category,
            'difficulty': self.difficulty,
            'duration': self.duration
        }
        return course_dict