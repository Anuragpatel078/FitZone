# FITZONE – PRODUCT REQUIREMENTS DOCUMENT (PRD)

**Project Name:** FITZONE  
**Product:** 3D Interactive Gym Membership & Management Platform  
**Version:** 2.0  
**Status:** Ready for Development

---

# 1. PROJECT OVERVIEW

FITZONE is a premium, futuristic gym membership and management platform designed to provide an immersive 3D website experience.

The platform will allow users to explore gym facilities, register accounts, purchase gym memberships, make secure payments through Razorpay and manage their memberships through a personalized dashboard.

The platform will also provide a dedicated admin dashboard for managing users, membership plans, transactions and gym operations.

The main objective is to combine an engaging 3D fitness experience with a functional, secure and scalable gym management system.

# 2. TECHNOLOGY STACK

## Frontend
- React.js
- Vite
- Tailwind CSS
- React Router DOM
- Axios
- Redux Toolkit (if shared application state requires it)

## 3D and Animation
- Three.js
- React Three Fiber
- Drei
- GSAP
- GSAP ScrollTrigger
- Motion for React
- Lenis Smooth Scroll

## Backend
- Node.js
- Express.js
- REST APIs
- Mongoose

## Database
- MongoDB Atlas

## Authentication
- JWT
- bcrypt
- HTTP-only secure cookies
- Role-based access control

## Payment
- Razorpay

## Storage
- Cloudinary for profile images and gym media.

## Development Tools
- Google Stitch: UI/UX design.
- Google Antigravity: AI coding agent.
- Postman: API testing.
- Git and GitHub: Version control.

## Deployment
- Frontend: Vercel.
- Backend: Render.
- Database: MongoDB Atlas.

# 3. BRAND IDENTITY AND DESIGN SYSTEM

Brand Name: FITZONE

Tagline: FORGE YOUR LIMITS.

## Color Palette

- Primary Accent: #D0F529
- Secondary Accent: #CAEF41
- Hover Accent: #B8E600
- Main Background: #0B0B0D
- Secondary Background: #151518
- Card Background: #1C1C20
- Primary Text: #FFFFFF
- Secondary Text: #A1A1AA
- Dark Button Text: #252719

IMPORTANT:
Do not use red, orange or pink as primary accent colors.

The entire website must maintain a consistent black and neon lime green visual identity.

## Design Direction

- Premium futuristic fitness aesthetic.
- Cinematic 3D visuals.
- Realistic gym environments.
- Metallic 3D objects.
- Neon lime lighting.
- High-quality athlete photography.
- Bold athletic typography.
- Glassmorphism where appropriate.
- Depth-based card designs.
- Premium interactive buttons.

# 4. 3D AND ANIMATION REQUIREMENTS

The website must provide a visually impressive interactive experience.

## 4.1 Hero Section

Create an immersive 3D hero section featuring:

- Realistic muscular athlete or 3D fitness character.
- Futuristic gym environment.
- Cinematic lighting.
- Neon lime rim lighting.
- Floating metallic fitness objects.
- Subtle atmospheric particles.
- Large FITZONE branding.
- Animated typography.

Hero heading:

"FORGE YOUR LIMITS."

Description:

"Train harder. Build strength. Become unstoppable."

CTA buttons:
- START YOUR JOURNEY
- EXPLORE MEMBERSHIPS

Animations:
- Staggered entrance animations.
- Subtle 3D object movement.
- Mouse-based parallax.
- Smooth camera-like transitions.
- Magnetic button hover effects.

## 4.2 Scroll Animations

Implement:
- Scroll-triggered animations.
- Fade-in and slide-up effects.
- Parallax scrolling.
- Text reveal animations.
- Image scale transitions.
- Staggered card animations.
- Smooth section transitions.

## 4.3 Interactive 3D Cards

Apply:
- 3D tilt effects.
- Hover elevation.
- Neon lime glow.
- Depth shadows.
- Image zoom.
- Smooth transitions.

## 4.4 Performance

- Lazy-load 3D assets.
- Compress 3D models and textures.
- Optimize WebGL rendering.
- Provide static fallback images.
- Respect reduced-motion preferences.
- Reduce unnecessary animations on mobile.
- Maintain smooth scrolling and responsive behavior.

# 5. USER ROLES

The platform supports two roles.

## USER

Users can:
- Register and log in.
- Explore gym facilities.
- View trainers.
- Explore membership plans.
- Purchase memberships.
- Pay through Razorpay.
- View active memberships.
- Track expiry dates.
- View payment history.
- Manage profiles.
- Renew memberships.

## ADMIN

Admins can:
- Access admin dashboard.
- View analytics.
- Manage users.
- Manage membership plans.
- Manage membership records.
- View payment transactions.
- Search and filter records.
- Manage account status.

All admin operations must be authorized by the backend.

# 6. WEBSITE PAGES

## Public Pages

1. Home
2. About
3. Facilities
4. Trainers
5. Membership
6. Contact
7. Login
8. Register
9. Forgot Password
10. Reset Password

## User Pages

