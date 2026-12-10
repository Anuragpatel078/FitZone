import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Dumbbell,
  Calendar,
  Flame,
  Target,
  Trophy,
  ArrowRight,
  ChevronRight,
  Activity,
} from 'lucide-react';
import UserLayout from '../../layouts/UserLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

gsap.registerPlugin(ScrollTrigger);

const mockMembership = {
  plan: 'Half Year',
  status: 'active',
  startDate: '2024-01-15',
  expiryDate: '2024-07-15',
  daysRemaining: 187,
  progress: 0.48,
  nextPayment: '2024-07-15',
  amount: 799,
};

const stats = [
  { label: 'Workouts This Month', value: '12', icon: Activity, color: '#D0F529', trend: '+3' },
  { label: 'Current Streak', value: '7 days', icon: Flame, color: '#CAEF41', trend: '+2' },
  { label: 'Total Hours', value: '24h 30m', icon: Target, color: '#D0F529', trend: '+5h' },
  { label: 'Personal Records', value: '3', icon: Trophy, color: '#CAEF41', trend: '+1' },
];

const recentWorkouts = [
  { date: '2024-06-10', type: 'Strength - Upper Body', duration: '1h 15m', calories: 450, exercises: 8 },
  { date: '2024-06-08', type: 'HIIT Conditioning', duration: '45m', calories: 520, exercises: 6 },
  { date: '2024-06-05', type: 'Strength - Lower Body', duration: '1h 30m', calories: 580, exercises: 10 },
  { date: '2024-06-03', type: 'Mobility & Recovery', duration: '30m', calories: 180, exercises: 5 },
];

const upcomingClasses = [
  { name: 'HIIT Blast', time: '07:00 AM', trainer: 'Sarah Mitchell', spots: 3, color: '#D0F529' },
  { name: 'Powerlifting Technique', time: '12:30 PM', trainer: 'Marcus Steele', spots: 1, color: '#CAEF41' },
  { name: 'Yoga Flow', time: '06:00 PM', trainer: 'Priya Sharma', spots: 8, color: '#D0F529' },
];

