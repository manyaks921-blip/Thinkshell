from extensions import db
from datetime import datetime

class Enrollment(db.Model):
    """Course enrollment model (SQLite Version)."""
    
    __tablename__ = 'enrollments'
    
    id = db.Column(db.Integer, primary_key=True)
    
    # Foreign Keys linking to Course and User tables
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    
    # Progress and Completion
    progress = db.Column(db.Integer, default=0)
    completed = db.Column(db.Boolean, default=False)
    completed_at = db.Column(db.DateTime, nullable=True)
    last_activity = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Feedback and Ratings
    rating = db.Column(db.Integer, nullable=True)
    feedback = db.Column(db.Text, default='')
    feedback_updated_at = db.Column(db.DateTime, nullable=True)
    
    # Timestamps
    enrolled_at = db.Column(db.DateTime, default=datetime.utcnow)

    def __init__(self, course_id, student_id, **kwargs):
        # Handle potential string IDs from frontend
        try:
            self.course_id = int(course_id)
            self.student_id = int(student_id)
        except (ValueError, TypeError):
            self.course_id = course_id
            self.student_id = student_id
            
        self.enrolled_at = kwargs.get('enrolled_at', datetime.utcnow())
        self.progress = kwargs.get('progress', 0)
        self.completed = kwargs.get('completed', False)
        self.completed_at = kwargs.get('completed_at')
        self.last_activity = kwargs.get('last_activity', datetime.utcnow())
        self.rating = kwargs.get('rating')
        self.feedback = kwargs.get('feedback', '')
        self.feedback_updated_at = kwargs.get('feedback_updated_at')

    def to_dict(self):
        """Convert enrollment to dictionary for API responses."""
        return {
            'id': str(self.id) if self.id else None,
            '_id': str(self.id) if self.id else None, # Compatibility for frontend
            'course_id': str(self.course_id),
            'student_id': str(self.student_id),
            'enrolled_at': self.enrolled_at.isoformat() if self.enrolled_at else None,
            'progress': self.progress,
            'completed': self.completed,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'last_activity': self.last_activity.isoformat() if self.last_activity else None,
            'rating': self.rating,
            'feedback': self.feedback,
            'feedback_updated_at': self.feedback_updated_at.isoformat() if self.feedback_updated_at else None
        }