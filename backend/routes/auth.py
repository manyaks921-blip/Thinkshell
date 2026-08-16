from flask import Blueprint, request, jsonify
from controllers.auth_controller import AuthController

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    return AuthController.register(data)

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    return AuthController.login(data)

@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json()
    return AuthController.forgot_password(data)

@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    data = request.get_json()
    return AuthController.reset_password(data)

@auth_bp.route('/verify-token', methods=['GET'])
def verify_token():
    return AuthController.verify_token()

@auth_bp.route('/profile', methods=['GET'])
def get_profile():
    return AuthController.get_profile()

@auth_bp.route('/profile', methods=['PUT'])
def update_profile():
    data = request.get_json()
    return AuthController.update_profile(data)
