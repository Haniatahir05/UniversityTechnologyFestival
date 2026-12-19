# University Technology Festival

A full-stack MERN application developed for the **CSC336 – Web Technologies** course. The University Technology Festival platform manages a three-day university technology festival, providing event discovery, participant registration, competition management, scheduling, payments, judging, and result publication.

The application integrates the functionality developed across **Task 1, Task 2, and Task 3**, while supporting four user roles: Administrator, Organizer, Participant, and Judge.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [User Roles](#user-roles)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Application Views](#application-views)
- [API Functionality](#api-functionality)
- [Database Requirements](#database-requirements)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security](#security)
- [Test Accounts](#test-accounts)
- [Project Information](#project-information)
- [Author](#author)

---

## Project Overview

The University Technology Festival application is designed to manage a three-day university technology festival.

Visitors can explore published events, while registered participants can manage their profiles, register for workshops, form competition teams, send and receive invitations, track entries, and view notifications.

Organizers can create and manage events, inspect registrations, allocate venues, assign judges, manage attendance, and publish competition results.

Administrators can configure festival settings, manage users and venues, monitor payments and refunds, review appeals, and access system reports and audit records.

The application also includes automated registration processing, waiting-list management, invitation expiry, event closing, and entry-status tracking.

---

## Key Features

### 1. Authentication and Authorization

- User registration and login.
- JWT-based authentication.
- Role-based access control.
- Protected frontend routes and backend APIs.
- Separate access permissions for Administrators, Organizers, Participants, and Judges.
- Password hashing using bcryptjs.

### 2. Event Management

- Public event catalogue.
- Event details, descriptions, fees, and registration deadlines.
- Search, filtering, sorting, and pagination.
- Organizer-specific event management.
- Event creation, editing, publication, and cancellation.
- Event capacity and occupancy tracking.
- Event registration and closing status.

### 3. Workshop Registration

- Individual workshop registration.
- Automatic confirmation or waiting-list placement.
- Registration history and status tracking.
- Entry withdrawal functionality.
- Automatic waiting-list processing when a confirmed place becomes available.

### 4. Competition Team Management

- Creation of competition teams.
- Captain-based team management.
- Invitations through registered participant email addresses.
- Accepting, declining, and revoking invitations.
- Team membership management.
- Captain transfer.
- Team entry submission with 3–5 accepted members.
- Prevention of duplicate active competition participation.
- Team roster locking during active entry.

### 5. Registration and Waiting-List Management

- Maximum of four confirmed entries per participant across the festival.
- Waiting-list entries do not consume the confirmed-entry allowance.
- Automatic waiting-list promotion when a confirmed place becomes available.
- Registration priority based on participant division and submission time.
- Event fee and event code ordering when settling multiple waiting lists.
- Preservation of registration and entry history.

### 6. Withdrawal Management

- Participants can withdraw eligible registrations before event closing.
- Organizers can withdraw registrations for their own events with a required reason.
- Automatic waiting-list settlement after eligible withdrawals.
- Withdrawal reasons and timestamps are retained in registration history.

### 7. Notifications and Notices

- Registration status notifications.
- Waiting-list promotion notifications.
- Withdrawal and expiry notifications.
- Invitation-related notifications.
- Read and unread notification tracking.
- Persistent notification history.

### 8. Organizer Registration Inspection

- View registrations for organizer-owned events.
- Monitor event capacity, occupancy, vacancies, and waiting lists.
- View confirmed participants.
- Inspect competition team rosters and captains.
- Review registration statuses and timestamps.
- Inspect withdrawal information.

### 9. Festival Scheduling and Venue Management

- Three-day festival programme.
- Venue creation and management.
- Event venue allocation.
- Session scheduling.
- Allocation conflict detection.
- Venue capacity validation.
- Judge assignment to competitions.

### 10. Payments and Refunds

- Simulated participant payments.
- Payment verification and rejection by administrators.
- Unique payment references.
- Refund entitlement tracking.
- Refund installment processing.
- Payment and refund history.
- Financial reports and statements.

### 11. Attendance Management

- Organizer-controlled attendance opening.
- Confirmed participant attendance records.
- Attendance decisions for individual participants.
- Attendance finalization.
- Protection of finalized attendance records.

### 12. Judging and Evaluation

- Judge-specific competition dashboard.
- Assigned competition access.
- Private evaluation drafts.
- Scoring based on design, execution, and impact.
- Evaluation submission and version tracking.
- Three distinct judges assigned to each competition.

### 13. Results and Appeals

- Competition result publication.
- Ranking and score calculation.
- Public result viewing.
- Participant qualification and standing information.
- Appeal submission by eligible ranked team captains.
- Administrator appeal review and decisions.
- Ranking version management after accepted appeals.

### 14. Reports and Audit History

- Administrative festival dashboard.
- Entry and registration statistics.
- Payment and refund reports.
- Financial statements.
- Audit history for important administrative and system operations.
- Tracking of actors, festival timestamps, and changes.

### 15. Automatic Event Closing

- Festival-clock-based event closing.
- Expiry of pending invitations and waiting-list entries when applicable.
- Preservation of confirmed registrations after event closing.
- Automated processing of applicable registration and entry updates.

---

## User Roles

| Role | Responsibilities |
|---|---|
| Administrator | Festival configuration, user management, venues, payments, refunds, appeals, reports, and audit history. |
| Organizer | Event creation, event management, registrations, venue allocation, judge assignment, attendance, and results. |
| Participant | Event discovery, workshop registration, competition teams, invitations, payments, withdrawals, and notifications. |
| Judge | Assigned competitions, evaluation drafts, scoring, and evaluation submission. |

---

## Technology Stack

### Frontend

- React.js
- Vite
- JavaScript
- JSX
- React Router
- Bootstrap
- CSS
- Axios

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Tokens (JWT)
- bcryptjs
- REST APIs

### Database and Hosting

- MongoDB Atlas
- Render – Backend deployment
- Vercel – Frontend deployment

### Development Tools

- Visual Studio Code
- Git
- GitHub
- npm

### Application Standards

- Time zone: Pakistan Standard Time (UTC+05:00)
- Currency: Pakistani Rupees (PKR)
- API communication: REST
- Database: MongoDB

---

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
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── package-lock.json
│
├── API Documentation.md
├── README.md
└── Credentials.md
```

---

## Installation and Setup

### Prerequisites

Make sure the following tools and accounts are available:

- Node.js and npm
- Git
- MongoDB Atlas account or another MongoDB deployment
- GitHub account
- Visual Studio Code (recommended)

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

Install the backend dependencies:

```bash
npm install
```

Create a `.env` file inside the backend folder.

Configure the following environment variables:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
ACCESS_TOKEN_SECRET=your_secure_secret
FRONTEND_URL=http://localhost:5173
```

Replace the placeholder values with your own configuration.

Start the backend development server:

```bash
npm run dev
```

If a development script is not configured, use the appropriate start command defined in `backend/package.json`.

### 3. Frontend Setup

Open another terminal in Visual Studio Code.

Navigate to the project root if necessary, then enter the frontend folder:

```bash
cd frontend
```

Install the frontend dependencies:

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

---

## Environment Variables

### Backend Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Port used by the Express server. |
| `MONGODB_URI` | MongoDB connection string. |
| `ACCESS_TOKEN_SECRET` | Secret used for JWT signing and verification. |
| `FRONTEND_URL` | Allowed frontend origin for CORS. |

### Frontend Environment Variables

| Variable | Description |
|---|---|
| `VITE_DATA_SOURCE` | Application data source (`api` or `mock`). |
| `VITE_API_URL` | Backend API base URL. |

For real backend integration, use:

```env
VITE_DATA_SOURCE=api
```

Never commit actual `.env` files or database credentials to GitHub.

---

## Application Views

The application includes views and dashboards for the following modules:

1. Home
2. Events
3. Event Details
4. Sign In
5. Register
6. Participant Dashboard
7. My Profile
8. My Teams
9. My Entries
10. Invitations
11. Notices
12. My Schedule
13. Programme
14. Organizer Dashboard
15. Event Management
16. Event Allocation
17. Event Attendance
18. Event Claims
19. Event Results
20. Judge Dashboard
21. Admin Dashboard
22. Admin Venues
23. Admin Payments
24. Admin Reports
25. Admin Appeals
26. User Management
27. Public Results

---

## API Functionality

All backend API endpoints are available under:

```text
/api
```

Authenticated requests use the following authorization header:

```http
Authorization: Bearer <token>
```

### Main API Modules

| Module | Main Functionality |
|---|---|
| Authentication | Registration, login, logout, and current user. |
| Users | User profiles, account management, and judge directory. |
| Festival | Festival configuration, clock, and dashboard. |
| Events | Event listing, creation, editing, publication, and inspection. |
| Registrations | Workshop and registration management, withdrawals, and settlement. |
| Teams | Team creation, membership, captaincy, and entry submission. |
| Invitations | Sending, accepting, declining, and revoking invitations. |
| Entries | Workshop and competition entries, history, and withdrawals. |
| Notices | Participant notices and read status. |
| Venues | Venue creation, editing, and management. |
| Scheduling | Event allocation, session management, and conflict detection. |
| Payments | Payment submission, verification, and rejection. |
| Refunds | Refund entitlements and installment processing. |
| Attendance | Attendance opening, decisions, and finalization. |
| Judge | Competition assignments and evaluations. |
| Results | Result publication, ranking, and participant standing. |
| Appeals | Appeal submission and administrative decisions. |
| Reports | Financial and entry reports. |
| Audit | Administrative and system activity history. |

For detailed API routes, HTTP methods, role permissions, request formats, and response behavior, refer to:

**`API Documentation.md`**

---

## API and Application Security

- JWT authentication for protected API endpoints.
- Role-based authorization.
- Password hashing with bcryptjs.
- Protected frontend routes.
- Server-side validation and business-rule enforcement.
- Environment variables for sensitive configuration.
- Idempotency support for applicable mutating API requests.
- Database transaction support for operations requiring consistency.
- Unique references and database constraints where applicable.

---

## Database Requirements

The application uses MongoDB with Mongoose for persistent data storage.

MongoDB Atlas is recommended for hosted deployments.

Some operations use MongoDB transactions to maintain consistency across multiple documents. Therefore, the MongoDB deployment must support transactions, such as a replica set or sharded cluster.

Database migrations must be reviewed, backed up, and tested on a separate database copy before execution.

Do not run migrations directly against production data without a verified backup.

---

## Testing

### Backend Tests

Navigate to the backend folder:

```bash
cd backend
```

Run the backend test suite:

```bash
npm test
```

### Backend Syntax Check

```bash
node --check server.js
```

### Frontend Build

Navigate to the frontend folder:

```bash
cd frontend
```

Build the frontend:

```bash
npm run build
```

### Frontend Linting

If a lint script is configured:

```bash
npm run lint
```

### Important Functionality to Verify

- User authentication and role permissions.
- Event creation and publication.
- Workshop registration and waiting-list placement.
- Competition team creation and submission.
- Invitation acceptance, rejection, and revocation.
- Participant confirmed-entry limits.
- Automatic waiting-list promotion.
- Participant and organizer withdrawals.
- Notifications and notices.
- Event scheduling and venue allocation.
- Payment verification and refund processing.
- Attendance management.
- Judge assignments and evaluations.
- Results publication and ranking.
- Appeals and administrative decisions.
- Event closing and expiry behavior.
- Audit records and reports.

---

## Deployment

The application can be deployed using the following services:

| Component | Deployment Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Source Code | GitHub |

### Backend Deployment

1. Connect the GitHub repository to Render.
2. Configure the backend root directory as `backend`.
3. Configure the appropriate build and start commands.
4. Add the required backend environment variables.
5. Ensure the MongoDB Atlas connection is configured correctly.
6. Deploy the backend service.

### Frontend Deployment

1. Connect the GitHub repository to Vercel.
2. Configure the frontend root directory as `frontend`.
3. Configure the required build settings.
4. Add the frontend environment variables.
5. Set `VITE_API_URL` to the deployed backend API URL.
6. Deploy the frontend application.

### Database Deployment

1. Create or use a MongoDB Atlas cluster.
2. Configure database access credentials.
3. Configure the network access rules.
4. Use the MongoDB connection string in the backend environment variables.
5. Ensure the deployment supports transactions.

---

## Security

- Passwords are hashed before storage.
- JWT tokens protect secured APIs.
- Role-based authorization restricts access to protected operations.
- Environment variables are used for sensitive configuration.
- Database credentials and authentication secrets must never be committed to GitHub.
- Private test credentials should be stored separately from public documentation.
- Database backups should be created before migrations or major data changes.

---

## Test Accounts

Seeded test accounts are available for application testing.
# Admin
ADMIN_NAME=Ayesha Rahman
ADMIN_EMAIL=admin.seed@utf.edu.pk
ADMIN_PASSWORD=P7qz2CsrXWadPDXPlVyeydZADoSDlzZD

# Organizer 1
ORGANIZER_1_NAME=Hamza Siddiqui
ORGANIZER_1_EMAIL=organizer1.seed@utf.edu.pk
ORGANIZER_1_PASSWORD=fxZvaLeiBf2ERBWjcnXuFJ8TWgsIDtvK

# Organizer 2
ORGANIZER_2_NAME=Sana Malik
ORGANIZER_2_EMAIL=organizer2.seed@utf.edu.pk
ORGANIZER_2_PASSWORD=emJgaOJY-if_kkrqgUCeAkf1QcKS0C04

# Judge
JUDGE_NAME=Dr. Omar Farooq
JUDGE_EMAIL=judge.seed@utf.edu.pk
JUDGE_PASSWORD=G4cmuVkqXg76zdKHY3Cpf4lsvKDnvFbW



Use the credentials provided in the private `Credentials.md` file or the authorized testing instructions.

**Important:** Do not publish real passwords, JWT secrets, or database credentials in the public repository.

---

## Project Information

| Item | Details |
|---|---|
| Project Name | University Technology Festival |
| Project Type | Full-Stack Web Application |
| Technology | MERN Stack |
| Course | CSC336 – Web Technologies |
| Implementation | Task 1, Task 2, and Task 3 |
| Database | MongoDB |
| Frontend | React.js |
| Backend | Node.js and Express.js |
| Deployment | Vercel and Render |

---

## Author

**Hania Tahir**

Software Engineering Student  
COMSATS University Islamabad, Abbottabad Campus

