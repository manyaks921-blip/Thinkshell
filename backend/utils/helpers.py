import uuid
from datetime import datetime

def generate_unique_filename(original_filename):
    """Generate unique filename."""
    ext = original_filename.split('.')[-1] if '.' in original_filename else ''
    unique_name = f"{uuid.uuid4().hex}"
    return f"{unique_name}.{ext}" if ext else unique_name

def format_datetime(dt):
    """Format datetime to string."""
    return dt.isoformat() if isinstance(dt, datetime) else dt