import { motion } from 'framer-motion';
import { ChevronRight, Download, CreditCard, Banknote, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import UserLayout from '../../layouts/UserLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const payments = [
  {
    id: 'pay_001',
    date: '2024-01-15',
    plan: 'Half Year Membership',
    amount: 799,
    status: 'success',
    method: 'Visa •••• 4242',
    transactionId: 'txn_abc123def456',
  },
  {
    id: 'pay_002',
    date: '2023-07-15',
    plan: 'Annual Membership',
    amount: 1499,
    status: 'success',
    method: 'Mastercard •••• 8891',
    transactionId: 'txn_def456ghi789',
  },
  {
    id: 'pay_003',
    date: '2023-01-15',
    plan: 'Monthly Membership',
    amount: 149,
    status: 'success',
    method: 'Visa •••• 4242',
    transactionId: 'txn_ghi789jkl012',
  },
  {
    id: 'pay_004',
    date: '2022-12-15',
    plan: 'Monthly Membership',
    amount: 149,
    status: 'success',
    method: 'Visa •••• 4242',
    transactionId: 'txn_jkl012mno345',
  },
];

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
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
      return <Badge variant="default">{status}</Badge>;
  }
};

export default function Payments() {
  return (
    <UserLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-3xl font-bold text-text">Payment History</h1>
          <p className="text-muted-text mt-1">View all your past transactions and receipts</p>
        </motion.div>

        <Section>
          <Container>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead>
                  <tr className="border-b border-border/50 text-left">
                    <th className="pb-4 font-semibold text-text">Date</th>
                    <th className="pb-4 font-semibold text-text">Plan</th>
                    <th className="pb-4 font-semibold text-text text-right">Amount</th>
                    <th className="pb-4 font-semibold text-text">Status</th>
                    <th className="pb-4 font-semibold text-text">Method</th>
                    <th className="pb-4 font-semibold text-text text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment, index) => (
                    <motion.tr
                      key={payment.id}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: index * 0.1 }}
                      className="border-b border-border/30 hover:bg-secondary-bg/50 transition-colors"
                    >
                      <td className="py-4 font-medium text-text">{formatDate(payment.date)}</td>
                      <td className="py-4 text-muted-text">{payment.plan}</td>
                      <td className="py-4 text-right font-semibold text-text">${payment.amount}</td>
                      <td className="py-4">{getStatusBadge(payment.status)}</td>
                      <td className="py-4 text-muted-text">{payment.method}</td>
                      <td className="py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" className="gap-1">
                            <Download className="w-4 h-4" aria-hidden="true" />
                            Receipt
                          </Button>
                          <Button variant="ghost" size="sm" asChild>
                            <a href={`/dashboard/payments/${payment.id}`}><ChevronRight className="w-4 h-4" aria-hidden="true" /></a>
                          </Button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 p-6 bg-secondary-bg/50 rounded-xl">
              <div className="grid md:grid-cols-3 gap-6 text-center">
                <div>
                  <p className="text-3xl font-bold text-primary">{payments.reduce((sum, p) => sum + p.amount, 0)}</p>
                  <p className="text-sm text-muted-text">Total Spent</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-text">{payments.filter(p => p.status === 'success').length}</p>
                  <p className="text-sm text-muted-text">Successful Payments</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-text">{payments.length}</p>
                  <p className="text-sm text-muted-text">Total Transactions</p>
                </div>
              </div>
            </div>
          </Container>
        </Section>
      </div>
    </UserLayout>
  );
}