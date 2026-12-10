import { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, ChevronRight, Download, DollarSign, TrendingUp, CreditCard, Banknote, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockPayments = [
  { id: 'txn_001', user: 'Sarah Chen', email: 'sarah.chen@email.com', plan: 'Annual', amount: 1499, status: 'success', method: 'Visa •••• 4242', date: '2024-06-10' },
  { id: 'txn_002', user: 'Marcus Johnson', email: 'marcus.j@email.com', plan: 'Half Year', amount: 799, status: 'success', method: 'Mastercard •••• 8891', date: '2024-06-09' },
  { id: 'txn_003', user: 'Emily Davis', email: 'emily.davis@email.com', plan: 'Monthly', amount: 149, status: 'pending', method: 'Visa •••• 1234', date: '2024-06-08' },
  { id: 'txn_004', user: 'James Wilson', email: 'j.wilson@email.com', plan: 'Annual', amount: 1499, status: 'failed', method: 'Amex •••• 5678', date: '2024-06-07' },
  { id: 'txn_005', user: 'Lisa Anderson', email: 'lisa.a@email.com', plan: 'Half Year', amount: 799, status: 'success', method: 'Visa •••• 9012', date: '2024-06-06' },
  { id: 'txn_006', user: 'David Kim', email: 'david.kim@email.com', plan: 'Monthly', amount: 149, status: 'success', method: 'Mastercard •••• 3456', date: '2024-06-05' },
  { id: 'txn_007', user: 'Admin User', email: 'admin@fitzone.com', plan: 'N/A', amount: 0, status: 'success', method: 'Internal', date: '2024-06-04' },
];

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'success':
      return <Badge variant="success"><CheckCircle className="w-3 h-3 mr-1" aria-hidden="true" />Succeeded</Badge>;
    case 'pending':
      return <Badge variant="warning"><Clock className="w-3 h-3 mr-1" aria-hidden="true" />Pending</Badge>;
    case 'failed':
      return <Badge variant="error"><AlertCircle className="w-3 h-3 mr-1" aria-hidden="true" />Failed</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
};

const successfulPayments = mockPayments.filter(p => p.status === 'success');
const totalRevenue = successfulPayments.reduce((sum, p) => sum + p.amount, 0);
const thisMonthRevenue = successfulPayments
  .filter(p => new Date(p.date).getMonth() === new Date().getMonth())
  .reduce((sum, p) => sum + p.amount, 0);
const pendingAmount = mockPayments.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.amount, 0);
const failedCount = mockPayments.filter(p => p.status === 'failed').length;

export default function Payments() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredPayments = mockPayments.filter((p) => {
    const matchesSearch = p.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <AdminLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-3xl font-bold text-text">Payment Management</h1>
            <p className="text-muted-text mt-1">Track all transactions and revenue</p>
          </div>
        </motion.div>

        <Section>
          <Container>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <Card variant="hover" padding="base" className="text-center">
                <DollarSign className="w-8 h-8 text-primary mx-auto mb-2" aria-hidden="true" />
                <p className="text-3xl font-bold text-text">${totalRevenue.toLocaleString()}</p>
                <p className="text-sm text-muted-text">Total Revenue</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <TrendingUp className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
                <p className="text-3xl font-bold text-text">${thisMonthRevenue.toLocaleString()}</p>
                <p className="text-sm text-muted-text">This Month</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <Clock className="w-8 h-8 text-warning mx-auto mb-2" aria-hidden="true" />
                <p className="text-3xl font-bold text-text">${pendingAmount.toLocaleString()}</p>
                <p className="text-sm text-muted-text">Pending</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <AlertCircle className="w-8 h-8 text-error mx-auto mb-2" aria-hidden="true" />
                <p className="text-3xl font-bold text-text">{failedCount}</p>
                <p className="text-sm text-muted-text">Failed</p>
              </Card>
            </div>

            <Card variant="hover" padding="base">
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-text" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Search payments..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input-base pl-12"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="input-base w-auto sm:w-48"
                >
                  <option value="all">All Statuses</option>
                  <option value="success">Succeeded</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead>
                    <tr className="border-b border-border/50 text-left">
                      <th className="pb-3 font-semibold text-text">Transaction ID</th>
                      <th className="pb-3 font-semibold text-text">Member</th>
                      <th className="pb-3 font-semibold text-text">Plan</th>
                      <th className="pb-3 font-semibold text-text text-right">Amount</th>
                      <th className="pb-3 font-semibold text-text">Status</th>
                      <th className="pb-3 font-semibold text-text">Method</th>
                      <th className="pb-3 font-semibold text-text">Date</th>
                      <th className="pb-3 font-semibold text-text text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((payment, index) => (
                      <motion.tr
                        key={payment.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        className="border-b border-border/30 hover:bg-secondary-bg/50"
                      >
                        <td className="py-3 font-mono text-sm text-text">{payment.id}</td>
                        <td className="py-3">
                          <div>
                            <p className="font-medium text-text">{payment.user}</p>
                            <p className="text-sm text-muted-text">{payment.email}</p>
                          </div>
                        </td>
                        <td className="py-3 text-muted-text">{payment.plan}</td>
                        <td className="py-3 text-right font-semibold text-text">${payment.amount}</td>
                        <td className="py-3">{getStatusBadge(payment.status)}</td>
                        <td className="py-3 text-muted-text">{payment.method}</td>
                        <td className="py-3 text-muted-text">{formatDate(payment.date)}</td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" className="gap-1">
                              <Download className="w-4 h-4" aria-hidden="true" />
                              Receipt
                            </Button>
                            <Button variant="ghost" size="sm" asChild>
                              <a href={`/admin/payments/${payment.id}`}><ChevronRight className="w-4 h-4" aria-hidden="true" /></a>
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredPayments.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-text">No payments found matching your criteria.</p>
                </div>
              )}
            </Card>
          </Container>
        </Section>
      </div>
    </AdminLayout>
  );
}