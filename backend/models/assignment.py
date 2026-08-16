from extensions import db
from datetime import datetime

class Assignment(db.Model):
    """Assignment model (SQLite Version)."""
    
    __tablename__ = 'assignments'
    
    # SQLAlchemy Columns
    id = db.Column(db.Integer, primary_key=True)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    due_date = db.Column(db.DateTime, nullable=False)
    total_points = db.Column(db.Integer, default=100)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, course_id, title, description, due_date, **kwargs):
        # Handle potential string IDs from frontend
        try:
            self.course_id = int(course_id)
        except (ValueError, TypeError):
            self.course_id = course_id
            
        self.title = title
        self.description = description
        
        # Ensure due_date is a datetime object
        if isinstance(due_date, str):
            try:
                self.due_date = datetime.fromisoformat(due_date.replace('Z', '+00:00'))
            except ValueError:
                self.due_date = datetime.utcnow() # Fallback
        else:
            self.due_date = due_date

        self.total_points = kwargs.get('total_points', 100)
        
        if 'created_at' in kwargs:
            self.created_at = kwargs['created_at']
        
        # Support for specific ID assignment during migration if needed
        if '_id' in kwargs or 'id' in kwargs:
            self.id = kwargs.get('id', kwargs.get('_id'))

    def to_dict(self):
        """Convert assignment object to dictionary for API responses."""
        assignment_dict = {
            'id': str(self.id) if self.id else None,
            '_id': str(self.id) if self.id else None, # Compatibility for frontend
            'course_id': str(self.course_id),
            'title': self.title,
            'description': self.description,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'total_points': self.total_points,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        return assignment_dict