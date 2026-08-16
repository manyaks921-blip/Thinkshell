from extensions import db
from datetime import datetime

class Content(db.Model):
    """Course content model (SQLite Version)."""
    
    __tablename__ = 'contents'
    
    # SQLAlchemy Columns
    id = db.Column(db.Integer, primary_key=True)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    content_type = db.Column(db.String(50)) # e.g., 'video', 'pdf', 'text'
    url = db.Column(db.String(500))
    description = db.Column(db.Text)
    order = db.Column(db.Integer, default=0)
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, course_id, title, content_type, url, **kwargs):
        # Handle potential string IDs from frontend/request data
        try:
            self.course_id = int(course_id)
        except (ValueError, TypeError):
            self.course_id = course_id
            
        self.title = title
        self.content_type = content_type
        self.url = url
        self.description = kwargs.get('description', '')
        self.order = kwargs.get('order', 0)
        
        if 'created_at' in kwargs:
            self.created_at = kwargs['created_at']
        
        # Support for specific ID assignment if needed (e.g. during migration)
        if 'id' in kwargs or '_id' in kwargs:
            self.id = kwargs.get('id', kwargs.get('_id'))

    def to_dict(self):
        """Convert content object to dictionary for API responses."""
        return {
            'id': str(self.id),
            '_id': str(self.id), # Keep for frontend compatibility
            'course_id': str(self.course_id),
            'title': self.title,
            'content_type': self.content_type,
            'url': self.url,
            'description': self.description,
            'order': self.order,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }