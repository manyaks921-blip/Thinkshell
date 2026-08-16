from flask import Blueprint, request
from controllers.admin_controller import AdminController
from middleware.auth_middleware import token_required, admin_required

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


def _current_admin_id():
    current_user = getattr(request, 'current_user', {}) or {}
    current_id = current_user.get('id')
    if current_id is None:
        current_id = current_user.get('_id')
    return str(current_id) if current_id is not None else None


@admin_bp.route('/summary', methods=['GET'])
@token_required
@admin_required
def get_summary():
    return AdminController.get_summary()


@admin_bp.route('/performance', methods=['GET'])
@token_required
@admin_required
def get_performance():
    return AdminController.get_performance()


@admin_bp.route('/settings', methods=['GET'])
@token_required
@admin_required
def get_settings():
    return AdminController.get_settings()


@admin_bp.route('/settings', methods=['PATCH'])
@token_required
@admin_required
def update_settings():
    data = request.get_json() or {}
    return AdminController.update_settings(data)


@admin_bp.route('/announcement', methods=['GET'])
@token_required
def get_announcement():
    return AdminController.get_announcement()


@admin_bp.route('/users', methods=['GET'])
@token_required
@admin_required
def get_users():
    role = request.args.get('role')
    search = request.args.get('search')
    return AdminController.get_users(role=role, search=search)


@admin_bp.route('/users/<user_id>', methods=['GET'])
@token_required
@admin_required
def get_user(user_id):
    return AdminController.get_user(user_id)


@admin_bp.route('/users/<user_id>', methods=['PATCH'])
@token_required
@admin_required
def update_user(user_id):
    data = request.get_json() or {}
    admin_user_id = _current_admin_id()
    return AdminController.update_user(user_id, data, admin_user_id=admin_user_id)


@admin_bp.route('/users/<user_id>/status', methods=['PATCH'])
@token_required
@admin_required
def update_user_status(user_id):
    data = request.get_json() or {}
    admin_user_id = _current_admin_id()
    return AdminController.update_user_status(user_id, data, admin_user_id=admin_user_id)


@admin_bp.route('/users/<user_id>/reset-password', methods=['PATCH'])
@token_required
@admin_required
def reset_user_password(user_id):
    data = request.get_json() or {}
    return AdminController.reset_user_password(user_id, data)


@admin_bp.route('/users/activate-all', methods=['PATCH'])
@token_required
@admin_required
def activate_all_inactive():
    role = request.args.get('role')
    search = request.args.get('search')
    return AdminController.activate_all_inactive(role=role, search=search)


@admin_bp.route('/users/<user_id>', methods=['DELETE'])
@token_required
@admin_required
def delete_user(user_id):
    admin_user_id = _current_admin_id()
    return AdminController.delete_user(user_id, admin_user_id=admin_user_id)
