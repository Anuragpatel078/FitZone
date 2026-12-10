import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Users,
  Dumbbell,
  CreditCard,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

gsap.registerPlugin(ScrollTrigger);

const stats = [
  {
    label: 'Total Members',
    value: '12,847',
    change: '+12.5%',
    changeType: 'increase',
    icon: Users,
    color: '#D0F529',
  },
  {
    label: 'Active Memberships',
    value: '10,234',
    change: '+8.2%',
    changeType: 'increase',
    icon: Dumbbell,
    color: '#CAEF41',
  },
  {
    label: 'Monthly Revenue',
    value: '$187,450',
    change: '+15.3%',
    changeType: 'increase',
    icon: DollarSign,
    color: '#D0F529',
  },
  {
    label: 'Conversion Rate',
    value: '3.24%',
    change: '-0.4%',
    changeType: 'decrease',
    icon: TrendingUp,
    color: '#CAEF41',
  },
];

const recentUsers = [
  { id: 1, name: 'Sarah Chen', email: 'sarah.chen@email.com', plan: 'Annual', status: 'active', joined: '2024-06-10' },
  { id: 2, name: 'Marcus Johnson', email: 'marcus.j@email.com', plan: 'Half Year', status: 'active', joined: '2024-06-09' },
  { id: 3, name: 'Emily Davis', email: 'emily.davis@email.com', plan: 'Monthly', status: 'trial', joined: '2024-06-08' },
  { id: 4, name: 'James Wilson', email: 'j.wilson@email.com', plan: 'Annual', status: 'expired', joined: '2024-06-07' },
  { id: 5, name: 'Lisa Anderson', email: 'lisa.a@email.com', plan: 'Half Year', status: 'active', joined: '2024-06-06' },
];

const recentPayments = [
  { id: 'txn_001', user: 'Sarah Chen', plan: 'Annual', amount: 1499, status: 'success', date: '2024-06-10' },
  { id: 'txn_002', user: 'Marcus Johnson', plan: 'Half Year', amount: 799, status: 'success', date: '2024-06-09' },
  { id: 'txn_003', user: 'Emily Davis', plan: 'Monthly', amount: 149, status: 'pending', date: '2024-06-08' },
  { id: 'txn_004', user: 'James Wilson', plan: 'Annual', amount: 1499, status: 'failed', date: '2024-06-07' },
  { id: 'txn_005', user: 'Lisa Anderson', plan: 'Half Year', amount: 799, status: 'success', date: '2024-06-06' },
];

