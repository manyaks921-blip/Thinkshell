from flask import jsonify
from datetime import datetime, timezone
from config.config import Config
import traceback
from utils.db_errors import is_db_unavailable_error

# ✅ Import the SQLAlchemy db and all necessary models
from extensions import db
from models.course import Course
from models.user import User
from models.content import Content
from models.assignment import Assignment
from models.enrollment import Enrollment
from models.submission import Submission
from models.progress import Progress
from sqlalchemy import or_

class InstructorController:
    """Instructor operations controller (SQLite/SQLAlchemy Version)."""

    @staticmethod
    def _to_int(value):
        """Safely convert string IDs to integers for SQLite."""
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _normalize_role(value):
        role = str(value or '').strip().lower()
        if role in ['teacher', 'faculty', 'lecturer']:
            return 'instructor'
        if role in ['administrator', 'superadmin', 'super_admin', 'root']:
            return 'admin'
        return role

    @staticmethod
    def _normalize_datetime(value):
        """Normalize mixed timestamp types to naive UTC datetimes for safe sorting."""
        if value is None:
            return None
        if isinstance(value, datetime):
            if value.tzinfo is not None:
                return value.astimezone(timezone.utc).replace(tzinfo=None)
            return value
        if isinstance(value, (int, float)):
            try:
                return datetime.utcfromtimestamp(value)
            except Exception:
                return None
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return None
            try:
                parsed = datetime.fromisoformat(raw.replace('Z', '+00:00'))
                if parsed.tzinfo is not None:
                    return parsed.astimezone(timezone.utc).replace(tzinfo=None)
                return parsed
            except Exception:
                return None
        return None
    
    # ============ COURSE MANAGEMENT ============
    @staticmethod
    def create_course(data):
        """Create a new course."""
        try:
            required_fields = ['title', 'description', 'instructor_id']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'{field} is required'}), 400
            
            course = Course(
                title=data['title'],
                description=data['description'],
                instructor_id=InstructorController._to_int(data['instructor_id']),
                category=data.get('category', 'General'),
                difficulty=data.get('difficulty', 'Beginner'),
                duration=data.get('duration', 0),
                is_published=data.get('is_published', False)
            )
            
            db.session.add(course)
            db.session.commit()
            
            return jsonify({
                'message': 'Course created successfully',
                'course': {
                    'id': str(course.id),
                    '_id': str(course.id),
                    'title': course.title,
                    'description': course.description,
                    'created_at': course.created_at.isoformat() if course.created_at else None,
                    'is_published': course.is_published
                }
            }), 201
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_courses(instructor_id):
        """Get all courses for an instructor."""
        try:
            inst_id = InstructorController._to_int(instructor_id)
            courses = Course.query.filter_by(instructor_id=inst_id).all()
            
            result = []
            for course in courses:
                course_data = course.to_dict() if hasattr(course, 'to_dict') else {
                    '_id': str(course.id),
                    'id': str(course.id),
                    'instructor_id': str(course.instructor_id),
                    'title': course.title,
                    'description': course.description,
                    'is_published': course.is_published
                }
                
                # Manual counts for SQLite
                course_data['enrollment_count'] = Enrollment.query.filter_by(course_id=course.id).count()
                course_data['content_count'] = Content.query.filter_by(course_id=course.id).count()
                
                result.append(course_data)
            
            return jsonify({'courses': result}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_course(course_id):
        """Get a single course by ID."""
        try:
            c_id = InstructorController._to_int(course_id)
            course = Course.query.get(c_id)
            
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            course_data = course.to_dict() if hasattr(course, 'to_dict') else {
                '_id': str(course.id),
                'id': str(course.id),
                'instructor_id': str(course.instructor_id),
                'title': course.title,
                'description': course.description,
                'category': course.category,
                'difficulty': course.difficulty,
                'duration': course.duration,
                'is_published': course.is_published
            }
            
            return jsonify({'course': course_data}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def update_course(course_id, data):
        """Update a course."""
        try:
            c_id = InstructorController._to_int(course_id)
            course = Course.query.get(c_id)
            
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            if 'title' in data: course.title = data['title']
            if 'description' in data: course.description = data['description']
            if 'category' in data: course.category = data['category']
            if 'difficulty' in data: course.difficulty = data['difficulty']
            if 'duration' in data: course.duration = InstructorController._to_int(data['duration'])
            
            course.updated_at = datetime.utcnow()
            db.session.commit()
            
            return jsonify({'message': 'Course updated successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def delete_course(course_id):
        """Delete a course and all related data."""
        try:
            c_id = InstructorController._to_int(course_id)
            course = Course.query.get(c_id)
            
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            # Delete all related data to match MongoDB behavior
            Content.query.filter_by(course_id=c_id).delete()
            Assignment.query.filter_by(course_id=c_id).delete()
            Enrollment.query.filter_by(course_id=c_id).delete()
            Progress.query.filter_by(course_id=c_id).delete()
            
            db.session.delete(course)
            db.session.commit()
            
            return jsonify({'message': 'Course deleted successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def toggle_publish(course_id, publish):
        """Toggle course published status."""
        try:
            c_id = InstructorController._to_int(course_id)
            course = Course.query.get(c_id)
            
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            course.is_published = publish
            course.updated_at = datetime.utcnow()
            db.session.commit()
            
            return jsonify({
                'message': f'Course {"published" if publish else "unpublished"} successfully',
                'is_published': publish
            }), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    # ============ CONTENT MANAGEMENT ============
    @staticmethod
    def get_course_contents(course_id):
        """Get all content for a course."""
        try:
            c_id = InstructorController._to_int(course_id)
            contents = Content.query.filter_by(course_id=c_id).order_by(Content.order.asc()).all()
            
            result = []
            for content in contents:
                c_data = content.to_dict() if hasattr(content, 'to_dict') else {
                    '_id': str(content.id),
                    'id': str(content.id),
                    'title': content.title,
                    'content_type': content.content_type,
                    'url': content.url,
                    'description': content.description,
                    'order': content.order
                }
                result.append(c_data)
            
            return jsonify({'contents': result}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def add_content(data):
        """Add content to course."""
        try:
            required_fields = ['course_id', 'title', 'content_type', 'url']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'{field} is required'}), 400
            
            c_id = InstructorController._to_int(data['course_id'])
            course = Course.query.get(c_id)
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            content = Content(
                course_id=c_id,
                title=data['title'],
                content_type=data['content_type'],
                url=data['url'],
                description=data.get('description', ''),
                order=data.get('order', 0)
            )
            
            db.session.add(content)
            db.session.commit()
            
            content_dict = content.to_dict() if hasattr(content, 'to_dict') else {
                '_id': str(content.id),
                'id': str(content.id),
                'title': content.title,
                'content_type': content.content_type,
                'url': content.url,
                'description': content.description,
                'order': content.order
            }
            
            return jsonify({
                'message': 'Content added successfully',
                'content': content_dict
            }), 201
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def update_content(content_id, data):
        """Update course content."""
        try:
            c_id = InstructorController._to_int(content_id)
            content = Content.query.get(c_id)
            
            if not content:
                return jsonify({'error': 'Content not found'}), 404
            
            if 'title' in data: content.title = data['title']
            if 'description' in data: content.description = data['description']
            if 'content_type' in data: content.content_type = data['content_type']
            if 'url' in data: content.url = data['url']
            if 'order' in data: content.order = data['order']
            
            content.updated_at = datetime.utcnow()
            db.session.commit()
            
            content_dict = content.to_dict() if hasattr(content, 'to_dict') else {'_id': str(content.id)}
            
            return jsonify({
                'message': 'Content updated successfully',
                'content': content_dict
            }), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def delete_content(content_id):
        """Delete course content."""
        try:
            c_id = InstructorController._to_int(content_id)
            content = Content.query.get(c_id)
            
            if not content:
                return jsonify({'error': 'Content not found'}), 404
            
            # Delete related progress records
            Progress.query.filter_by(content_id=c_id).delete()
            
            db.session.delete(content)
            db.session.commit()
            
            return jsonify({'message': 'Content deleted successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    # ============ ASSIGNMENT MANAGEMENT ============
    @staticmethod
    def get_course_assignments(course_id):
        """Get all assignments for a course."""
        try:
            c_id = InstructorController._to_int(course_id)
            assignments = Assignment.query.filter_by(course_id=c_id).order_by(Assignment.due_date.asc()).all()
            
            result = []
            for assignment in assignments:
                a_dict = assignment.to_dict() if hasattr(assignment, 'to_dict') else {
                    '_id': str(assignment.id),
                    'id': str(assignment.id),
                    'course_id': str(assignment.course_id),
                    'title': assignment.title,
                    'description': assignment.description,
                    'due_date': assignment.due_date.isoformat() if assignment.due_date else None,
                    'total_points': assignment.total_points
                }
                a_dict['submission_count'] = Submission.query.filter_by(assignment_id=assignment.id).count()
                result.append(a_dict)
            
            return jsonify({'assignments': result}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def create_assignment(data):
        """Create assignment for course."""
        try:
            required_fields = ['course_id', 'title', 'description', 'due_date']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'{field} is required'}), 400
            
            c_id = InstructorController._to_int(data['course_id'])
            course = Course.query.get(c_id)
            if not course:
                return jsonify({'error': 'Course not found'}), 404
            
            assignment = Assignment(
                course_id=c_id,
                title=data['title'],
                description=data['description'],
                due_date=datetime.fromisoformat(data['due_date'].replace('Z', '+00:00')),
                total_points=data.get('total_points', 100)
            )
            
            db.session.add(assignment)
            db.session.commit()
            
            a_dict = assignment.to_dict() if hasattr(assignment, 'to_dict') else {
                'id': str(assignment.id),
                'title': assignment.title,
                'description': assignment.description,
                'due_date': assignment.due_date.isoformat() if assignment.due_date else None,
                'total_points': assignment.total_points
            }
            
            return jsonify({
                'message': 'Assignment created successfully',
                'assignment': a_dict
            }), 201
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def update_assignment(assignment_id, data):
        """Update an assignment."""
        try:
            a_id = InstructorController._to_int(assignment_id)
            assignment = Assignment.query.get(a_id)
            
            if not assignment:
                return jsonify({'error': 'Assignment not found'}), 404
            
            if 'title' in data: assignment.title = data['title']
            if 'description' in data: assignment.description = data['description']
            if 'due_date' in data: assignment.due_date = datetime.fromisoformat(data['due_date'].replace('Z', '+00:00'))
            if 'total_points' in data: assignment.total_points = data['total_points']
            
            assignment.updated_at = datetime.utcnow()
            db.session.commit()
            
            a_dict = assignment.to_dict() if hasattr(assignment, 'to_dict') else {'_id': str(assignment.id)}
            
            return jsonify({
                'message': 'Assignment updated successfully',
                'assignment': a_dict
            }), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def delete_assignment(assignment_id):
        """Delete an assignment."""
        try:
            a_id = InstructorController._to_int(assignment_id)
            assignment = Assignment.query.get(a_id)
            
            if not assignment:
                return jsonify({'error': 'Assignment not found'}), 404
            
            # Delete related submissions
            Submission.query.filter_by(assignment_id=a_id).delete()
            
            db.session.delete(assignment)
            db.session.commit()
            
            return jsonify({'message': 'Assignment deleted successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_assignment_submissions(assignment_id):
        """Get all submissions for an assignment with student details."""
        try:
            a_id = InstructorController._to_int(assignment_id)
            assignment = Assignment.query.get(a_id)
            if not assignment:
                return jsonify({'error': 'Assignment not found'}), 404

            submissions = Submission.query.filter_by(assignment_id=a_id).order_by(Submission.submitted_at.desc()).all()

            formatted_submissions = []
            for submission in submissions:
                student = User.query.get(submission.student_id)
                role = InstructorController._normalize_role(student.role if student else '')
                if not student or role != 'student':
                    continue

                formatted_submissions.append({
                    'id': str(submission.id),
                    'assignment_id': str(assignment_id),
                    'assignment_title': assignment.title,
                    'student_id': str(student.id),
                    'student_name': student.full_name or 'Unknown',
                    'student_email': student.email,
                    'submission_url': submission.submission_url,
                    'submitted_at': submission.submitted_at.isoformat() if submission.submitted_at else None,
                    'grade': submission.grade,
                    'feedback': submission.feedback or '',
                    'status': submission.status or 'submitted'
                })

            return jsonify({
                'assignment': {
                    'id': str(assignment_id),
                    'title': assignment.title
                },
                'submissions': formatted_submissions
            }), 200

        except Exception as e:
            print(f"Error in get_assignment_submissions: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_enrolled_students(course_id):
        """Get enrolled students for a course."""
        try:
            c_id = InstructorController._to_int(course_id)
            enrollments = Enrollment.query.filter_by(course_id=c_id).all()
            
            students = []
            for enrollment in enrollments:
                student = User.query.get(enrollment.student_id)
                role = InstructorController._normalize_role(student.role if student else '')
                if not student or role != 'student':
                    continue

                students.append({
                    'id': str(student.id),
                    'full_name': student.full_name or 'Unknown',
                    'email': student.email,
                    'enrolled_at': enrollment.enrolled_at.isoformat() if enrollment.enrolled_at else None,
                    'progress': enrollment.progress,
                    'last_activity': enrollment.last_activity.isoformat() if enrollment.last_activity else None
                })
            
            return jsonify({'students': students}), 200
            
        except Exception as e:
            print(f"Error in get_enrolled_students: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def get_course_progress(course_id):
        """Get course progress for all students."""
        try:
            c_id = InstructorController._to_int(course_id)
            
            contents_count = Content.query.filter_by(course_id=c_id).count()
            enrollments = Enrollment.query.filter_by(course_id=c_id).all()
            assignments = Assignment.query.filter_by(course_id=c_id).all()
            assignment_by_id = {a.id: a for a in assignments}
            assignment_ids = list(assignment_by_id.keys())
            
            progress_data = []
            for enrollment in enrollments:
                student = User.query.get(enrollment.student_id)
                role = InstructorController._normalize_role(student.role if student else '')
                
                if not student or role != 'student':
                    continue

                # Count completed progress items for this student in this course
                completed = Progress.query.filter_by(student_id=student.id, course_id=c_id, completed=True).count()
                progress_percentage = (completed / contents_count * 100) if contents_count > 0 else 0
                
                # Calculate assignment grades
                submissions = Submission.query.filter(
                    Submission.student_id == student.id,
                    Submission.assignment_id.in_(assignment_ids),
                    Submission.grade.isnot(None)
                ).all()
                
                total_points = 0
                earned_points = 0
                for submission in submissions:
                    assignment = assignment_by_id.get(submission.assignment_id)
                    if assignment:
                        total_points += getattr(assignment, 'total_points', 100)
                        earned_points += getattr(submission, 'grade', 0)
                
                average_grade = (earned_points / total_points * 100) if total_points > 0 else 0
                
                progress_data.append({
                    'student_id': str(student.id),
                    'student_name': student.full_name or 'Student',
                    'completed_items': completed,
                    'total_items': contents_count,
                    'progress_percentage': round(progress_percentage, 2),
                    'average_grade': round(average_grade, 2),
                    'submissions_count': len(submissions),
                    'last_activity': enrollment.last_activity.isoformat() if enrollment.last_activity else None
                })
            
            return jsonify({'progress': progress_data}), 200
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @staticmethod
    def get_course_feedback(course_id, instructor_id):
        """Get star ratings and feedback comments for a course."""
        try:
            c_id = InstructorController._to_int(course_id)
            inst_id = InstructorController._to_int(instructor_id)
            
            instructor = User.query.get(inst_id)
            instructor_role = InstructorController._normalize_role(instructor.role if instructor else '')

            course_query = Course.query.filter_by(id=c_id)
            if instructor_role != 'admin':
                course_query = course_query.filter_by(instructor_id=inst_id)
                
            course = course_query.first()
            if not course:
                return jsonify({'error': 'Course not found or unauthorized'}), 404

            # Find enrollments with feedback or ratings
            enrollments = Enrollment.query.filter(
                Enrollment.course_id == c_id,
                or_(
                    Enrollment.rating.between(1, 5),
                    Enrollment.feedback != '',
                    Enrollment.feedback.isnot(None)
                )
            ).all()

            feedback_items = []
            for enrollment in enrollments:
                student = User.query.get(enrollment.student_id)
                role = InstructorController._normalize_role(student.role if student else '')
                if not student or role != 'student':
                    continue

                rating = enrollment.rating
                feedback_text = str(enrollment.feedback or '').strip()
                
                if rating is None and not feedback_text:
                    continue

                feedback_items.append({
                    'student_id': str(student.id),
                    'student_name': student.full_name or 'Unknown',
                    'student_email': student.email,
                    'rating': rating,
                    'feedback': feedback_text,
                    'feedback_updated_at': enrollment.feedback_updated_at.isoformat() if enrollment.feedback_updated_at else None,
                    'enrolled_at': enrollment.enrolled_at.isoformat() if enrollment.enrolled_at else None,
                    'progress': enrollment.progress
                })

            # Sort by feedback_updated_at OR enrolled_at
            feedback_items.sort(
                key=lambda item: (
                    InstructorController._normalize_datetime(item.get('feedback_updated_at'))
                    or InstructorController._normalize_datetime(item.get('enrolled_at'))
                    or datetime.min
                ),
                reverse=True
            )

            ratings = [item.get('rating') for item in feedback_items if isinstance(item.get('rating'), int)]
            average_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

            return jsonify({
                'feedback': feedback_items,
                'summary': {
                    'average_rating': average_rating,
                    'ratings_count': len(ratings),
                    'total_feedback': len(feedback_items)
                }
            }), 200

        except Exception as e:
            print(f"Error in get_course_feedback: {e}")
            traceback.print_exc()
            return jsonify({'error': str(e)}), 500
    
    @staticmethod
    def grade_submission(submission_id, data):
        """Grade student submission."""
        try:
            if 'grade' not in data:
                return jsonify({'error': 'Grade is required'}), 400
            
            sub_id = InstructorController._to_int(submission_id)
            submission = Submission.query.get(sub_id)
            
            if not submission:
                return jsonify({'error': 'Submission not found'}), 404
                
            submission.grade = data['grade']
            submission.feedback = data.get('feedback', '')
            submission.status = 'graded'
            submission.graded_at = datetime.utcnow()
            
            db.session.commit()
            
            return jsonify({'message': 'Submission graded successfully'}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500