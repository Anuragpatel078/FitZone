# FITZONE - Premium 3D Gym Membership Platform

A futuristic gym membership and management platform with immersive 3D experience.

## Project Structure

```
FITZONE/
│
├── client/                  # React Frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── routes/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   ├── animations/
│   │   ├── three/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── server/                  # Node.js/Express Backend
│   ├── src/
│   │   ├── config/
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── app.js
│   ├── server.js
│   └── package.json
│
├── docs/
│   └── PRD.md
│
├── .gitignore
└── README.md
```

## Technology Stack

### Frontend
- **React.js** - UI library
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **React Router DOM** - Routing
- **Axios** - API client
- **Lucide React** - Icons
- **Three.js** & **React Three Fiber** - 3D graphics
- **GSAP** - Animations
- **Framer Motion** - UI animations
- **Lenis** - Smooth scrolling

### Backend
- **Node.js** - Runtime
- **Express.js** - Web framework
- **MongoDB Atlas** - Database
- **Mongoose** - ODM
- **JWT** - Authentication
- **bcrypt** - Password hashing
- **Express-validator** - Input validation
- **Cookie Parser** - Cookie handling
- **CORS** - Cross-origin support
- **Helmet** - Security headers
- **Morgan** - Logging
- **Nodemon** - Development

## Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn
- MongoDB Atlas account

### Installation

#### Frontend (Client)
```bash
cd client
npm install
npm run dev
```
Frontend runs on: http://localhost:5173

#### Backend (Server)
```bash
cd server
cp .env.example .env
# Configure .env file
npm run dev
```
Backend runs on: http://localhost:5000

## Environment Variables

### Client (.env.example)
- `VITE_API_URL` - Backend API URL
- `VITE_APP_NAME` - Application name
- `VITE_APP_VERSION` - Version string

### Server (.env.example)
- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - JWT secret key
- `JWT_EXPIRE` - Token expiration (e.g., 7d)
- `CLIENT_URL` - Client URL for CORS
- `COOKIE_SECRET` - Cookie encryption secret
- `RAZORPAY_KEY_ID` - Razorpay test/live public key ID
- `RAZORPAY_KEY_SECRET` - Razorpay secret key (server-only)
- `RAZORPAY_WEBHOOK_SECRET` - Razorpay webhook secret (server-only)
- `MEMBERSHIP_EXPIRY_CRON` - Optional expiry cron expression (default: hourly)

## API Endpoints

### Health Check
- `GET /api/v1/health` - Server health status

### Razorpay Payments

See [docs/RAZORPAY_INTEGRATION.md](docs/RAZORPAY_INTEGRATION.md) for the
test-mode setup, API contract, webhook configuration, and frontend checkout
integration contract.

## Development

### Available Scripts

#### Client
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run linter

#### Server
- `npm run dev` - Start development server with nodemon
- `npm start` - Start production server

## Brand Configuration

- **Primary Color**: #D0F529
- **Secondary Color**: #CAEF41
- **Background**: #0B0B0D
- **Card Background**: #1C1C20
- **Text**: #FFFFFF

## Design System

See [docs/PRD.md](docs/PRD.md) for complete product requirements and design specifications.

## License

MIT