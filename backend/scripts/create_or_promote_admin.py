import argparse
from datetime import datetime
import os
import sys
import bcrypt
from dotenv import load_dotenv

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_ROOT = os.path.dirname(CURRENT_DIR)
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)

from app import create_app
from config.config import Config
from extensions import db
from models.user import User


def hash_password(password):
    rounds = Config.BCRYPT_ROUNDS if Config.BCRYPT_ROUNDS > 0 else 12
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt(rounds=rounds)).decode('utf-8')


def main():
    parser = argparse.ArgumentParser(description='Create or promote an admin user (MySQL/SQLAlchemy).')
    parser.add_argument('--email', required=True, help='Admin user email')
    parser.add_argument('--password', help='Password for new admin or password reset')
    parser.add_argument('--name', default='Administrator', help='Full name (used when creating new user)')
    parser.add_argument('--reset-password', action='store_true', help='Reset password if user already exists')
    args = parser.parse_args()

    load_dotenv()
    app = create_app(os.getenv('FLASK_ENV', 'default'))

    with app.app_context():
        email = args.email.strip().lower()
        user = User.query.filter_by(email=email).first()

        if user:
            user.role = 'admin'
            user.is_active = True
            user.updated_at = datetime.utcnow()

            if args.reset_password:
                if not args.password:
                    raise ValueError('--password is required when using --reset-password')
                user.password = hash_password(args.password)

            db.session.commit()
            print(f"Updated existing user '{email}' to admin.")
            return

        if not args.password:
            raise ValueError('--password is required when creating a new admin user')

        admin_user = User(
            email=email,
            password=args.password,
            full_name=args.name.strip() or 'Administrator',
            role='admin',
            is_active=True
        )
        db.session.add(admin_user)
        db.session.commit()
        print(f"Created new admin user '{email}'.")


if __name__ == '__main__':
    main()
