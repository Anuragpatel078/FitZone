import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Menu, Dumbbell, LayoutDashboard, Users, CreditCard, Dumbbell as DumbbellIcon, CreditCard as CreditCardIcon, Settings, LogOut, BarChart2, ChevronRight } from 'lucide-react';
import { cn } from '../utils/cn';

const navigation = [
  { name: 'Analytics', href: '/admin', icon: BarChart2 },
  { name: 'Users', href: '/admin/users', icon: Users },
  { name: 'Plans', href: '/admin/plans', icon: CreditCard },
  { name: 'Memberships', href: '/admin/memberships', icon: DumbbellIcon },
  { name: 'Payments', href: '/admin/payments', icon: CreditCardIcon },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border/50 transform transition-transform duration-300 ease-in-out lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Admin dashboard sidebar"
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 px-6 border-b border-border/50">
            <span className="flex items-center gap-2 text-xl font-bold text-text">
              <Dumbbell className="w-8 h-8 text-primary" aria-hidden="true" />
              <span>FITZONE</span>
              <span className="ml-2 px-2 py-0.5 text-xs font-bold bg-primary text-background rounded">ADMIN</span>
            </span>
            <button
              className="lg:hidden p-2 text-muted-text hover:text-text transition-colors"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Admin navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) => cn(
                  'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-muted-text hover:text-text hover:bg-secondary-bg'
                )}
                onClick={() => setSidebarOpen(false)}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                {item.name}
                {isActive && <ChevronRight className="w-4 h-4 ml-auto text-primary" aria-hidden="true" />}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-border/50">
            <Link to="/" className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-muted-text hover:text-primary hover:bg-primary/10 transition-colors">
              <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
              View Site
            </Link>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64 flex-1 min-w-0">
        <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-md border-b border-border/50 lg:hidden">
          <div className="flex items-center justify-between h-16 px-4">
            <button
              className="p-2 text-muted-text hover:text-text transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              aria-expanded={sidebarOpen}
              aria-controls="sidebar"
            >
              <Menu className="w-6 h-6" />
            </button>
            <span className="flex items-center gap-2 text-xl font-bold text-text">
              <Dumbbell className="w-8 h-8 text-primary" aria-hidden="true" />
              <span>ADMIN</span>
            </span>
            <div className="w-8" />
          </div>
        </header>

        <main className="p-4 md:p-6 lg:p-8" id="main-content" role="main">
          <AnimatePresence mode="wait">
            <Outlet />
          </AnimatePresence>
        </main>
      </div>

      {sidebarOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 bg-background/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  );
}