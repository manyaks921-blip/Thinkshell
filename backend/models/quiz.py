from extensions import db
from datetime import datetime
import json

class Quiz(db.Model):
    """Quiz/Assessment model (SQLite Version)."""
    __tablename__ = 'quizzes'
    
    id = db.Column(db.Integer, primary_key=True)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    
    # Settings
    time_limit = db.Column(db.Integer, default=30)
    attempts_allowed = db.Column(db.Integer, default=1)
    passing_score = db.Column(db.Integer, default=70)
    shuffle_questions = db.Column(db.Boolean, default=False)
    show_answers = db.Column(db.Boolean, default=True)
    due_date = db.Column(db.DateTime, nullable=True)
    
    # Metadata
    is_published = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, course_id, title, description, **kwargs):
        self.course_id = course_id
        self.title = title
        self.description = description
        self.time_limit = kwargs.get('time_limit', 30)
        self.attempts_allowed = kwargs.get('attempts_allowed', 1)
        self.passing_score = kwargs.get('passing_score', 70)
        self.shuffle_questions = kwargs.get('shuffle_questions', False)
        self.show_answers = kwargs.get('show_answers', True)
        self.due_date = kwargs.get('due_date')
        self.is_published = kwargs.get('is_published', False)

    def to_dict(self):
        """Convert quiz to dictionary for API responses."""
        return {
            'id': str(self.id),
            '_id': str(self.id), # For frontend compatibility
            'course_id': str(self.course_id),
            'title': self.title,
            'description': self.description,
            'time_limit': self.time_limit,
            'attempts_allowed': self.attempts_allowed,
            'passing_score': self.passing_score,
            'shuffle_questions': self.shuffle_questions,
            'show_answers': self.show_answers,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'is_published': self.is_published
        }

class Question(db.Model):
    """Question model for quizzes (SQLite Version)."""
    __tablename__ = 'questions'
    
    id = db.Column(db.Integer, primary_key=True)
    quiz_id = db.Column(db.Integer, db.ForeignKey('quizzes.id'), nullable=False)
    question_text = db.Column(db.Text, nullable=False)
    question_type = db.Column(db.String(50), default='multiple_choice')
    points = db.Column(db.Integer, default=1)
    options = db.Column(db.Text)  # JSON string
    correct_answer = db.Column(db.String(255))
    explanation = db.Column(db.Text)
    order = db.Column(db.Integer, default=0)

    def __init__(self, question_text, question_type, points=1, **kwargs):
        self.quiz_id = kwargs.get('quiz_id')
        self.question_text = question_text
        self.question_type = question_type
        self.points = points
        # Convert options list to string for storage
        opts = kwargs.get('options', [])
        self.options = json.dumps(opts) if isinstance(opts, list) else opts
        self.correct_answer = kwargs.get('correct_answer')
        self.explanation = kwargs.get('explanation', '')
        self.order = kwargs.get('order', 0)

    def to_dict(self):
        """Convert question to dictionary."""
        # Try to parse options back into a list for the frontend
        try:
            parsed_options = json.loads(self.options) if isinstance(self.options, str) else self.options
        except:
            parsed_options = self.options
            
        return {
            'id': str(self.id),
            'question_text': self.question_text,
            'question_type': self.question_type,
            'points': self.points,
            'options': parsed_options,
            'correct_answer': self.correct_answer,
            'explanation': self.explanation,
            'order': self.order
        }

class QuizAttempt(db.Model):
    """Student quiz attempt model (SQLite Version)."""
    __tablename__ = 'quiz_attempts'
    
    id = db.Column(db.Integer, primary_key=True)
    quiz_id = db.Column(db.Integer, db.ForeignKey('quizzes.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    attempt_number = db.Column(db.Integer, default=1)
    
    score = db.Column(db.Float, default=0.0)
    total_points = db.Column(db.Integer, default=0)
    earned_points = db.Column(db.Integer, default=0)
    percentage = db.Column(db.Float, default=0.0)
    passed = db.Column(db.Boolean, default=False)
    
    started_at = db.Column(db.DateTime, default=datetime.utcnow)
    completed_at = db.Column(db.DateTime, nullable=True)
    time_taken = db.Column(db.Integer, default=0)

    def __init__(self, quiz_id, student_id, **kwargs):
        self.quiz_id = quiz_id
        self.student_id = student_id
        self.attempt_number = kwargs.get('attempt_number', 1)
        self.score = kwargs.get('score', 0)
        self.total_points = kwargs.get('total_points', 0)
        self.earned_points = kwargs.get('earned_points', 0)
        self.percentage = kwargs.get('percentage', 0)
        self.passed = kwargs.get('passed', False)
        self.time_taken = kwargs.get('time_taken', 0)
        if kwargs.get('completed_at'):
            self.completed_at = kwargs.get('completed_at')

    def to_dict(self):
        """Convert quiz attempt to dictionary."""
        return {
            'id': str(self.id),
            '_id': str(self.id),
            'quiz_id': str(self.quiz_id),
            'student_id': str(self.student_id),
            'attempt_number': self.attempt_number,
            'score': self.score,
            'total_points': self.total_points,
            'earned_points': self.earned_points,
            'percentage': self.percentage,
            'passed': self.passed,
            'started_at': self.started_at.isoformat() if self.started_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'time_taken': self.time_taken
        }

class QuizAnswer(db.Model):
    """Student answer for a single question (SQLite Version)."""
    __tablename__ = 'quiz_answers'
    
    id = db.Column(db.Integer, primary_key=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey('quiz_attempts.id'), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.id'), nullable=False)
    question_text = db.Column(db.Text)
    answer = db.Column(db.Text)
    is_correct = db.Column(db.Boolean, default=False)
    points_earned = db.Column(db.Integer, default=0)
    points_possible = db.Column(db.Integer, default=1)

    def __init__(self, question_id, question_text, answer, **kwargs):
        self.attempt_id = kwargs.get('attempt_id')
        self.question_id = question_id
        self.question_text = question_text
        self.answer = str(answer)
        self.is_correct = kwargs.get('is_correct', False)
        self.points_earned = kwargs.get('points_earned', 0)
        self.points_possible = kwargs.get('points_possible', 1)

    def to_dict(self):
        """Convert answer to dictionary."""
        return {
            'id': str(self.id),
            'question_id': str(self.question_id),
            'question_text': self.question_text,
            'answer': self.answer,
            'is_correct': self.is_correct,
            'points_earned': self.points_earned,
            'points_possible': self.points_possible
        }
