from sqlalchemy.exc import OperationalError

def is_db_unavailable_error(error):
    """Detect local SQLite/disk failures for graceful fallbacks."""
    # Check if it's a SQLAlchemy OperationalError (like a locked file or disk issue)
    if isinstance(error, OperationalError):
        return True

    message = str(error).lower()
    return (
        'database is locked' in message
        or 'unable to open database file' in message
        or 'disk i/o error' in message
        or 'operationalerror' in message
        or 'timed out' in message
        or "'cryptography' package is required for sha256_password or caching_sha2_password auth methods" in message
        or 'caching_sha2_password' in message
        or 'sha256_password' in message
    )


def build_offline_user(claims):
    """Build a lightweight user object from JWT claims when DB is unavailable."""
    email = str(claims.get('email') or '').strip().lower()
    role = str(claims.get('role') or 'student').strip().lower()
    
    if role in ['teacher', 'faculty', 'lecturer']:
        role = 'instructor'
    if role in ['administrator', 'superadmin', 'super_admin', 'root']:
        role = 'admin'
    if role not in ['admin', 'instructor', 'student']:
        role = 'student'

    full_name = (
        claims.get('full_name')
        or claims.get('name')
        or (email.split('@')[0] if email else 'User')
    )

    return {
        'id': str(claims.get('user_id') or 'offline-user'),
        '_id': str(claims.get('user_id') or 'offline-user'), # Kept for frontend compatibility
        'email': email,
        'full_name': full_name,
        'role': role,
        'is_active': True,
        'offline_mode': True,
    }
