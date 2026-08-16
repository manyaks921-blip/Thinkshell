from flask import jsonify, request
from datetime import datetime
from config.config import Config
from extensions import db
import traceback
from utils.db_errors import is_db_unavailable_error

# ✅ Import all necessary SQLAlchemy models
from models.course import Course
from models.user import User
from models.content import Content
from models.enrollment import Enrollment
from models.progress import Progress
from models.assignment import Assignment
from models.submission import Submission
from models.quiz import Quiz, QuizAttempt, Question

class StudentController:
    """Student operations controller - SQLite/SQLAlchemy Version."""

    @staticmethod
    def _to_int(value):
        """Safely convert string IDs to integers for SQLite."""
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _resolve_instructor_name(instructor_id):
        """Resolve instructor name using SQLAlchemy."""
        inst_id = StudentController._to_int(instructor_id)
        if not inst_id:
            return 'Unknown'
        
        try:
            instructor = User.query.get(inst_id)
            if instructor and str(getattr(instructor, 'role', '')).lower() in ['instructor', 'admin']:
                return getattr(instructor, 'full_name', 'Unknown') or getattr(instructor, 'name', 'Unknown')
        except Exception:
            pass
        return 'Unknown'

    @staticmethod
    def _normalize_role(value):
        role = str(value or '').strip().lower()
        if role in ['teacher', 'faculty', 'lecturer']:
            return 'instructor'
        if role in ['administrator', 'superadmin', 'super_admin', 'root']:
            return 'admin'
        return role

    @staticmethod
    def _calculate_completion(course_id, student_id):
        """Calculate completion percentage for a student in a course."""
        c_id = StudentController._to_int(course_id)
        s_id = StudentController._to_int(student_id)

        total_items = Content.query.filter_by(course_id=c_id).count()
        if total_items <= 0:
            return 0, 0, 0.0

        completed_items = Progress.query.filter_by(
            student_id=s_id, 
            course_id=c_id, 
            completed=True
        ).count()
        
        completed_items = min(completed_items, total_items)
        percentage = round((completed_items / total_items) * 100, 2)
        return total_items, completed_items, percentage
    
    @staticmethod
    def get_available_courses():
        """Get all published courses."""
        try:
            courses = Course.query.filter_by(is_published=True).all()
            
            formatted_courses = []
            for course in courses:
                c_dict = course.to_dict() if hasattr(course, 'to_dict') else {
                    '_id': str(course.id),
                    'id': str(course.id),
                    'title': course.title,
                    'description': course.description,
                    'instructor_id': str(course.instructor_id),
                    'category': getattr(course, 'category', 'General'),
                    'difficulty': getattr(course, 'difficulty', 'Beginner'),
                    'duration': getattr(course, 'duration', 0)
                }
                
                c_dict['instructor_name'] = StudentController._resolve_instructor_name(course.instructor_id)
                c_dict['enrollment_count'] = Enrollment.query.filter_by(course_id=course.id).count()
                
                formatted_courses.append(c_dict)
            
            return jsonify({'courses': formatted_courses}), 200
            
        except Exception as e:
            print(f"Error in get_available_courses: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def enroll_course(course_id, student_id):
        """Enroll in a course."""
        try:
            print(f"Enrolling student {student_id} in course {course_id}")
            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)
            
            # Check if already enrolled
            existing = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            
            if existing:
                print(f"Student already enrolled in course {course_id}")
                return jsonify({
                    'message': 'Already enrolled in this course',
                    'already_enrolled': True,
                    'enrollment_id': str(existing.id)
                }), 200
            
            # Check if course exists and is published
            course = Course.query.get(c_id)
            if not course:
                print(f"Course {course_id} not found")
                return jsonify({'error': 'Course not found'}), 404
            
            if not getattr(course, 'is_published', False):
                print(f"Course {course_id} is not published")
                return jsonify({'error': 'Course is not available for enrollment'}), 403
            
            # Create enrollment
            enrollment = Enrollment(course_id=c_id, student_id=s_id)
            db.session.add(enrollment)
            db.session.commit()
            
            print(f"Enrollment created with ID: {enrollment.id}")
            
            return jsonify({
                'message': 'Successfully enrolled in course',
                'enrollment_id': str(enrollment.id)
            }), 201
            
        except Exception as e:
            print(f"Error in enroll_course: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def unenroll_course(course_id, student_id):
        """Remove a student's enrollment from a course."""
        try:
            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)
            if not c_id or not s_id:
                return jsonify({'error': 'Invalid course or student id'}), 400

            enrollment = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            if not enrollment:
                return jsonify({'error': 'Not enrolled in this course'}), 404

            db.session.delete(enrollment)
            db.session.commit()

            return jsonify({
                'message': 'Enrollment removed successfully',
                'course_id': str(c_id)
            }), 200
        except Exception as e:
            print(f"Error in unenroll_course: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_my_courses(student_id):
        """Get enrolled courses for student."""
        try:
            print(f"🔍 Fetching enrolled courses for student: {student_id}")
            s_id = StudentController._to_int(student_id)
            
            enrollments = Enrollment.query.filter_by(student_id=s_id).all()
            print(f"📊 Found {len(enrollments)} enrollments")
            
            courses = []
            for enrollment in enrollments:
                try:
                    c_id = enrollment.course_id
                    print(f"Processing enrollment for course: {c_id}")
                    
                    course = Course.query.get(c_id)
                    
                    if not course:
                        print(f"⚠️ Course {c_id} not found, marking enrollment for deletion")
                        db.session.delete(enrollment)
                        continue
                    
                    # Format course data
                    course_dict = {
                        '_id': str(course.id),
                        'id': str(course.id),
                        'title': getattr(course, 'title', 'Untitled'),
                        'description': getattr(course, 'description', ''),
                        'instructor_id': str(course.instructor_id),
                        'category': getattr(course, 'category', 'General'),
                        'difficulty': getattr(course, 'difficulty', 'Beginner'),
                        'duration': getattr(course, 'duration', 0),
                        'is_published': getattr(course, 'is_published', False),
                        'created_at': course.created_at.isoformat() if course.created_at else None,
                        
                        'enrolled_at': enrollment.enrolled_at.isoformat() if enrollment.enrolled_at else None,
                        'progress': enrollment.progress,
                        'rating': enrollment.rating,
                        'feedback': enrollment.feedback,
                        'feedback_updated_at': enrollment.feedback_updated_at.isoformat() if enrollment.feedback_updated_at else None
                    }
                    
                    # Get instructor name
                    course_dict['instructor_name'] = StudentController._resolve_instructor_name(course.instructor_id)
                    
                    # Get content count
                    course_dict['content_count'] = Content.query.filter_by(course_id=c_id).count()
                    
                    courses.append(course_dict)
                    print(f"✅ Added course: {course_dict['title']}")
                    
                except Exception as e:
                    print(f"❌ Error processing enrollment: {e}")
                    traceback.print_exc()
                    continue
            
            # Commit any auto-deletions of invalid enrollments
            db.session.commit()
            
            print(f"✅ Returning {len(courses)} courses")
            return jsonify({'courses': courses}), 200
            
        except Exception as e:
            print(f"❌ FATAL ERROR in get_my_courses: {str(e)}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_course_content(course_id, student_id):
        """Get content for a course."""
        try:
            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)
            
            enrollment = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            if not enrollment:
                return jsonify({'error': 'Not enrolled in this course'}), 403
            
            contents = Content.query.filter_by(course_id=c_id).order_by(Content.order.asc()).all()
            
            # Get completed content IDs
            completed_progress = Progress.query.filter_by(student_id=s_id, course_id=c_id, completed=True).all()
            completed_ids = [str(p.content_id) for p in completed_progress]
            
            # Format response
            formatted_contents = []
            for content in contents:
                formatted_contents.append({
                    '_id': str(content.id),
                    'id': str(content.id),
                    'title': content.title,
                    'description': getattr(content, 'description', ''),
                    'content_type': content.content_type,
                    'url': content.url,
                    'order': content.order,
                    'completed': str(content.id) in completed_ids
                })
            
            return jsonify({'contents': formatted_contents}), 200
            
        except Exception as e:
            print(f"Error in get_course_content: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_assignments(course_id, student_id):
        """Get assignments for a course."""
        try:
            print(f"🔍 Fetching assignments for course {course_id} and student {student_id}")
            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)
            
            enrollment = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            if not enrollment:
                print(f"❌ Student {student_id} not enrolled in course {course_id}")
                return jsonify({'error': 'Not enrolled in this course'}), 403
            
            assignments = Assignment.query.filter_by(course_id=c_id).order_by(Assignment.due_date.asc()).all()
            print(f"📚 Found {len(assignments)} assignments")
            
            formatted_assignments = []
            for assignment in assignments:
                assignment_dict = {
                    '_id': str(assignment.id),
                    'id': str(assignment.id),
                    'title': assignment.title,
                    'description': getattr(assignment, 'description', ''),
                    'due_date': assignment.due_date.isoformat() if assignment.due_date else None,
                    'total_points': getattr(assignment, 'total_points', 100)
                }
                
                # Get submission if exists
                submission = Submission.query.filter_by(assignment_id=assignment.id, student_id=s_id).first()
                
                if submission:
                    assignment_dict['submission'] = {
                        'id': str(submission.id),
                        'submitted_at': submission.submitted_at.isoformat() if submission.submitted_at else None,
                        'grade': submission.grade,
                        'feedback': submission.feedback,
                        'status': submission.status
                    }
                else:
                    assignment_dict['submission'] = None
                
                formatted_assignments.append(assignment_dict)
            
            print(f"✅ Returning {len(formatted_assignments)} assignments")
            return jsonify({'assignments': formatted_assignments}), 200
            
        except Exception as e:
            print(f"❌ Error in get_assignments: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def submit_course_feedback(course_id, student_id, data):
        """Create or update feedback for a student's enrolled course."""
        try:
            if not isinstance(data, dict):
                return jsonify({'error': 'Invalid feedback payload'}), 400

            rating_raw = data.get('rating')
            if rating_raw is None:
                return jsonify({'error': 'Rating is required'}), 400

            try:
                rating = int(rating_raw)
            except (TypeError, ValueError):
                return jsonify({'error': 'Rating must be an integer between 1 and 5'}), 400

            if rating < 1 or rating > 5:
                return jsonify({'error': 'Rating must be between 1 and 5'}), 400

            feedback = str(data.get('feedback', '') or '').strip()
            if len(feedback) > 1000:
                return jsonify({'error': 'Feedback must be 1000 characters or fewer'}), 400

            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)

            enrollment = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            if not enrollment:
                return jsonify({'error': 'Not enrolled in this course'}), 403

            enrollment_progress = getattr(enrollment, 'progress', 0) or 0.0

            total_items, completed_items, calculated_progress = StudentController._calculate_completion(c_id, s_id)

            completion_percentage = max(enrollment_progress, calculated_progress)
            if getattr(enrollment, 'completed', False) is True:
                completion_percentage = 100.0

            if completion_percentage < 100:
                return jsonify({
                    'error': 'You can submit a review only after completing the course.',
                    'progress_percentage': round(completion_percentage, 2),
                    'completed_items': completed_items,
                    'total_items': total_items
                }), 403

            now = datetime.utcnow()
            enrollment.rating = rating
            enrollment.feedback = feedback
            enrollment.feedback_updated_at = now
            enrollment.last_activity = now
            db.session.commit()

            return jsonify({
                'message': 'Feedback submitted successfully',
                'feedback': {
                    'course_id': str(course_id),
                    'rating': rating,
                    'feedback': feedback,
                    'feedback_updated_at': now.isoformat()
                }
            }), 200

        except Exception as e:
            print(f"Error in submit_course_feedback: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_quizzes(course_id, student_id):
        """Get quizzes for a course."""
        try:
            print(f"🔍 Fetching quizzes for course {course_id} and student {student_id}")
            c_id = StudentController._to_int(course_id)
            s_id = StudentController._to_int(student_id)
            
            enrollment = Enrollment.query.filter_by(course_id=c_id, student_id=s_id).first()
            if not enrollment:
                print(f"❌ Student {student_id} not enrolled in course {course_id}")
                return jsonify({'error': 'Not enrolled in this course'}), 403
            
            quizzes = Quiz.query.filter_by(course_id=c_id, is_published=True).all()
            print(f"📚 Found {len(quizzes)} quizzes")
            
            formatted_quizzes = []
            for quiz in quizzes:
                # Get student's attempts
                attempts = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=s_id).order_by(QuizAttempt.attempt_number.desc()).all()
                
                attempts_count = len(attempts)
                last_attempt = attempts[0] if attempts else None
                has_submitted = attempts_count > 0
                
                # Calculate questions and points
                questions_count = Question.query.filter_by(quiz_id=quiz.id).count()
                total_points = db.session.query(db.func.sum(Question.points)).filter_by(quiz_id=quiz.id).scalar() or 0
                
                quiz_dict = {
                    'id': str(quiz.id),
                    '_id': str(quiz.id),
                    'title': quiz.title,
                    'description': getattr(quiz, 'description', ''),
                    'time_limit': getattr(quiz, 'time_limit', 30),
                    'attempts_allowed': getattr(quiz, 'attempts_allowed', 1),
                    'passing_score': getattr(quiz, 'passing_score', 70),
                    'due_date': quiz.due_date.isoformat() if quiz.due_date else None,
                    'questions_count': questions_count,
                    'total_points': total_points,
                    'is_published': quiz.is_published,
                    'attempts_count': attempts_count,
                    'attempts_left': 0 if has_submitted else 1,
                    'last_score': getattr(last_attempt, 'percentage', None) if last_attempt else None,
                    'last_passed': getattr(last_attempt, 'passed', None) if last_attempt else None,
                    'can_attempt': not has_submitted
                }
                formatted_quizzes.append(quiz_dict)
            
            print(f"✅ Returning {len(formatted_quizzes)} quizzes")
            return jsonify({'quizzes': formatted_quizzes}), 200
            
        except Exception as e:
            print(f"❌ Error in get_quizzes: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def submit_assignment(assignment_id, student_id, data):
        """Submit assignment."""
        try:
            if 'submission_url' not in data:
                return jsonify({'error': 'Submission URL is required'}), 400
            
            a_id = StudentController._to_int(assignment_id)
            s_id = StudentController._to_int(student_id)
            
            existing = Submission.query.filter_by(assignment_id=a_id, student_id=s_id).first()
            
            if existing:
                existing.submission_url = data['submission_url']
                existing.submitted_at = datetime.utcnow()
                existing.status = 'submitted'
                db.session.commit()
                return jsonify({'message': 'Assignment resubmitted successfully'}), 200
            else:
                submission = Submission(
                    assignment_id=a_id,
                    student_id=s_id,
                    submission_url=data['submission_url'],
                    status='submitted'
                )
                db.session.add(submission)
                db.session.commit()
                
                return jsonify({
                    'message': 'Assignment submitted successfully',
                    'submission_id': str(submission.id)
                }), 201
            
        except Exception as e:
            print(f"Error in submit_assignment: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_progress(student_id):
        """Get overall progress for student."""
        try:
            print(f"Fetching progress for student: {student_id}")
            s_id = StudentController._to_int(student_id)
            
            # Get all enrollments
            enrollments = Enrollment.query.filter_by(student_id=s_id).all()
            
            progress_data = []
            for enrollment in enrollments:
                try:
                    c_id = enrollment.course_id
                    course = Course.query.get(c_id)
                    
                    if course:
                        contents_count = Content.query.filter_by(course_id=c_id).count()
                        completed_count = Progress.query.filter_by(student_id=s_id, course_id=c_id, completed=True).count()
                        
                        progress_percentage = (completed_count / contents_count * 100) if contents_count > 0 else 0
                        
                        # Get assignments and grades
                        assignments = Assignment.query.filter_by(course_id=c_id).all()
                        assignment_ids = [a.id for a in assignments]
                        
                        submissions = Submission.query.filter(
                            Submission.student_id == s_id,
                            Submission.assignment_id.in_(assignment_ids)
                        ).all()
                        
                        grades = [s.grade for s in submissions if s.grade is not None]
                        average_grade = sum(grades) / len(grades) if grades else None
                        
                        progress_data.append({
                            'course_id': str(c_id),
                            'course_title': course.title,
                            'enrolled_at': enrollment.enrolled_at.isoformat() if enrollment.enrolled_at else None,
                            'completed_items': completed_count,
                            'total_items': contents_count,
                            'progress_percentage': round(progress_percentage, 2),
                            'average_grade': round(average_grade, 2) if average_grade else None,
                            'last_activity': enrollment.last_activity.isoformat() if enrollment.last_activity else None
                        })
                except Exception as e:
                    print(f"Error processing enrollment for progress: {e}")
                    continue
            
            return jsonify({'progress': progress_data}), 200
            
        except Exception as e:
            print(f"Error in get_progress: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def mark_content_complete(content_id, student_id):
        """Mark content as completed."""
        try:
            c_id = StudentController._to_int(content_id)
            s_id = StudentController._to_int(student_id)
            
            content = Content.query.get(c_id)
            if not content:
                return jsonify({'error': 'Content not found'}), 404
            
            course_id = content.course_id
            
            progress = Progress.query.filter_by(student_id=s_id, content_id=c_id).first()
            
            if progress:
                progress.completed = True
                progress.completed_at = datetime.utcnow()
            else:
                progress = Progress(
                    student_id=s_id,
                    course_id=course_id,
                    content_id=c_id,
                    completed=True,
                    completed_at=datetime.utcnow()
                )
                db.session.add(progress)
            
            # Commit the progress first so calculation below sees it
            db.session.commit()
            
            # Update course progress in enrollment
            contents_count, completed_count, progress_percentage = StudentController._calculate_completion(course_id, s_id)
            
            enrollment = Enrollment.query.filter_by(student_id=s_id, course_id=course_id).first()
            if enrollment:
                enrollment.progress = progress_percentage
                enrollment.completed = progress_percentage >= 100
                if progress_percentage >= 100:
                    enrollment.completed_at = datetime.utcnow()
                enrollment.last_activity = datetime.utcnow()
                db.session.commit()
            
            return jsonify({
                'message': 'Content marked as completed',
                'progress': round(progress_percentage, 2)
            }), 200
            
        except Exception as e:
            print(f"Error in mark_content_complete: {e}")
            traceback.print_exc()
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
