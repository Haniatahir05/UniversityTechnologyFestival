# University Technology Festival

A MERN Stack web application developed for the CSC336 Web Technologies Terminal Examination.

## Project Overview

The University Technology Festival application manages a three-day university technology festival. It allows visitors to explore published events, participants to manage their accounts, organizers to manage their events, and administrators to configure festival settings.

## Technology Stack

- MongoDB Atlas
- Express.js
- React.js
- Node.js
- Bootstrap
- React Router
- Axios

## Application Views

1. Home
2. Events
3. Event Details
4. Sign In
5. Register
6. Participant Dashboard
7. My Profile
8. Organizer Dashboard
9. Manage Events
10. Admin Dashboard
11. Users

## User Roles

- Participant
- Organizer
- Administrator
- Judge

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
```

### 2. Install frontend dependencies

```bash
cd frontend
npm install
```

### 3. Install backend dependencies

```bash
cd ../backend
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the backend folder and configure:

- PORT
- MONGODB_URI
- JWT_SECRET

### 5. Run the backend

```bash
npm run dev
```

### 6. Run the frontend

Open another terminal:

```bash
cd frontend
npm run dev
```

## Developer

Developed as an individual MERN project for CSC336 – Web Technologies.
