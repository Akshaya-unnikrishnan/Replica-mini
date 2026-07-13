import os
from flask import Flask, request, jsonify, session, send_from_directory
from flask_pymongo import PyMongo
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, decode_token
import logging
from datetime import datetime

# Set up logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s',
                    handlers=[logging.FileHandler("app.log"), logging.StreamHandler()])
logger = logging.getLogger(__name__)

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend'),
            template_folder=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend'))

# Configure CORS
CORS(app, supports_credentials=True, origins=["chrome-extension://*", "http://localhost:5000",
                                              "http://127.0.0.1:5000", "https://replica-453220.el.r.appspot.com"])

# Phishing URLs to legitimate sites mapping
url_mapping = {
    'http://goog1e-login.com': 'https://www.google.com',
    'http://amazon-secure-payment.com': 'https://www.amazon.com',
    'http://faceboook-verification.com': 'https://www.facebook.com',
    'http://tw1tter-security.com': 'https://www.twitter.com',
    'http://bankofamerica-login-secure.com': 'https://www.bankofamerica.com',
    'http://paypal-security-check.com': 'https://www.paypal.com',
    'http://microsoft-support-online.com': 'https://www.microsoft.com',
    'http://apple-id-verification.com': 'https://www.apple.com',
    'http://netflix-billing-update.com': 'https://www.netflix.com',
    'http://linkedin-job-alert.com': 'https://www.linkedin.com'
}

app.secret_key = os.environ.get('SECRET_KEY', 'your_secret_key')
app.config['MONGO_URI'] = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/url_checker')
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'your-jwt-secret-key')

mongo = PyMongo(app)
bcrypt = Bcrypt(app)
jwt = JWTManager(app)

# Serve frontend files
@app.route('/')
@app.route('/<path:filename>')
def serve_frontend(filename='index.html'):
    return send_from_directory(app.template_folder, filename)

@app.route('/favicon.ico')
def favicon():
    return '', 204

@app.route('/register', methods=['POST'])
def register():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400

        username = data.get('username')
        email = data.get('email')
        password = data.get('password')

        if not all([username, email, password]):
            return jsonify({'error': 'Missing required fields'}), 400

        if mongo.db.users.find_one({'email': email}):
            return jsonify({'error': 'Email already exists'}), 400

        hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')
        mongo.db.users.insert_one({
            'username': username,
            'email': email,
            'password': hashed_password,
            'enable': True
        })
        logger.info(f"New user registered: {email}")
        return jsonify({'message': 'User registered successfully'})
    except Exception as e:
        logger.error(f"Registration error: {str(e)}")
        return jsonify({'error': 'Registration failed'}), 500

@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400

        email = data.get('email')
        password = data.get('password')

        if not all([email, password]):
            return jsonify({'error': 'Missing email or password'}), 400

        user = mongo.db.users.find_one({'email': email})
        if user and bcrypt.check_password_hash(user['password'], password):
            session['user'] = {'username': user['username'], 'email': user['email']}
            logger.info(f"User logged in: {email}")
            return jsonify({
                'message': 'Login successful',
                'user': {
                    'username': user['username'],
                    'email': user['email'],
                    'enable': user.get('enable', False)
                }
            })
        else:
            return jsonify({'error': 'Invalid email or password'}), 401
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500

@app.route('/token', methods=['POST'])
def get_token():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400

        email = data.get('email')
        password = data.get('password')

        if not all([email, password]):
            return jsonify({'error': 'Missing email or password'}), 400

        user = mongo.db.users.find_one({'email': email})
        if user and bcrypt.check_password_hash(user['password'], password):
            access_token = create_access_token(identity=email)
            logger.info(f"Token generated for user: {email}")
            return jsonify({
                'message': 'Login successful',
                'token': access_token,
                'user': {
                    'username': user['username'],
                    'email': user['email'],
                    'enable': user.get('enable', False)
                }
            })
        else:
            return jsonify({'error': 'Invalid email or password'}), 401
    except Exception as e:
        logger.error(f"Token generation error: {str(e)}")
        return jsonify({'error': 'Authentication failed'}), 500

@app.route('/user', methods=['GET'])
def get_user():
    user = get_user_from_session_or_token()
    return jsonify({'user': user if user else None})

