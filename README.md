# University Technology Festival – MERN Application

A full-stack web application developed using the MERN stack for managing a University Technology Festival. The system provides event management, participant registration, competition team management, invitations, waiting lists, notifications, and organizer functionalities.

## Project Overview

The University Technology Festival platform allows participants to explore festival events, register for workshops, form teams for competitions, manage invitations, and track their registration status.

Organizers can manage their events, monitor registrations, view participant details, inspect team rosters, and manage registration withdrawals.

This project extends the original festival application with additional Task 2 functionality while preserving the existing Task 1 features.

## Key Features

### 1. User Authentication and Authorization
- User registration and login.
- Role-based access control.
- Separate access for Participants and Organizers.
- Protected frontend routes and backend APIs.

### 2. Event Management
- View available festival events.
- Display event details, fees, capacity, and registration deadlines.
- Organizer-specific event management.
- Registration status and capacity tracking.

### 3. Workshop Registration
- Individual workshop registration.
- Automatic confirmation or waiting-list placement.
- Registration history and status tracking.
- Withdrawal of active registrations.

### 4. Competition Team Management
- Create competition teams.
- Invite registered participants through email.
- Accept, decline, or revoke invitations.
- Captain-controlled team submission.
- Team registration with 3–5 accepted members.
- Captain transfer and team membership management.
- Restriction on duplicate active competition participation.

### 5. Registration and Waiting List System
- Maximum of four confirmed entries per participant across the festival.
- Waiting-list entries do not consume confirmed-entry allowance.
- Automatic waiting-list promotion when a confirmed place becomes available.
- Registration priority based on participant division and submission time.
- Event fee and event code ordering when settling multiple waiting lists.
- Preservation of registration history.

### 6. Withdrawal Management
- Participants can withdraw eligible registrations before event closing.
- Organizers can withdraw registrations for their own events with a required reason.
- Automatic waiting-list settlement after eligible withdrawals.
- Withdrawal reasons and timestamps are retained in registration history.

### 7. Notifications
- Registration status notifications.
- Waiting-list promotion notifications.
- Withdrawal and expiry notifications.
- Read and unread notification tracking.
- Persistent notification history.

### 8. Organizer Registration Inspection
- View registrations for organizer-owned events.
- Monitor event capacity, occupancy, and vacancies.
- View confirmed participants and waiting-list queues.
- Inspect competition team rosters and captains.
- View registration status, timestamps, and withdrawal information.

### 9. Automatic Event Closing
- Process event closing based on the festival clock.
- Expire waiting-list registrations and pending invitations when applicable.
- Preserve confirmed registrations after event closing.

## Technology Stack

### Frontend
- React.js
- Vite
- React Router
- Bootstrap
- JavaScript
- CSS

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Tokens (JWT)
- bcryptjs

### Development and Deployment Tools
- Git and GitHub
- Visual Studio Code
- Render (Backend Deployment)
- Vercel (Frontend Deployment)
- MongoDB Atlas (Database Hosting)

## Project Structure

```text
UniversityTechnologyFestival/
│
├── backend/
│   ├── Controller/
│   ├── Middleware/
│   ├── Models/
│   ├── Routes/
│   ├── scripts/
│   ├── test/
│   ├── utils/
│   ├── Connection.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── App.css
│   └── package.json
│
└── README.md
```

## Installation and Setup

### Prerequisites

Make sure the following tools are installed:

- Node.js
- npm
- MongoDB Atlas account or a compatible MongoDB deployment
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Haniatahir05/UniversityTechnologyFestival.git
```

Navigate to the project directory:

```bash
cd UniversityTechnologyFestival
```

### 2. Backend Setup

Navigate to the backend folder:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
ACCESS_TOKEN_SECRET=your_secure_secret
FRONTEND_URL=http://localhost:5173
```

Replace the placeholder values with your own configuration. Never upload real credentials or `.env` files to GitHub.