const planDistribution = [
  { name: 'Monthly', value: 35, color: '#D0F529' },
  { name: 'Half Year', value: 42, color: '#CAEF41' },
  { name: 'Annual', value: 23, color: '#7C3AED' },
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

    gsap.from('.chart-card', {
      y: 40,
      opacity: 0,
      duration: 0.6,
      stagger: 0.1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.chart-card',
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
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return <Badge variant="success">{status}</Badge>;
      case 'trial':
        return <Badge variant="warning">{status}</Badge>;
      case 'expired':
        return <Badge variant="error">{status}</Badge>;
      case 'pending':
        return <Badge variant="warning">{status}</Badge>;
      case 'failed':
        return <Badge variant="error">{status}</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-3xl font-bold text-text">Admin Dashboard</h1>
          <p className="text-muted-text mt-1">Overview of your fitness platform performance</p>
        </motion.div>

        <Section ref={statsRef}>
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
                    <span className={`text-xs font-medium ${stat.changeType === 'increase' ? 'text-success' : 'text-error'}`}>
                      {stat.changeType === 'increase' ? (
                        <>
                          <ArrowUpRight className="w-3 h-3 inline mr-1" aria-hidden="true" />
                          {stat.change}
                        </>
                      ) : (
                        <>
                          <ArrowDownRight className="w-3 h-3 inline mr-1" aria-hidden="true" />
                          {stat.change}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="text-2xl md:text-3xl font-bold text-text">{stat.value}</div>
                  <div className="text-sm text-muted-text mt-1">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </Container>
        </Section>

        <Section>
          <Container>
            <div className="grid lg:grid-cols-3 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-2 chart-card"
              >
                <Card variant="hover" padding="base">
                  <CardHeader>
                    <CardTitle>Membership Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {planDistribution.map((plan, index) => (
                        <motion.div
                          key={plan.name}
                          initial={{ opacity: 0, width: 0 }}
                          whileInView={{ opacity: 1, width: `${plan.value}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.8, delay: index * 0.1, ease: 'easeOut' }}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded" style={{ backgroundColor: plan.color }} />
                              <span className="text-sm font-medium text-text">{plan.name}</span>
                            </div>
                            <span className="text-sm font-semibold text-text">{plan.value}%</span>
                          </div>
                          <div className="h-2 bg-secondary-bg rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${plan.value}%`,
                                backgroundColor: plan.color,
                              }}
                            />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="chart-card"
              >
                <Card variant="hover" padding="base">
                  <CardHeader>
                    <CardTitle>Quick Stats</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Users className="w-5 h-5 text-primary" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-text">New This Week</p>
                          <p className="text-xl font-bold text-text">87</p>
                        </div>
                      </div>
                      <Badge variant="success">+12%</Badge>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Activity className="w-5 h-5 text-primary" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-text">Active Today</p>
                          <p className="text-xl font-bold text-text">2,341</p>
                        </div>
                      </div>
                      <Badge variant="success">+5%</Badge>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <DollarSign className="w-5 h-5 text-primary" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-text">Avg. Revenue/User</p>
                          <p className="text-xl font-bold text-text">$14.58</p>
                        </div>
                      </div>
                      <Badge variant="success">+3%</Badge>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Clock className="w-5 h-5 text-primary" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-text">Avg. Session</p>
                          <p className="text-xl font-bold text-text">1h 23m</p>
                        </div>
                      </div>
                      <Badge variant="default">-2%</Badge>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </Container>
        </Section>

        <Section>
          <Container>
            <div className="grid lg:grid-cols-2 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
              >
                <Card variant="hover" padding="base">
                  <div className="flex items-center justify-between mb-6">
                    <CardTitle>Recent Members</CardTitle>
                    <Badge variant="default">View All</Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full" role="table">
                      <thead>
                        <tr className="border-b border-border/50 text-left">
                          <th className="pb-3 font-semibold text-text">Member</th>
                          <th className="pb-3 font-semibold text-text">Plan</th>
                          <th className="pb-3 font-semibold text-text">Status</th>
                          <th className="pb-3 font-semibold text-text">Joined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentUsers.map((user, index) => (
                          <motion.tr
                            key={user.id}
                            initial={{ opacity: 0, x: -20 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: index * 0.1 }}
                            className="border-b border-border/30 hover:bg-secondary-bg/50"
                          >
                            <td className="py-3">
                              <div>
                                <p className="font-medium text-text">{user.name}</p>
                                <p className="text-sm text-muted-text">{user.email}</p>
                              </div>
                            </td>
                            <td className="py-3 text-muted-text">{user.plan}</td>
                            <td className="py-3">{getStatusBadge(user.status)}</td>
                            <td className="py-3 text-muted-text">{formatDate(user.joined)}</td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                <Card variant="hover" padding="base">
                  <div className="flex items-center justify-between mb-6">
                    <CardTitle>Recent Payments</CardTitle>
                    <Badge variant="default">View All</Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full" role="table">
                      <thead>
                        <tr className="border-b border-border/50 text-left">
                          <th className="pb-3 font-semibold text-text">Transaction</th>
                          <th className="pb-3 font-semibold text-text">Member</th>
                          <th className="pb-3 font-semibold text-text text-right">Amount</th>
                          <th className="pb-3 font-semibold text-text">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentPayments.map((payment, index) => (
                          <motion.tr
                            key={payment.id}
                            initial={{ opacity: 0, x: -20 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: index * 0.1 }}
                            className="border-b border-border/30 hover:bg-secondary-bg/50"
                          >
                            <td className="py-3">
                              <p className="font-medium text-text">{payment.id}</p>
                              <p className="text-sm text-muted-text">{formatDate(payment.date)}</p>
                            </td>
                            <td className="py-3 text-muted-text">{payment.user}</td>
                            <td className="py-3 text-right font-semibold text-text">${payment.amount}</td>
                            <td className="py-3">{getStatusBadge(payment.status)}</td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </motion.div>
            </div>
          </Container>
        </Section>
      </div>
    </AdminLayout>
  );
}