# 🚀 Thinkshell LMS - Mini Learning Management System

Thinkshell is a production-level Mini Learning Management System that enables instructors and students to interact digitally for online learning.

## ✨ Features

- 🔐 **Secure Authentication** - JWT-based authentication with role-based access
- 👥 **Role-based Dashboards** - Separate interfaces for instructors and students
- 📚 **Course Management** - Create, publish, and manage courses
- 📄 **Content Delivery** - Upload PDFs, videos, and documents
- 📝 **Assignment System** - Create, submit, and grade assignments
- 📊 **Progress Tracking** - Monitor learning progress in real-time
- 🎨 **Modern UI** - Responsive design with Tailwind CSS
- 🗄️ **Relational Database** - SQLite integration

## 🛠️ Tech Stack

### Backend
- **Framework**: Python Flask with REST API
- **Database**: SQLite
- **Authentication**: JWT with bcrypt
- **Architecture**: MVC pattern with blueprints

### Frontend
- **Framework**: React.js 18
- **Styling**: Tailwind CSS
- **State Management**: Context API
- **HTTP Client**: Axios
- **Routing**: React Router v6

## 📋 Prerequisites

- Python 3.8+
- Node.js 16+
- npm or yarn
- SQLite (file-based, no separate server required)

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/thinkshell-lms.git
cd thinkshell-lms
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venvScriptsactivate
pip install -r requirements.txt
python app.py
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm start
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 📁 Project Structure

```
thinkshell-lms/
├── backend/           # Flask backend
│   ├── models/       # Database models
│   ├── controllers/  # Business logic
│   ├── routes/       # API endpoints
│   ├── middleware/   # JWT & role middleware
│   └── config/       # Configuration
├── frontend/         # React frontend
│   ├── src/
│   │   ├── pages/    # Page components
│   │   ├── context/  # Auth context
│   │   └── services/ # API services
└── README.md
```

## 🔐 Authentication Flow

1. User registers/login with credentials
2. Server validates and returns JWT token
3. Token stored in localStorage
4. Token sent in Authorization header for all requests
5. Middleware validates token and checks roles

## 📊 API Documentation

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/verify-token` - Verify JWT token

### Instructor APIs
- `POST /api/instructor/courses` - Create course
- `GET /api/instructor/courses` - Get instructor courses
- `POST /api/instructor/courses/{id}/content` - Add content
- `POST /api/instructor/courses/{id}/assignments` - Create assignment

### Student APIs
- `GET /api/student/courses` - Get available courses
- `POST /api/student/courses/{id}/enroll` - Enroll in course
- `GET /api/student/my-courses` - Get enrolled courses
- `POST /api/student/assignments/{id}/submit` - Submit assignment

## 🔒 Security Features

- ✅ Password hashing with bcrypt (12 rounds)
- ✅ JWT tokens with 24-hour expiration
- ✅ Role-based middleware
- ✅ Input validation and sanitization
- ✅ CORS configuration
- ✅ Environment variables for sensitive data

## 🧪 Testing Accounts

### Instructor
- Email: instructor@thinkshell.com
- Password: Instructor123!

### Student
- Email: student@thinkshell.com  
- Password: Student123!

## 📱 Responsive Design

The application is fully responsive and works on:
- 💻 Desktop (1920x1080)
- 💻 Laptop (1366x768)
- 📱 Tablet (768x1024)
- 📱 Mobile (375x667)

## 🚀 Deployment

### Backend (Heroku/Render)
```bash
cd backend
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:$PORT app:app
```

### Frontend (Vercel/Netlify)
```bash
cd frontend
npm run build
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

MIT License - feel free to use this project for learning or commercial purposes.

## 👥 Authors

- Your Name - Initial work

## 🙏 Acknowledgments

- SQLite community
- React.js community
- Flask community
- Tailwind CSS for beautiful UI components

## 📧 Contact

For questions or support, please open an issue in the GitHub repository.

---

Made with ❤️ by the Thinkshell Team