def get_user_from_session_or_token():
    if 'user' in session:
        user = mongo.db.users.find_one({'email': session['user']['email']})
        if user:
            return {'username': user['username'], 'email': user['email'], 'enable': user.get('enable', False)}

    auth_header = request.headers.get('Authorization')
    if auth_header and auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
        try:
            decoded = decode_token(token)
            user = mongo.db.users.find_one({'email': decoded['sub']})
            if user:
                return {'username': user['username'], 'email': user['email'], 'enable': user.get('enable', False)}
        except Exception as e:
            logger.error(f"JWT token error: {str(e)}")
    return None

@app.route('/enable', methods=['POST'])
def enable_option():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No JSON data provided'}), 400

        email = data.get('email')
        enable_status = data.get('enable')

        if email is None or enable_status is None:
            return jsonify({'error': 'Missing email or enable status'}), 400

        result = mongo.db.users.update_one(
            {'email': email},
            {'$set': {'enable': enable_status}}
        )

        if result.matched_count == 0:
            return jsonify({'error': 'User not found'}), 404

        logger.info(f"Enable option updated for {email}: {enable_status}")
        return jsonify({'message': 'Enable option updated'})
    except Exception as e:
        logger.error(f"Error updating enable option: {str(e)}")
        return jsonify({'error': 'Failed to update enable option'}), 500

@app.route('/check_url', methods=['GET'])
def check_url():
    try:
        url = request.args.get('url', '')
        if not url:
            return jsonify({'error': 'URL parameter is required'}), 400

        # Get user information from session or token
        user = get_user_from_session_or_token()
        email = user['email'] if user else None

        logger.info(f"Checking URL: {url} for user: {email}")

        if url in url_mapping:
            # Log the phishing attempt
            mongo.db.history.insert_one({
                'user': email,
                'url': url,
                'status': 'phishing',
                'timestamp': datetime.utcnow()
            })
            return jsonify({
                'status': 'fake',
                'message': 'This appears to be a phishing site. Redirecting to the real site.',
                'redirect': url_mapping[url]
            })

        # Log the legitimate URL
        mongo.db.history.insert_one({
            'user': email,
            'url': url,
            'status': 'legitimate',
            'timestamp': datetime.utcnow()
        })

        return jsonify({'status': 'legitimate', 'message': 'This website appears to be legitimate.', 'url': url})

    except Exception as e:
        logger.error(f"Error in check_url: {str(e)}")
        return jsonify({'error': str(e)}), 500

from flask_jwt_extended import jwt_required

@app.route('/history', methods=['GET'])
@jwt_required()
def get_history():
    try:
        user = get_user_from_session_or_token()
        if not user:
            return jsonify({'error': 'Unauthorized'}), 401

        email = user['email']
        history = list(mongo.db.history.find({'user': email}, {'_id': 0}).sort('timestamp', -1))
        logger.info(f"History retrieved for user: {email}")
        return jsonify({'history': history})
    except Exception as e:
        logger.error(f"Error retrieving history: {str(e)}")
        return jsonify({'error': 'Failed to retrieve history'}), 500
    
# Add this endpoint to your main.py file

@app.route('/clear_history', methods=['POST'])
@jwt_required()
def clear_history():
    try:
        user = get_user_from_session_or_token()
        if not user:
            return jsonify({'error': 'Unauthorized'}), 401

        email = user['email']
        result = mongo.db.history.delete_many({'user': email})
        logger.info(f"History cleared for user: {email}, {result.deleted_count} entries removed")
        return jsonify({'message': f'Successfully cleared {result.deleted_count} history entries'})
    except Exception as e:
        logger.error(f"Error clearing history: {str(e)}")
        return jsonify({'error': 'Failed to clear history'}), 500

@app.route('/logout', methods=['GET'])
def logout():
    if 'user' in session:
        logger.info(f"User logged out: {session['user']['email']}")
        session.pop('user', None)
    return jsonify({'message': 'Logged out'})

@app.route('/options', methods=['OPTIONS'])
def options():
    return '', 200

@app.errorhandler(Exception)
def handle_exception(e):
    logger.error(f"Unhandled exception: {str(e)}")
    return jsonify({'error': 'An unexpected error occurred'}), 500

if __name__ == '__main__':
    try:
        app.run(host='0.0.0.0', port=5000, debug=True)
    except Exception as e:
        logger.critical(f"Failed to start server: {str(e)}")