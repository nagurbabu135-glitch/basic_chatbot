import os
import sys
import logging
from logging.handlers import RotatingFileHandler
from datetime import datetime, timezone
from flask import Flask, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash

# Setup logging first so it's active immediately
log_format = '%(asctime)s [%(levelname)s] %(name)s: %(message)s'
logging.basicConfig(level=logging.INFO, format=log_format)
logger = logging.getLogger("backend")

# Setup rotating file log (max 5MB, keep 3 backup logs)
log_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend.log")
try:
    file_handler = RotatingFileHandler(log_file, maxBytes=5*1024*1024, backupCount=3, encoding="utf-8")
    file_handler.setFormatter(logging.Formatter(log_format))
    logging.getLogger().addHandler(file_handler)
    logger.info("File logging initialized successfully.")
except Exception as e:
    print(f"ERROR: Could not initialize file logger: {e}", file=sys.stderr)

from config import Config
import database

# Import get_chatbot_response from chatbot.py
try:
    from chatbot import get_chatbot_response
except ImportError:
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))
    from chatbot import get_chatbot_response

# Initialize Database connection & indexes
database.init_db()

app = Flask(__name__, static_folder='.', static_url_path='')

# Request/Response logging middleware
@app.before_request
def log_request_info():
    logger.info(f"Incoming: {request.method} {request.path} - Remote IP: {request.remote_addr}")

@app.after_request
def log_response_info(response):
    logger.info(f"Outgoing: {request.method} {request.path} - Status: {response.status_code}")
    return response

# Flask Routes
@app.route('/')
def index():
    return app.send_static_file('index.html')

@app.route('/api/chat', methods=['POST'])
def api_chat():
    data = request.json or {}
    message = data.get('message', '').strip()
    rules = data.get('rules', [])
    username = data.get('username', '').strip()
    session_id = data.get('session_id', 'chat_arena')
    
    # Input validation
    if not message:
        logger.warning("Chat request rejected: Empty message.")
        return jsonify({'error': 'Message cannot be empty'}), 400
    if len(message) > 1000:
        logger.warning(f"Chat request rejected: Message length ({len(message)}) exceeds limit.")
        return jsonify({'error': 'Message exceeds 1000 characters limit'}), 400
        
    try:
        reply = get_chatbot_response(message, custom_rules=rules)
        
        # Save to MongoDB if available
        chats_col = database.get_chats_col()
        if chats_col is not None and username:
            try:
                # Use timezone-aware UTC datetime
                now_utc = datetime.now(timezone.utc)
                chats_col.insert_many([
                    {
                        'session_id': session_id,
                        'username': username,
                        'timestamp': now_utc,
                        'sender': 'user',
                        'message': message
                    },
                    {
                        'session_id': session_id,
                        'username': username,
                        'timestamp': now_utc,
                        'sender': 'bot',
                        'message': reply
                    }
                ])
            except Exception as db_err:
                logger.error(f"Error saving chat log to MongoDB: {db_err}")
                
        return jsonify({'response': reply})
    except Exception as e:
        logger.error(f"Chat API processing error: {e}", exc_info=True)
        return jsonify({'error': 'Failed to process chat response.'}), 500

@app.route('/api/auth/register', methods=['POST'])
def api_auth_register():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    
    if not username or not password:
        logger.warning("Registration failed: Missing username or password.")
        return jsonify({'error': 'Username and password are required'}), 400
    if len(username) > 50:
        logger.warning("Registration failed: Username exceeds length limit.")
        return jsonify({'error': 'Username exceeds 50 characters limit'}), 400
    if len(password) < 6:
        logger.warning("Registration failed: Password too short.")
        return jsonify({'error': 'Password must be at least 6 characters long'}), 400
        
    users_col = database.get_users_col()
    try:
        # Check if user already exists
        existing_user = users_col.find_one({'_id': username})
        if existing_user:
            logger.warning(f"Registration failed: User '{username}' already exists.")
            return jsonify({'error': 'Username already exists'}), 409
            
        hashed_pw = generate_password_hash(password)
        now_utc = datetime.now(timezone.utc)
        users_col.insert_one({
            '_id': username,
            'username': username,
            'password_hash': hashed_pw,
            'created_at': now_utc,
            'last_active': now_utc
        })
        logger.info(f"User registered successfully: '{username}'")
        return jsonify({'status': 'ok', 'username': username})
    except Exception as e:
        logger.error(f"Error registering user: {e}", exc_info=True)
        return jsonify({'error': 'Failed to register user in database'}), 500

@app.route('/api/auth/login', methods=['POST'])
def api_auth_login():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    
    if not username or not password:
        logger.warning("Login failed: Missing username or password.")
        return jsonify({'error': 'Username and password are required'}), 400
        
    users_col = database.get_users_col()
    try:
        user = users_col.find_one({'_id': username})
        if not user:
            logger.warning(f"Login failed: User '{username}' does not exist.")
            return jsonify({'error': 'Username does not exist'}), 401
            
        password_hash = user.get('password_hash')
        if not password_hash or not check_password_hash(password_hash, password):
            logger.warning(f"Login failed: Incorrect password for user '{username}'.")
            return jsonify({'error': 'Incorrect password'}), 401
            
        now_utc = datetime.now(timezone.utc)
        users_col.update_one(
            {'_id': username},
            {'$set': {'last_active': now_utc}}
        )
        logger.info(f"User logged in successfully: '{username}'")
        return jsonify({'status': 'ok', 'username': username})
    except Exception as e:
        logger.error(f"Error authenticating user: {e}", exc_info=True)
        return jsonify({'error': 'Authentication failed due to database error'}), 500

@app.route('/api/chats/history', methods=['GET'])
def api_chats_history():
    username = request.args.get('username', '').strip()
    if not username:
        logger.warning("History fetch rejected: Missing username parameter.")
        return jsonify({'error': 'Username is required'}), 400
        
    chats_col = database.get_chats_col()
    try:
        cursor = chats_col.find({'username': username}).sort('timestamp', 1)
        messages = []
        for doc in cursor:
            # Handle datetime formatting
            timestamp_val = doc.get('timestamp')
            if isinstance(timestamp_val, datetime):
                # Ensure timezone output is formatted nicely
                if timestamp_val.tzinfo is None:
                    timestamp_val = timestamp_val.replace(tzinfo=timezone.utc)
                timestamp_str = timestamp_val.isoformat()
            else:
                timestamp_str = timestamp_val
                
            messages.append({
                'sender': doc.get('sender'),
                'message': doc.get('message'),
                'timestamp': timestamp_str,
                'session_id': doc.get('session_id')
            })
        logger.info(f"Retrieved {len(messages)} history messages for user: '{username}'")
        return jsonify({'status': 'ok', 'messages': messages})
    except Exception as e:
        logger.error(f"Error fetching history: {e}", exc_info=True)
        return jsonify({'error': 'Database read failure'}), 500

if __name__ == '__main__':
    # Determine server run mode based on config env
    if Config.FLASK_ENV == "production":
        logger.info(f"Starting Waitress production WSGI server on 127.0.0.1:{Config.PORT}...")
        from waitress import serve
        serve(app, host='127.0.0.1', port=Config.PORT)
    else:
        logger.info(f"Starting Flask development server on 127.0.0.1:{Config.PORT}...")
        app.run(host='127.0.0.1', port=Config.PORT, debug=Config.DEBUG)