1. User Dashboard
2. My Membership
3. Available Plans
4. Payment History
5. My Profile
6. Payment Success
7. Payment Failure

## Admin Pages

1. Admin Dashboard
2. User Management
3. Membership Management
4. Membership Records
5. Payment Management
6. Admin Settings

# 7. HOME PAGE REQUIREMENTS

The home page should contain:

1. Premium responsive navbar.
2. Cinematic 3D hero section.
3. About FITZONE.
4. Gym facilities showcase.
5. Training programs.
6. Professional trainers.
7. Why Choose FITZONE.
8. Membership pricing preview.
9. Animated statistics.
10. Customer testimonials.
11. Final CTA.
12. Premium footer.

All sections should use consistent branding and smooth animations.

# 8. AUTHENTICATION MODULE

## Registration

Fields:
- Full Name.
- Email.
- Phone Number.
- Password.
- Confirm Password.

Requirements:
- Validate all fields.
- Validate email format.
- Check duplicate email.
- Enforce password strength.
- Hash password using bcrypt.
- Assign default role as user.
- Store user in MongoDB.

## Login

- Email and password.
- Validate credentials.
- Generate JWT.
- Store authentication using secure HTTP-only cookies.
- Redirect users to their dashboard.

## Additional Authentication Features

- Logout.
- Forgot password.
- Reset password.
- Get current user.
- Protected routes.
- Role-based authorization.

# 9. MEMBERSHIP MANAGEMENT

FITZONE will initially offer three membership plans.

## Plan 1: Monthly Membership

- Duration: 1 Month.
- Price: Configurable by admin.
- Gym access.
- Basic workout guidance.
- Membership tracking.

## Plan 2: Half-Year Membership

- Duration: 6 Months.
- Price: Configurable by admin.
- All monthly benefits.
- Fitness assessment.
- Training progress tracking.

## Plan 3: Annual Membership

- Duration: 1 Year.
- Price: Configurable by admin.
- All half-year benefits.
- Priority trainer consultation.
- Additional membership benefits.

## Membership Requirements

Each plan must contain:
- Plan name.
- Description.
- Price.
- Duration.
- Features.
- Active/inactive status.

Membership statuses:
- Pending.
- Active.
- Expired.
- Cancelled.

Rules:
- Membership activates only after verified payment.
- Calculate start and expiry dates on the backend.
- Use calendar-based month/year arithmetic.
- Store membership history.
- Allow renewal.
- Prevent duplicate membership activation.
- Users must see their current membership status.

For the MVP, support one current active membership per user.

# 10. RAZORPAY PAYMENT INTEGRATION

Implement secure Razorpay integration.

## Payment Workflow

1. User selects a membership.
2. Frontend requests order creation.
3. Backend validates the plan and calculates the amount.
4. Backend creates a Razorpay order.
5. Frontend opens Razorpay Checkout.
6. User completes payment.
7. Frontend submits payment details for verification.
8. Backend verifies Razorpay signature.
9. Backend records verified payment.
10. Backend activates membership.

## Payment Requirements

- Razorpay Order API.
- Razorpay Checkout.
- Server-side signature verification.
- Payment status management.
- Webhook integration.
- Webhook signature verification.
- Idempotent payment processing.
- Failed payment handling.
- Duplicate event protection.
- Payment history.

Payment statuses:
- Created.
- Pending.
- Success.
- Failed.
- Refunded.

Security:
- Never expose Razorpay Secret Key.
- Never trust frontend payment status.
- Never accept client-provided prices as authoritative.
- Verify all payment signatures on the backend.

# 11. USER DASHBOARD

Create a premium dark dashboard with neon lime highlights.

Sidebar:
- Overview.
- My Membership.
- Available Plans.
- Payment History.
- My Profile.
- Logout.

Overview:
- Personalized welcome message.
- Profile summary.
- Active membership card.
- Membership status.
- Start date.
- Expiry date.
- Remaining membership days.
- Membership progress indicator.
- Quick actions.

My Membership:
- Current plan.
- Duration.
- Purchase date.
- Start date.
- Expiry date.
- Status.
- Renew button.

Payment History:
- Transaction ID.
- Plan name.
- Amount.
- Payment date.
- Payment status.

Profile:
- Profile image.
- Name.
- Email.
- Phone.
- Edit profile.
- Change password.

Design:
- Metallic 3D membership card.
- Animated progress indicator.
- Smooth dashboard transitions.
- Interactive statistics cards.
- Neon lime status indicators.

# 12. ADMIN DASHBOARD

Build a professional SaaS-style admin dashboard.

## Analytics

Display:
- Total users.
- Active members.
- Expired members.
- Successful payments.
- Pending payments.
- Verified total revenue.

## User Management

- View all users.
- Search users.
- Filter users.
- View user details.
- Activate/deactivate accounts.
- View membership history.

## Membership Management

- Create plans.
- Update plans.
- Change pricing.
- Change duration.
- Manage features.
- Activate/deactivate plans.

## Membership Records

- Member name.
- Membership plan.
- Start date.
- Expiry date.
- Membership status.