Start the backend server:

```bash
npm run dev
```

If a development script is not configured, use:

```bash
node server.js
```

### 3. Frontend Setup

Open another terminal and navigate to the frontend folder:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_DATA_SOURCE=api
VITE_API_URL=http://localhost:3000/api
```

Start the frontend development server:

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Environment Variables

### Backend

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `ACCESS_TOKEN_SECRET` | JWT signing secret |
| `FRONTEND_URL` | Allowed frontend origin |

### Frontend

| Variable | Description |
|---|---|
| `VITE_DATA_SOURCE` | Application data source (`api` or `mock`) |
| `VITE_API_URL` | Backend API base URL |

Use `VITE_DATA_SOURCE=api` for the real backend integration.

## API Functionality

The backend provides REST APIs for the following operations:

| Module | Functionality |
|---|---|
| Authentication | Registration and login |
| Events | Event listing and management |
| Registrations | Workshop and competition registration |
| Teams | Team creation and membership |
| Invitations | Send, accept, decline, and revoke invitations |
| Withdrawals | Participant and organizer withdrawals |
| Notifications | Notification listing and read status |
| Organizer Inspection | Event registration and roster inspection |

The API uses role-based authorization to restrict access to protected operations.

## Testing

Run backend tests from the backend directory:

```bash
npm test
```

Check backend JavaScript syntax when needed:

```bash
node --check server.js
```

Build the frontend:

```bash
npm run build
```

Run frontend lint checks if configured:

```bash
npm run lint
```

Important functionality to verify:

- User authentication and role permissions.
- Workshop registration and waiting-list placement.
- Competition team creation and submission.
- Invitation acceptance and rejection.
- Participant registration limits.
- Automatic waiting-list promotion.
- Participant and organizer withdrawals.
- Notifications and read status.
- Organizer registration inspection.
- Event closing and expiry behavior.

## Database Requirements

The application uses MongoDB for persistent storage.

Several Task 2 operations use MongoDB transactions to maintain consistency across multiple documents. Therefore, the MongoDB deployment must support transactions, such as a replica set or sharded cluster.

The Task 2 database migration must be reviewed, backed up, and tested on a separate database clone before production execution.

## Deployment

The application can be deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

Configure the frontend environment variables with the deployed backend API URL and configure the backend environment variables with the correct database connection and frontend origin.

## Security

- Passwords are hashed before storage.
- JWT-based authentication protects secured routes.
- Role-based authorization restricts access.
- Environment variables are used for sensitive configuration.
- Database credentials and authentication secrets must never be committed to GitHub.

## Test Accounts
ADMIN_NAME=Ayesha Rahman
ADMIN_EMAIL=admin.seed@utf.edu.pk
ADMIN_PASSWORD=P7qz2CsrXWadPDXPlVyeydZADoSDlzZD
ORGANIZER_1_NAME=Hamza Siddiqui
ORGANIZER_1_EMAIL=organizer1.seed@utf.edu.pk
ORGANIZER_1_PASSWORD=fxZvaLeiBf2ERBWjcnXuFJ8TWgsIDtvK
ORGANIZER_2_NAME=Sana Malik
ORGANIZER_2_EMAIL=organizer2.seed@utf.edu.pk
ORGANIZER_2_PASSWORD=emJgaOJY-if_kkrqgUCeAkf1QcKS0C04
JUDGE_NAME=Dr. Omar Farooq
JUDGE_EMAIL=judge.seed@utf.edu.pk
JUDGE_PASSWORD=G4cmuVkqXg76zdKHY3Cpf4lsvKDnvFbW

## Project Information

**Project:** University Technology Festival  
**Technology:** MERN Stack  
**Course:** Web Technologies  
**Implementation:** Task 1 and Task 2

## Author

**Hania Tahir**

Software Engineering Student  
COMSATS University Islamabad, Abbottabad Campus

---

