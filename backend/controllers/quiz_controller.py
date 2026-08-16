from flask import jsonify, request
from datetime import datetime
from config.config import Config

# Assuming these models will be updated to SQLAlchemy next
from models.quiz import Quiz, QuizAttempt, QuizAnswer, Question
from models.course import Course
from models.user import User
# You will likely need an Enrollment model for SQLite
from models.enrollment import Enrollment 

from extensions import db
import random
import traceback
from utils.db_errors import is_db_unavailable_error

class QuizController:
    """Quiz and assessment operations controller (SQLite/SQLAlchemy Version)."""
    
    @staticmethod
    def _to_int(value, default=None):
        """Safely convert values to int for SQLite IDs."""
        try:
            return int(value)
        except (TypeError, ValueError):
            return default

    @staticmethod
    def _find_enrollment(course_id, student_id):
        """Find enrollment using SQLAlchemy."""
        c_id = QuizController._to_int(course_id)
        s_id = QuizController._to_int(student_id)
        if not c_id or not s_id:
            return None
        return Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
    
    # ============ INSTRUCTOR: QUIZ MANAGEMENT ============
    
    @staticmethod
    def create_quiz(data):
        """Create a new quiz with questions."""
        try:
            required_fields = ['course_id', 'title', 'description']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'{field} is required'}), 400
            
            course_id = QuizController._to_int(data['course_id'])
            course = Course.query.get(course_id)
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            # 1. Create Quiz Base
            quiz = Quiz(
                course_id=course.id,
                title=data['title'],
                description=data['description'],
                time_limit=QuizController._to_int(data.get('time_limit', 30), 30),
                attempts_allowed=QuizController._to_int(data.get('attempts_allowed', 1), 1),
                passing_score=QuizController._to_int(data.get('passing_score', 70), 70),
                shuffle_questions=data.get('shuffle_questions', False),
                show_answers=data.get('show_answers', True),
                is_published=data.get('is_published', False)
            )
            
            if data.get('due_date'):
                quiz.due_date = datetime.fromisoformat(data['due_date'].replace('Z', '+00:00'))
            
            db.session.add(quiz)
            
            # ✅ FIX: Hard commit to force SQLite to generate and assign the quiz.id
            db.session.commit() 
            
            # 2. Process Questions (Relational Table)
            questions_list = []
            try:
                for idx, q_data in enumerate(data.get('questions', [])):
                    question = Question(
                        quiz_id=quiz.id,  # This will now 100% be a valid integer
                        question_text=q_data['question_text'],
                        question_type=q_data.get('question_type', 'multiple_choice'),
                        points=q_data.get('points', 1),
                        options=q_data.get('options', []),
                        correct_answer=q_data.get('correct_answer'),
                        explanation=q_data.get('explanation', ''),
                        order=idx
                    )
                    db.session.add(question)
                    questions_list.append(question)
                
                db.session.commit()
            
            except Exception as question_error:
                # If question creation fails, delete the quiz we just created to keep DB clean
                db.session.rollback()
                db.session.delete(quiz)
                db.session.commit()
                raise question_error # Pass the error out to be caught by the main except block
            
            return jsonify({
                'message': 'Quiz created successfully',
                'quiz': {
                    'id': str(quiz.id),
                    'title': quiz.title,
                    'description': quiz.description,
                    'questions_count': len(questions_list),
                    'total_points': sum(q.points for q in questions_list),
                    'time_limit': quiz.time_limit,
                    'due_date': quiz.due_date.isoformat() if quiz.due_date else None,
                    'is_published': quiz.is_published
                }
            }), 201
            
        except Exception as e:
            print(f"Quiz creation error: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_course_quizzes(course_id):
        """Get all quizzes for a course."""
        try:
            c_id = QuizController._to_int(course_id)
            quizzes = Quiz.query.filter_by(course_id=c_id).order_by(Quiz.created_at.desc()).all()
            
            result = []
            for quiz in quizzes:
                questions = Question.query.filter_by(quiz_id=quiz.id).all()
                attempt_count = QuizAttempt.query.filter_by(quiz_id=quiz.id).count()
                
                result.append({
                    'id': str(quiz.id),
                    '_id': str(quiz.id), # Frontend compatibility
                    'course_id': str(quiz.course_id),
                    'title': quiz.title,
                    'description': quiz.description,
                    'questions_count': len(questions),
                    'total_points': sum(q.points for q in questions),
                    'attempt_count': attempt_count,
                    'time_limit': quiz.time_limit,
                    'is_published': quiz.is_published,
                    'created_at': quiz.created_at.isoformat() if quiz.created_at else None
                })
            
            return jsonify({'quizzes': result}), 200
            
        except Exception as e:
            if is_db_unavailable_error(e):
                return jsonify({'quizzes': []}), 200
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_quiz(quiz_id):
        """Get a single quiz with questions (for instructor)."""
        try:
            q_id = QuizController._to_int(quiz_id)
            quiz = Quiz.query.get(q_id)
            
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            questions = Question.query.filter_by(quiz_id=quiz.id).order_by(Question.order).all()
            
            quiz_data = quiz.to_dict() if hasattr(quiz, 'to_dict') else {
                'id': str(quiz.id),
                '_id': str(quiz.id),
                'course_id': str(quiz.course_id),
                'title': quiz.title,
                'description': quiz.description,
                'time_limit': quiz.time_limit,
                'attempts_allowed': quiz.attempts_allowed,
                'passing_score': quiz.passing_score,
                'shuffle_questions': quiz.shuffle_questions,
                'show_answers': quiz.show_answers,
                'is_published': quiz.is_published
            }
            
            quiz_data['questions'] = [q.to_dict() if hasattr(q, 'to_dict') else {
                'id': str(q.id),
                'question_text': q.question_text,
                'question_type': q.question_type,
                'points': q.points,
                'options': q.options,
                'correct_answer': q.correct_answer,
                'explanation': q.explanation,
                'order': q.order
            } for q in questions]
            
            quiz_data['total_points'] = sum(q.points for q in questions)
            
            return jsonify({'quiz': quiz_data}), 200
            
        except Exception as e:
            if is_db_unavailable_error(e):
                return jsonify({'quiz_title': 'Quiz', 'total_points': 0}), 200
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def update_quiz(quiz_id, data):
        """Update quiz details and replace questions."""
        try:
            q_id = QuizController._to_int(quiz_id)
            quiz = Quiz.query.get(q_id)
            
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            # Update basic fields
            for field in ['title', 'description', 'shuffle_questions', 'show_answers', 'is_published']:
                if field in data:
                    setattr(quiz, field, data[field])
                    
            for field in ['time_limit', 'attempts_allowed', 'passing_score']:
                if field in data:
                    setattr(quiz, field, QuizController._to_int(data[field]))
            
            if 'due_date' in data:
                quiz.due_date = datetime.fromisoformat(data['due_date'].replace('Z', '+00:00'))
            
            quiz.updated_at = datetime.utcnow()
            
            # Handle Questions (Delete old, insert new to ensure clean sync)
            if 'questions' in data:
                Question.query.filter_by(quiz_id=quiz.id).delete()
                
                for idx, q_data in enumerate(data['questions']):
                    question = Question(
                        quiz_id=quiz.id,
                        question_text=q_data['question_text'],
                        question_type=q_data.get('question_type', 'multiple_choice'),
                        points=q_data.get('points', 1),
                        options=q_data.get('options', []),
                        correct_answer=q_data.get('correct_answer'),
                        explanation=q_data.get('explanation', ''),
                        order=idx
                    )
                    db.session.add(question)
            
            db.session.commit()
            return jsonify({'message': 'Quiz updated successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def delete_quiz(quiz_id):
        """Delete a quiz and all attempts."""
        try:
            q_id = QuizController._to_int(quiz_id)
            quiz = Quiz.query.get(q_id)
            
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            # SQLAlchemy relationships with cascade='all, delete-orphan' 
            # usually handle this, but explicit deletion is safer during migration
            Question.query.filter_by(quiz_id=quiz.id).delete()
            
            attempts = QuizAttempt.query.filter_by(quiz_id=quiz.id).all()
            for attempt in attempts:
                QuizAnswer.query.filter_by(attempt_id=attempt.id).delete()
                db.session.delete(attempt)
                
            db.session.delete(quiz)
            db.session.commit()
            
            return jsonify({'message': 'Quiz deleted successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def toggle_publish(quiz_id, publish):
        """Publish or unpublish a quiz."""
        try:
            q_id = QuizController._to_int(quiz_id)
            quiz = Quiz.query.get(q_id)
            
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            quiz.is_published = publish
            quiz.updated_at = datetime.utcnow()
            db.session.commit()
            
            return jsonify({
                'message': f'Quiz {"published" if publish else "unpublished"} successfully',
                'is_published': publish
            }), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_quiz_results(quiz_id):
        """Get all student attempts and results for a quiz."""
        try:
            q_id = QuizController._to_int(quiz_id)
            quiz = Quiz.query.get(q_id)
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            questions = Question.query.filter_by(quiz_id=quiz.id).all()
            total_points = sum(q.points for q in questions)
            
            attempts = QuizAttempt.query.filter_by(quiz_id=quiz.id).order_by(QuizAttempt.completed_at.desc()).all()
            
            results = []
            for attempt in attempts:
                student = User.query.get(attempt.student_id)
                results.append({
                    'attempt_id': str(attempt.id),
                    'student_id': str(attempt.student_id),
                    'student_name': student.full_name if student else 'Unknown',
                    'student_email': student.email if student else 'Unknown',
                    'attempt_number': attempt.attempt_number,
                    'score': attempt.score,
                    'earned_points': attempt.earned_points,
                    'total_points': total_points,
                    'percentage': attempt.percentage,
                    'passed': attempt.passed,
                    'started_at': attempt.started_at.isoformat() if attempt.started_at else None,
                    'completed_at': attempt.completed_at.isoformat() if attempt.completed_at else None,
                    'time_taken': attempt.time_taken
                })
            
            stats = {
                'total_attempts': len(attempts),
                'unique_students': len(set(a.student_id for a in attempts)),
                'average_score': sum(a.percentage for a in attempts) / len(attempts) if attempts else 0,
                'passing_rate': sum(1 for a in attempts if a.passed) / len(attempts) * 100 if attempts else 0,
                'highest_score': max((a.percentage for a in attempts), default=0),
                'lowest_score': min((a.percentage for a in attempts), default=0)
            }
            
            return jsonify({
                'quiz_title': quiz.title,
                'total_points': total_points,
                'passing_score': quiz.passing_score,
                'statistics': stats,
                'results': results
            }), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # ============ STUDENT: QUIZ ATTEMPTS ============
    
    @staticmethod
    def get_student_quizzes(student_id, course_id=None):
        """Get available quizzes for a student."""
        try:
            s_id = QuizController._to_int(student_id)
            query = Quiz.query.filter_by(is_published=True)
            
            if course_id:
                query = query.filter_by(course_id=QuizController._to_int(course_id))
                
            quizzes = query.order_by(Quiz.due_date.asc()).all()
            
            result = []
            for quiz in quizzes:
                enrollment = QuizController._find_enrollment(quiz.course_id, s_id)
                if not enrollment:
                    continue
                
                attempts = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=s_id).order_by(QuizAttempt.attempt_number.desc()).all()
                attempts_count = len(attempts)
                last_attempt = attempts[0] if attempts else None
                has_submitted = attempts_count > 0
                
                questions = Question.query.filter_by(quiz_id=quiz.id).all()
                total_points = sum(q.points for q in questions)
                
                result.append({
                    'id': str(quiz.id),
                    'title': quiz.title,
                    'description': quiz.description,
                    'time_limit': quiz.time_limit,
                    'attempts_allowed': 1, # Kept hardcoded per original logic
                    'passing_score': quiz.passing_score,
                    'due_date': quiz.due_date.isoformat() if quiz.due_date else None,
                    'questions_count': len(questions),
                    'total_points': total_points,
                    'attempts_count': attempts_count,
                    'attempts_left': 0 if has_submitted else 1,
                    'last_score': last_attempt.percentage if last_attempt else None,
                    'last_passed': last_attempt.passed if last_attempt else None,
                    'can_attempt': not has_submitted
                })
            
            return jsonify({'quizzes': result}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def start_quiz(quiz_id, student_id):
        """Start a quiz attempt."""
        try:
            q_id = QuizController._to_int(quiz_id)
            s_id = QuizController._to_int(student_id)
            
            quiz = Quiz.query.get(q_id)
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            if not quiz.is_published:
                return jsonify({'error': 'Quiz is not available'}), 403
            
            enrollment = QuizController._find_enrollment(quiz.course_id, s_id)
            if not enrollment:
                return jsonify({'error': 'You are not enrolled in this course'}), 403
            
            attempts_count = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=s_id).count()
            if attempts_count >= 1:
                return jsonify({'error': 'Quiz already submitted. You cannot attempt it again.'}), 403
            
            questions = Question.query.filter_by(quiz_id=quiz.id).all()
            q_list = [q.to_dict() if hasattr(q, 'to_dict') else {
                'id': str(q.id),
                'question_text': q.question_text,
                'question_type': q.question_type,
                'points': q.points,
                'options': q.options,
                'order': q.order # Note: correct_answer excluded explicitly here
            } for q in questions]
            
            if quiz.shuffle_questions:
                random.shuffle(q_list)
            
            return jsonify({
                'quiz': {
                    'id': str(quiz.id),
                    'title': quiz.title,
                    'description': quiz.description,
                    'time_limit': quiz.time_limit,
                    'questions': q_list,
                    'attempt_number': attempts_count + 1
                }
            }), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def submit_quiz(quiz_id, student_id, data):
        """Submit quiz answers and calculate score."""
        try:
            q_id = QuizController._to_int(quiz_id)
            s_id = QuizController._to_int(student_id)
            
            quiz = Quiz.query.get(q_id)
            if not quiz:
                return jsonify({'error': 'Quiz not found'}), 404
            
            questions = Question.query.filter_by(quiz_id=quiz.id).all()
            # Map by 'order' index to match frontend's 'question_index' logic
            questions_map = {str(q.order): q for q in questions}
            
            earned_points = 0
            total_points = sum(q.points for q in questions)
            
            attempts_count = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=s_id).count()
            
            # Create attempt record base first
            attempt = QuizAttempt(
                quiz_id=quiz.id,
                student_id=s_id,
                attempt_number=attempts_count + 1,
                time_taken=data.get('time_taken', 0),
                completed_at=datetime.utcnow()
            )
            db.session.add(attempt)
            db.session.commit() # Safely get attempt.id
            
            detailed_answers = []
            
            try:
                for answer_data in data.get('answers', []):
                    question_idx = str(answer_data.get('question_index'))
                    question = questions_map.get(question_idx)
                    
                    if not question:
                        continue
                    
                    student_answer = answer_data.get('answer', '')
                    correct_answer = question.correct_answer or ''
                    points = question.points
                    
                    # Evaluation Logic
                    is_correct = False
                    if question.question_type == 'multiple_choice':
                        is_correct = str(student_answer) == str(correct_answer)
                    elif question.question_type == 'true_false':
                        is_correct = str(student_answer).lower() == str(correct_answer).lower()
                    elif question.question_type == 'short_answer':
                        is_correct = str(student_answer).strip().lower() == str(correct_answer).strip().lower()
                    
                    points_earned = points if is_correct else 0
                    earned_points += points_earned
                    
                    # Save answer row
                    db_answer = QuizAnswer(
                        attempt_id=attempt.id,
                        question_id=question.id,
                        question_text=question.question_text,
                        answer=str(student_answer),
                        is_correct=is_correct,
                        points_earned=points_earned,
                        points_possible=points
                    )
                    db.session.add(db_answer)
                    
                    detailed_answers.append({
                        'question_text': question.question_text,
                        'your_answer': student_answer,
                        'correct_answer': correct_answer if quiz.show_answers else None,
                        'is_correct': is_correct,
                        'points_earned': points_earned,
                        'points_possible': points,
                        'explanation': question.explanation if quiz.show_answers else None
                    })
                
                # Finalize Attempt Score
                percentage = (earned_points / total_points * 100) if total_points > 0 else 0
                passed = percentage >= quiz.passing_score
                
                attempt.score = percentage
                attempt.total_points = total_points
                attempt.earned_points = earned_points
                attempt.percentage = percentage
                attempt.passed = passed
                
                db.session.commit()
                
            except Exception as e:
                db.session.rollback()
                db.session.delete(attempt)
                db.session.commit()
                raise e
            
            return jsonify({
                'message': 'Quiz submitted successfully',
                'attempt_id': str(attempt.id),
                'score': percentage,
                'earned_points': earned_points,
                'total_points': total_points,
                'passed': passed,
                'passing_score': quiz.passing_score,
                'answers': detailed_answers if quiz.show_answers else None
            }), 200
            
        except Exception as e:
            print(f"Quiz submission error: {e}")
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_attempt_results(attempt_id, student_id):
        """Get detailed results for a specific attempt."""
        try:
            a_id = QuizController._to_int(attempt_id)
            s_id = QuizController._to_int(student_id)
            
            attempt = QuizAttempt.query.get(a_id)
            if not attempt:
                return jsonify({'error': 'Attempt not found'}), 404
            
            if attempt.student_id != s_id:
                return jsonify({'error': 'Unauthorized'}), 403
            
            quiz = Quiz.query.get(attempt.quiz_id)
            answers = QuizAnswer.query.filter_by(attempt_id=attempt.id).all()
            
            attempt_data = attempt.to_dict() if hasattr(attempt, 'to_dict') else {
                'id': str(attempt.id),
                'quiz_id': str(attempt.quiz_id),
                'student_id': str(attempt.student_id),
                'score': attempt.score,
                'earned_points': attempt.earned_points,
                'total_points': attempt.total_points,
                'percentage': attempt.percentage,
                'passed': attempt.passed,
                'time_taken': attempt.time_taken,
                'completed_at': attempt.completed_at.isoformat() if attempt.completed_at else None
            }
            
            attempt_data['answers'] = [ans.to_dict() if hasattr(ans, 'to_dict') else {
                'question_text': ans.question_text,
                'answer': ans.answer,
                'is_correct': ans.is_correct,
                'points_earned': ans.points_earned,
                'points_possible': ans.points_possible
            } for ans in answers]
            
            return jsonify({
                'attempt': attempt_data,
                'quiz_title': quiz.title if quiz else 'Unknown Quiz',
                'show_answers': quiz.show_answers if quiz else True
            }), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