## Payment Management

- Transaction ID.
- User.
- Plan.
- Amount.
- Payment status.
- Payment date.

## Admin Design

- Dark professional interface.
- Neon lime highlights.
- Animated analytics charts.
- Interactive statistics cards.
- Responsive tables.
- Smooth navigation.

# 13. DATABASE DESIGN

Use MongoDB Atlas and Mongoose.

## User Collection

Fields:
- name
- email
- phone
- password
- role
- isActive
- profileImage
- createdAt
- updatedAt

## Plan Collection

Fields:
- name
- durationInMonths
- price
- description
- features
- isActive
- createdAt
- updatedAt

## Membership Collection

Fields:
- user
- plan
- payment
- startDate
- expiryDate
- status
- createdAt
- updatedAt

## Payment Collection

Fields:
- user
- plan
- membership
- razorpayOrderId
- razorpayPaymentId
- amount
- currency
- status
- createdAt
- updatedAt

Use proper MongoDB references, validation and indexes.

# 14. BACKEND API REQUIREMENTS

Base URL: /api/v1

## Authentication

POST /auth/register  
POST /auth/login  
POST /auth/logout  
GET /auth/me  
POST /auth/forgot-password  
POST /auth/reset-password

## Membership Plans

GET /plans  
GET /plans/:id

## Payments

POST /payments/create-order  
POST /payments/verify  
POST /payments/webhook  
GET /payments/my

## Memberships

GET /memberships/my  
GET /memberships/:id

## Admin

GET /admin/analytics  
GET /admin/users  
GET /admin/users/:id  
PATCH /admin/users/:id/status  
POST /admin/plans  
PATCH /admin/plans/:id  
GET /admin/memberships  
GET /admin/payments

Protect all relevant routes using authentication and role-based middleware.

# 15. PROJECT FOLDER STRUCTURE

FITZONE/

client/
- public/
- src/
  - assets/
  - components/
  - pages/
  - layouts/
  - routes/
  - hooks/
  - context/
  - redux/
  - services/
  - utils/
  - animations/
  - three/
  - App.jsx
  - main.jsx

server/
- src/
  - config/
  - models/
  - controllers/
  - routes/
  - middleware/
  - services/
  - validators/
  - utils/
  - app.js
- server.js

docs/
- PRD.md

README.md
.gitignore

# 16. NON-FUNCTIONAL REQUIREMENTS

Security:
- Password hashing.
- Secure cookies.
- JWT authentication.
- Role-based authorization.
- Input validation.
- Rate limiting.
- Secure payment verification.
- Environment variable protection.

Performance:
- Optimized database queries.
- Lazy-loaded images.
- Compressed 3D assets.
- Code splitting.
- Optimized React components.

Scalability:
- Modular architecture.
- Reusable components.
- Service-based backend organization.
- Centralized error handling.

Responsiveness:
- Desktop.
- Laptop.
- Tablet.
- Mobile.

Accessibility:
- Keyboard navigation.
- Accessible forms.
- Good contrast.
- Reduced-motion support.

# 17. DEVELOPMENT PHASES

Phase 1: UI/UX Design using Google Stitch.

Phase 2: Project initialization and configuration.

Phase 3: React frontend architecture.

Phase 4: 3D implementation and animations.

Phase 5: Backend architecture and MongoDB integration.

Phase 6: Authentication and authorization.

Phase 7: Membership management.

Phase 8: Razorpay payment integration.

Phase 9: User and admin dashboards.

Phase 10: Testing, optimization and security.

Phase 11: Production deployment.

# 18. ACCEPTANCE CRITERIA

The project is complete when:

- Users can register and log in.
- Authentication is secure.
- Public pages are responsive.
- 3D visuals and animations work smoothly.
- Users can explore membership plans.
- Users can purchase all three membership durations.
- Razorpay payments are verified on the backend.
- Memberships activate only after successful verification.
- Expiry dates are calculated correctly.
- Users can view membership and payment history.
- Admins can manage users and plans.
- Admins can view transaction records and revenue.
- The website is deployed and accessible.

# 19. CODING AGENT INSTRUCTIONS

Google Stitch is responsible for generating the UI/UX designs.

Google Antigravity is responsible for implementing the application.

Development rules:

1. Follow this PRD as the primary source of requirements.
2. Work one phase at a time.
3. Do not generate the entire application in a single operation.
4. Use modular and reusable React components.
5. Separate frontend and backend.
6. Keep business logic inside appropriate backend services.
7. Implement proper API validation.
8. Never expose secret keys.
9. Test every feature before moving to the next phase.
10. Do not overwrite existing working code without reviewing it.
11. Maintain consistent black and neon lime branding.
12. Optimize all 3D assets and animations.
13. Document important implementation decisions.
14. Ask before making major architectural changes.

FINAL PRODUCT VISION:

FITZONE should feel like a premium, futuristic, interactive 3D fitness brand combined with a fully functional gym membership management platform.

The final experience should be visually impressive, technically reliable, secure, responsive and production-ready.