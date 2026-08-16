from extensions import db
from datetime import datetime

class Progress(db.Model):
    """Student progress model (SQLite Version)."""
    
    __tablename__ = 'progress'
    
    # SQLAlchemy Columns
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    content_id = db.Column(db.Integer, db.ForeignKey('contents.id'), nullable=False)
    
    completed = db.Column(db.Boolean, default=False)
    completed_at = db.Column(db.DateTime, nullable=True)

    def __init__(self, student_id, course_id, content_id, completed=False, **kwargs):
        # Handle potential string IDs from frontend/request data
        try:
            self.student_id = int(student_id)
            self.course_id = int(course_id)
            self.content_id = int(content_id)
        except (ValueError, TypeError):
            self.student_id = student_id
            self.course_id = course_id
            self.content_id = content_id
            
        self.completed = completed
        # Set completed_at if marked as completed
        self.completed_at = kwargs.get('completed_at', datetime.utcnow() if completed else None)
        
        # Support for specific ID assignment if needed (e.g. during migration)
        if 'id' in kwargs or '_id' in kwargs:
            self.id = kwargs.get('id', kwargs.get('_id'))

    def to_dict(self):
        """Convert progress object to dictionary for API responses."""
        return {
            'id': str(self.id) if self.id else None,
            '_id': str(self.id) if self.id else None, # Compatibility for frontend
            'student_id': str(self.student_id),
            'course_id': str(self.course_id),
            'content_id': str(self.content_id),
            'completed': self.completed,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None
        }