export default function Dashboard() {
  const statsRef = useRef(null);

  useEffect(() => {
    gsap.from('.stat-card', {
      y: 30,
      opacity: 0,
      duration: 0.6,
      stagger: 0.1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: statsRef.current,
        start: 'top 80%',
        once: true,
      },
    });

    gsap.from('.section-animate', {
      y: 40,
      opacity: 0,
      duration: 0.6,
      stagger: 0.1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.section-animate',
        start: 'top 80%',
        once: true,
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <UserLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-3xl font-bold text-text">Dashboard</h1>
            <p className="text-muted-text mt-1">Welcome back! Here's your fitness overview.</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="success" className="text-sm">
              <span className="relative flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                Membership Active
              </span>
            </Badge>
          </div>
        </motion.div>

        <Section ref={statsRef} className="section-animate">
          <Container>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {stats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  className="stat-card card-hover p-5"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${stat.color}20` }}>
                      <stat.icon className="w-5 h-5" style={{ color: stat.color }} aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium text-success" style={{ color: stat.color }}>{stat.trend}</span>
                  </div>
                  <div className="text-2xl md:text-3xl font-bold text-text">{stat.value}</div>
                  <div className="text-sm text-muted-text mt-1">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </Container>
        </Section>

        <Section className="section-animate">
          <Container>
            <div className="grid lg:grid-cols-3 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-2 space-y-6"
              >
                <Card variant="hover" padding="base">
                  <div className="flex items-center justify-between mb-6">
                    <CardHeader>
                      <CardTitle>Active Membership</CardTitle>
                    </CardHeader>
                    <Badge variant="success" className="text-sm capitalize">{mockMembership.status}</Badge>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-text">Plan</p>
                        <p className="text-lg font-semibold text-text">{mockMembership.plan}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-text">Progress</p>
                        <p className="text-lg font-semibold text-primary">{Math.round(mockMembership.progress * 100)}%</p>
                      </div>
                    </div>
                    <div className="h-3 bg-secondary-bg rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${mockMembership.progress * 100}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 1, ease: 'easeOut' }}
                        className="h-full rounded-full"
                        style={{ background: 'linear-gradient(90deg, #D0F529, #CAEF41)' }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div>
                        <p className="text-sm text-muted-text">Days Remaining</p>
                        <p className="text-2xl font-bold text-text">{mockMembership.daysRemaining}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-text">Expires</p>
                        <p className="text-lg font-semibold text-text">{formatDate(mockMembership.expiryDate)}</p>
                      </div>
                    </div>
                    <Button variant="outline" asChild className="w-full">
                      <Link to="/dashboard/membership">Manage Membership <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
                    </Button>
                  </div>
                </Card>

                <Card variant="hover" padding="base" className="section-animate">
                  <CardHeader>
                    <CardTitle>Recent Workouts</CardTitle>
                  </CardHeader>
                  <div className="space-y-4">
                    {recentWorkouts.map((workout, index) => (
                      <motion.div
                        key={workout.date}
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: index * 0.1 }}
                        className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg hover:bg-secondary-bg transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                            <Dumbbell className="w-6 h-6 text-primary" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-medium text-text">{workout.type}</p>
                            <p className="text-sm text-muted-text">{formatDate(workout.date)}</p>
                          </div>
                        </div>
                        <div className="text-right hidden md:block">
                          <p className="text-sm text-muted-text">{workout.duration}</p>
                          <p className="text-sm text-muted-text">{workout.calories} cal</p>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                          <Link to="/dashboard/workouts">View</Link>
                        </Button>
                      </motion.div>
                    ))}
                    <Button variant="ghost" asChild className="w-full">
                      <Link to="/dashboard/workouts">View All Workouts <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
                    </Button>
                  </div>
                </Card>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="space-y-6"
              >
                <Card variant="hover" padding="base" className="section-animate">
                  <CardHeader>
                    <CardTitle>Upcoming Classes</CardTitle>
                  </CardHeader>
                  <div className="space-y-3">
                    {upcomingClasses.map((cls, index) => (
                      <motion.div
                        key={cls.name}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: index * 0.1 }}
                        className="flex items-center justify-between p-3 bg-secondary-bg/50 rounded-lg hover:bg-secondary-bg transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${cls.color}20` }}>
                            <Activity className="w-5 h-5" style={{ color: cls.color }} aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-medium text-text text-sm">{cls.name}</p>
                            <p className="text-xs text-muted-text">{cls.trainer}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-text">{cls.time}</span>
                          <Badge variant={cls.spots < 3 ? 'warning' : 'default'} className="text-xs">
                            {cls.spots} left
                          </Badge>
                        </div>
                      </motion.div>
                    ))}
                    <Button variant="ghost" asChild className="w-full">
                      <Link to="/dashboard/classes">View Schedule <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
                    </Button>
                  </div>
                </Card>

                <Card variant="hover" padding="base" className="section-animate">
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <div className="space-y-3">
                    <Button variant="outline" asChild className="w-full justify-start">
                      <Link to="/dashboard/plans"><Dumbbell className="w-4 h-4 mr-2" aria-hidden="true" />Browse Plans</Link>
                    </Button>
                    <Button variant="outline" asChild className="w-full justify-start">
                      <Link to="/dashboard/payments"><ArrowRight className="w-4 h-4 mr-2" aria-hidden="true" />Payment History</Link>
                    </Button>
                    <Button variant="outline" asChild className="w-full justify-start">
                      <Link to="/dashboard/profile"><Activity className="w-4 h-4 mr-2" aria-hidden="true" />Edit Profile</Link>
                    </Button>
                    <Button variant="outline" asChild className="w-full justify-start">
                      <Link to="/facilities"><Target className="w-4 h-4 mr-2" aria-hidden="true" />Book Session</Link>
                    </Button>
                  </div>
                </Card>
              </motion.div>
            </div>
          </Container>
        </Section>
      </div>
    </UserLayout>
  );
}