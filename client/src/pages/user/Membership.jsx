import { motion } from 'framer-motion';
import { Calendar, AlertCircle, CheckCircle, ChevronRight, RefreshCw } from 'lucide-react';
import UserLayout from '../../layouts/UserLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const mockMembership = {
  plan: 'Half Year',
  status: 'active',
  startDate: '2024-01-15',
  expiryDate: '2024-07-15',
  daysRemaining: 187,
  progress: 0.48,
  nextPayment: '2024-07-15',
  amount: 799,
  autoRenew: true,
  paymentMethod: 'Visa •••• 4242',
  features: [
    'Full gym access 24/7',
    'All group classes included',
    'Locker room & premium amenities',
    'Mobile app access & booking',
    'Guest passes (3 per month)',
    'Quarterly fitness assessment',
    'Personalized training program (1)',
    'Recovery suite access',
    'Priority class booking',
  ],
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export default function Membership() {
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
            <h1 className="text-3xl font-bold text-text">My Membership</h1>
            <p className="text-muted-text mt-1">Manage your current plan and membership details</p>
          </div>
          <Badge variant={mockMembership.status === 'active' ? 'success' : 'warning'} className="text-sm capitalize">
            {mockMembership.status === 'active' ? 'Active' : mockMembership.status}
          </Badge>
        </motion.div>

        <Section>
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
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <p className="text-sm text-muted-text mb-1">Current Plan</p>
                      <h2 className="text-2xl font-bold text-text">{mockMembership.plan}</h2>
                    </div>
                    <Badge variant="success" className="text-sm capitalize">{mockMembership.status}</Badge>
                  </div>

                  <div className="h-4 bg-secondary-bg rounded-full overflow-hidden mb-6">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${mockMembership.progress * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ background: 'linear-gradient(90deg, #D0F529, #CAEF41)' }}
                    />
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div>
                      <p className="text-sm text-muted-text">Progress</p>
                      <p className="text-2xl font-bold text-primary">{Math.round(mockMembership.progress * 100)}%</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-text">Days Left</p>
                      <p className="text-2xl font-bold text-text">{mockMembership.daysRemaining}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-text">Started</p>
                      <p className="font-medium text-text">{formatDate(mockMembership.startDate)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-text">Expires</p>
                      <p className="font-medium text-text">{formatDate(mockMembership.expiryDate)}</p>
                    </div>
                  </div>

                  <div className="border-t border-border/50 pt-6">
                    <h3 className="text-lg font-semibold text-text mb-4">Included Features</h3>
                    <ul className="grid md:grid-cols-2 gap-3" role="list">
                      {mockMembership.features.map((feature, index) => (
                        <li key={index} className="flex items-center gap-2 text-sm text-muted-text">
                          <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" aria-hidden="true" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Card>

                <Card variant="hover" padding="base">
                  <h3 className="text-lg font-semibold text-text mb-4">Payment Details</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div>
                        <p className="text-sm text-muted-text">Next Payment</p>
                        <p className="font-medium text-text">{formatDate(mockMembership.nextPayment)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-text">Amount</p>
                        <p className="text-lg font-bold text-primary">${mockMembership.amount}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div>
                        <p className="text-sm text-muted-text">Payment Method</p>
                        <p className="font-medium text-text">{mockMembership.paymentMethod}</p>
                      </div>
                      <Button variant="ghost" size="sm">Update</Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <RefreshCw className="w-5 h-5 text-primary" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-medium text-text">Auto-Renewal</p>
                          <p className="text-sm text-muted-text">Enabled - Renews on {formatDate(mockMembership.expiryDate)}</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" defaultChecked className="sr-only peer" />
                        <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                  </div>
                </Card>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="space-y-6"
              >
                <Card variant="hover" padding="base">
                  <h3 className="text-lg font-semibold text-text mb-4">Membership Actions</h3>
                  <div className="space-y-3">
                    <Button variant="outline" asChild className="w-full justify-start">
                      <a href="/dashboard/plans"><ChevronRight className="w-4 h-4 mr-2" aria-hidden="true" />Upgrade Plan</a>
                    </Button>
                    <Button variant="outline" asChild className="w-full justify-start">
                      <a href="/dashboard/payments"><ChevronRight className="w-4 h-4 mr-2" aria-hidden="true" />Payment History</a>
                    </Button>
                    <Button variant="secondary" className="w-full justify-start">
                      <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" />Renew Now
                    </Button>
                    <Button variant="ghost" className="w-full justify-start text-error hover:text-error hover:bg-error/10">
                      <AlertCircle className="w-4 h-4 mr-2" aria-hidden="true" />Cancel Membership
                    </Button>
                  </div>
                </Card>

                <Card variant="hover" padding="base">
                  <h3 className="text-lg font-semibold text-text mb-4">Need Help?</h3>
                  <p className="text-sm text-muted-text mb-4">Questions about your membership? Our support team is here to help.</p>
                  <Button variant="outline" asChild className="w-full">
                    <a href="/contact">Contact Support</a>
                  </Button>
                </Card>
              </motion.div>
            </div>
          </Container>
        </Section>
      </div>
    </UserLayout>
  );
}