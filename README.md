# 🤖 AI Chatbot Playground

A premium, interactive web-based Chatbot Playground featuring a dynamic Python-driven backend, a witty AI conversational agent, custom behavioral rule injection, and a robust self-healing MongoDB history log.

---

## ✨ Features

- **🔒 Secure Credentials Authentication**:
  - Integrated Login and Sign Up screen directly in the UI.
  - Safe password hashing and salting using `werkzeug.security`.
- **🍃 Self-Healing MongoDB Connection**:
  - Automatically establishes connection pools with lazy resolution on request.
  - Gracefully handles offline states, auto-reconnecting on the fly if MongoDB is restarted or initialized post-boot.
- **🎨 Glassmorphic Interface & Drawer UI**:
  - Fully responsive web layout with a collapsed "Rules & Config" sidebar drawer.
  - Dynamic visual emoji watermark wallpaper patterns.
  - Smooth animation transitions and clean dark-mode aesthetics.
- **💬 Daily Chat History**:
  - Chat logs are stored in MongoDB with timezone-aware UTC timestamps.
  - History is automatically fetched, grouped by date, and rendered in the config drawer upon logging in.
- **🎭 Witty Conversational Persona**:
  - Custom rules parser that loads user-defined logical statements and overrides AI replies.
  - An intelligent, witty, and humorous AI tone leveraging the Pollinations AI inference API.
- **🚀 Production WSGI Server Integration**:
  - Served via Flask's developer engine in local dev mode, or utilizing Multi-threaded Waitress WSGI server in production.

---

## 🛠️ Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (Custom Variables, Flexbox/Grid, Animations), JavaScript (ES6+ Fetch APIs).
- **Backend**: Flask (Python 3), Waitress (WSGI production server), Pymongo.
- **Database**: MongoDB (v4.0+).
- **Inference Service**: Pollinations AI text endpoint.

---

## ⚙️ Environment Configuration

Create a `.env` file in the root directory of the application:

```env
# Server Port (default: 5000)
PORT=5000

# Environment Mode (development / production)
FLASK_ENV=production

# MongoDB Connection Parameters
MONGODB_URI=mongodb://127.0.0.1:27017/
DATABASE_NAME=chatbot_db
```

---

## 🚀 How to Run Locally

### 1. Prerequisite Setup
Ensure you have **Python 3.8+** and **MongoDB** installed and running on your system.

### 2. Install Dependencies
Navigate to the root directory and install python packages:
```bash
pip install -r requirements.txt
```

### 3. Run the Server
Run the Flask/Waitress backend:
```bash
python app.py
```

### 4. Launch in Browser
Open your browser and navigate to:
```text
http://127.0.0.1:5000/
```
