import logging
from pymongo import MongoClient, ASCENDING
from config import Config

logger = logging.getLogger(__name__)

# Private variables to track connection pooling
_db_client = None
_db = None

# Transient In-Memory Fallback Stores
_in_memory_users = {}
_in_memory_chats = []

class SimulatedCursor:
    """Simulates a PyMongo cursor object for history queries."""
    def __init__(self, results):
        self.results = results

    def sort(self, field, direction=1):
        try:
            # Sort results by the specified field keys
            self.results.sort(key=lambda x: x.get(field))
        except Exception:
            pass
        return self

    def __iter__(self):
        return iter(self.results)

class SimulatedCollection:
    """Simulates a PyMongo collection for transient/in-memory fallback mode."""
    def __init__(self, data_store, is_users=False):
        self.data = data_store
        self.is_users = is_users

    def find_one(self, filter_dict):
        key = filter_dict.get('_id')
        if self.is_users:
            if key in self.data:
                return self.data[key]
        return None

    def insert_one(self, document):
        if self.is_users:
            key = document.get('_id')
            self.data[key] = document
        else:
            self.data.append(document)
        return document

    def update_one(self, filter_dict, update_dict, upsert=False):
        key = filter_dict.get('_id')
        if self.is_users:
            if key not in self.data:
                if upsert:
                    self.data[key] = {'_id': key, 'username': key}
                else:
                    return
            set_fields = update_dict.get('$set', {})
            for k, v in set_fields.items():
                self.data[key][k] = v

    def insert_many(self, documents):
        if not self.is_users:
            self.data.extend(documents)
        return documents

    def find(self, filter_dict):
        username = filter_dict.get('username')
        if not self.is_users:
            results = [doc for doc in self.data if doc.get('username') == username]
            return SimulatedCursor(results)
        return SimulatedCursor([])

def get_db_client():
    global _db_client, _db
    if _db_client is not None:
        try:
            # Verify the active connection is healthy
            _db_client.server_info()
            return _db_client
        except Exception:
            _db_client = None
            _db = None
            
    try:
        logger.info(f"Dynamically connecting to MongoDB at {Config.MONGODB_URI}...")
        _db_client = MongoClient(Config.MONGODB_URI, serverSelectionTimeoutMS=1000)
        _db_client.server_info()  # check if reachable
        _db = _db_client[Config.DATABASE_NAME]
        
        # Verify compound performance indexes
        _db['chats'].create_index([("username", ASCENDING), ("timestamp", ASCENDING)])
        return _db_client
    except Exception as e:
        logger.warning(f"Database connection failed: {e}. Falling back to transient in-memory store.")
        _db_client = None
        _db = None
        return None

def get_users_col():
    client = get_db_client()
    if client is not None:
        return _db['users']
    # Fallback to simulated collection
    return SimulatedCollection(_in_memory_users, is_users=True)

def get_chats_col():
    client = get_db_client()
    if client is not None:
        return _db['chats']
    # Fallback to simulated collection
    return SimulatedCollection(_in_memory_chats, is_users=False)

def get_db_status():
    return get_db_client() is not None

def init_db():
    get_db_client()
