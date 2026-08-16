from extensions import db
from datetime import datetime

class Submission(db.Model):
    """Assignment submission model (SQLite Version)."""
    
    __tablename__ = 'submissions'
    
    # SQLAlchemy Columns
    id = db.Column(db.Integer, primary_key=True)
    assignment_id = db.Column(db.Integer, db.ForeignKey('assignments.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    submission_url = db.Column(db.String(500), nullable=False)
    
    # Grading and Metadata
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)
    grade = db.Column(db.Float, nullable=True)
    feedback = db.Column(db.Text, default='')
    status = db.Column(db.String(50), default='submitted') # submitted, graded
    
    # Timestamp for grading
    graded_at = db.Column(db.DateTime, nullable=True)

    def __init__(self, assignment_id, student_id, submission_url, **kwargs):
        # Handle potential string IDs from frontend/request data
        try:
            self.assignment_id = int(assignment_id)
            self.student_id = int(student_id)
        except (ValueError, TypeError):
            self.assignment_id = assignment_id
            self.student_id = student_id
            
        self.submission_url = submission_url
        self.submitted_at = kwargs.get('submitted_at', datetime.utcnow())
        self.grade = kwargs.get('grade')
        self.feedback = kwargs.get('feedback', '')
        self.status = kwargs.get('status', 'submitted')
        
        # Support for specific ID assignment if needed (e.g. during migration)
        if 'id' in kwargs or '_id' in kwargs:
            self.id = kwargs.get('id', kwargs.get('_id'))

    def to_dict(self):
        """Convert submission object to dictionary for API responses."""
        submission_dict = {
            'id': str(self.id) if self.id else None,
            '_id': str(self.id) if self.id else None, # Compatibility for frontend
            'assignment_id': str(self.assignment_id),
            'student_id': str(self.student_id),
            'submission_url': self.submission_url,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
            'grade': self.grade,
            'feedback': self.feedback,
            'status': self.status
        }
        return submission_dict