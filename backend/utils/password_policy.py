import re
from datetime import datetime


BLOCKED_ACADEMIC_TERMS = ['student', 'teacher', 'homework']
SCHOOL_NAME_TERMS = ['thinkshell']


def _name_tokens(full_name):
    parts = re.split(r'[^a-zA-Z0-9]+', str(full_name or '').lower())
    return [part for part in parts if len(part) >= 3]


def _email_prefix(email):
    raw = str(email or '').strip().lower()
    if '@' not in raw:
        return ''
    return raw.split('@', 1)[0]


def validate_password_policy(password, full_name='', email=''):
    pwd = str(password or '')
    pwd_lower = pwd.lower()
    errors = []

    if len(pwd) < 5 or len(pwd) > 12:
        errors.append('Password length must be between 5 and 12 characters.')

    if not re.search(r'[A-Z]', pwd):
        errors.append('Password must include at least one uppercase letter.')
    if not re.search(r'[a-z]', pwd):
        errors.append('Password must include at least one lowercase letter.')
    if not re.search(r'[0-9]', pwd):
        errors.append('Password must include at least one number.')
    if not re.search(r'[^A-Za-z0-9]', pwd):
        errors.append('Password must include at least one special character.')

    prefix = _email_prefix(email)
    if len(prefix) >= 3 and prefix in pwd_lower:
        errors.append('Password cannot contain your email prefix.')

    for token in _name_tokens(full_name):
        if token in pwd_lower:
            errors.append('Password cannot contain your name.')
            break

    current_year = str(datetime.utcnow().year)
    if current_year in pwd:
        errors.append('Password cannot contain the current year.')

    for school_term in SCHOOL_NAME_TERMS:
        if school_term in pwd_lower:
            errors.append('Password cannot contain the school name.')
            break

    for term in BLOCKED_ACADEMIC_TERMS:
        if term in pwd_lower:
            errors.append(f'Password cannot contain academic term "{term}".')
            break

    return errors
