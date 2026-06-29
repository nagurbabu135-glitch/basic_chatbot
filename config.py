import os
from dotenv import load_dotenv

# Load env variables from .env if present
load_dotenv()

class Config:
    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "chatbot_db")
    PORT = int(os.getenv("PORT", 5000))
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = FLASK_ENV == "development"
