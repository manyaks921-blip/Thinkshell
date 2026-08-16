from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import os
from config.config import config

# ✅ IMPORT db FROM extensions.py (Do NOT initialize it here!)
from extensions import db

load_dotenv()

def create_app(config_name='default'):
    app = Flask(__name__)
    
    app.config.from_object(config[config_name])
    
    # Bind the database to this app
    db.init_app(app)
    
    # ✅ IMPORTANT: Import models HERE inside the app context 
    # so SQLAlchemy knows what tables to create before starting.
    with app.app_context():
        from models.user import User
        from models.course import Course
        from models.content import Content
        from models.assignment import Assignment
        from models.submission import Submission
        from models.progress import Progress
        from models.enrollment import Enrollment
        from models.quiz import Quiz, Question, QuizAttempt, QuizAnswer
        from models.admin_setting import AdminSetting
        
        try:
            db.create_all()
            print("[OK] Connected to SQLite successfully! Tables verified.")
        except Exception as e:
            print(f"[ERROR] SQLite connection/creation failed: {e}")
    
    # ✅ Single CORS configuration
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": [
                    "http://localhost:3000",
                    "http://127.0.0.1:3000",
                    "http://localhost:5173",
                    "http://127.0.0.1:5173"
                ]
            }
        },
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    )
    
    # ✅ IMPORTANT: Move route imports inside the factory function 
    # This COMPLETELY prevents the circular import error!
    from routes.auth import auth_bp
    from routes.instructor import instructor_bp
    from routes.student import student_bp
    from routes.courses import courses_bp
    from routes.quiz import quiz_bp  
    from routes.admin import admin_bp
    
    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(instructor_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(courses_bp)
    app.register_blueprint(quiz_bp)  
    app.register_blueprint(admin_bp)
    
    @app.route('/')
    def home():
        return jsonify({
            'message': 'Welcome to Thinkshell LMS API',
            'version': '1.0.0',
            'status': 'running'
        })
    
    @app.route('/health')
    def health():
        return jsonify({'status': 'healthy'}), 200
    
    return app

if __name__ == '__main__':
    app = create_app(os.getenv('FLASK_ENV', 'development'))
    port = int(os.getenv('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
