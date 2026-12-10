import { createBrowserRouter } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import Home from '../pages/public/Home';
import NotFound from '../pages/public/NotFound';
import About from '../pages/public/About';
import Facilities from '../pages/public/Facilities';
import Trainers from '../pages/public/Trainers';
import Membership from '../pages/public/Membership';
import Contact from '../pages/public/Contact';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import UserDashboard from '../pages/user/Dashboard';
import UserMembership from '../pages/user/Membership';
import UserPlans from '../pages/user/Plans';
import UserPayments from '../pages/user/Payments';
import UserProfile from '../pages/user/Profile';
import AdminDashboard from '../pages/admin/Dashboard';
import AdminUsers from '../pages/admin/Users';
import AdminPlans from '../pages/admin/Plans';
import AdminMemberships from '../pages/admin/Memberships';
import AdminPayments from '../pages/admin/Payments';
import AdminSettings from '../pages/admin/Settings';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <NotFound />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About /> },
      { path: 'facilities', element: <Facilities /> },
      { path: 'trainers', element: <Trainers /> },
      { path: 'membership', element: <Membership /> },
      { path: 'contact', element: <Contact /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
      {
        path: 'dashboard',
        children: [
          { index: true, element: <UserDashboard /> },
          { path: 'membership', element: <UserMembership /> },
          { path: 'plans', element: <UserPlans /> },
          { path: 'payments', element: <UserPayments /> },
          { path: 'profile', element: <UserProfile /> },
        ],
      },
      {
        path: 'admin',
        children: [
          { index: true, element: <AdminDashboard /> },
          { path: 'users', element: <AdminUsers /> },
          { path: 'plans', element: <AdminPlans /> },
          { path: 'memberships', element: <AdminMemberships /> },
          { path: 'payments', element: <AdminPayments /> },
          { path: 'settings', element: <AdminSettings /> },
        ],
      },
    ],
  },
]);