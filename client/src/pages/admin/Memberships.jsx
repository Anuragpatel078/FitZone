import { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, ChevronRight, Calendar, AlertCircle, CheckCircle } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockMemberships = [
  { id: 1, user: 'Sarah Chen', email: 'sarah.chen@email.com', plan: 'Annual', status: 'active', startDate: '2024-01-15', expiryDate: '2025-01-15', autoRenew: true },
  { id: 2, user: 'Marcus Johnson', email: 'marcus.j@email.com', plan: 'Half Year', status: 'active', startDate: '2024-03-10', expiryDate: '2024-09-10', autoRenew: true },
  { id: 3, user: 'Emily Davis', email: 'emily.davis@email.com', plan: 'Monthly', status: 'trial', startDate: '2024-06-01', expiryDate: '2024-07-01', autoRenew: false },
  { id: 4, user: 'James Wilson', email: 'j.wilson@email.com', plan: 'Annual', status: 'expired', startDate: '2023-11-10', expiryDate: '2024-11-10', autoRenew: false },
  { id: 5, user: 'Lisa Anderson', email: 'lisa.a@email.com', plan: 'Half Year', status: 'active', startDate: '2024-01-18', expiryDate: '2024-07-18', autoRenew: true },
  { id: 6, user: 'David Kim', email: 'david.kim@email.com', plan: 'Monthly', status: 'cancelled', startDate: '2024-02-14', expiryDate: '2024-05-14', autoRenew: false },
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
    case 'active':
      return <Badge variant="success"><CheckCircle className="w-3 h-3 mr-1" aria-hidden="true" />Active</Badge>;
    case 'trial':
      return <Badge variant="warning"><Calendar className="w-3 h-3 mr-1" aria-hidden="true" />Trial</Badge>;
    case 'expired':
      return <Badge variant="error"><AlertCircle className="w-3 h-3 mr-1" aria-hidden="true" />Expired</Badge>;
    case 'cancelled':
      return <Badge variant="default"><AlertCircle className="w-3 h-3 mr-1" aria-hidden="true" />Cancelled</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
};

export default function Memberships() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredMemberships = mockMemberships.filter((m) => {
    const matchesSearch = m.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = mockMemberships.filter(m => m.status === 'active').length;
  const trialCount = mockMemberships.filter(m => m.status === 'trial').length;
  const expiredCount = mockMemberships.filter(m => m.status === 'expired').length;
  const cancelledCount = mockMemberships.filter(m => m.status === 'cancelled').length;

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
            <h1 className="text-3xl font-bold text-text">Membership Records</h1>
            <p className="text-muted-text mt-1">View and manage all member subscriptions</p>
          </div>
        </motion.div>

        <Section>
          <Container>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <Card variant="hover" padding="base" className="text-center">
                <p className="text-3xl font-bold text-success">{activeCount}</p>
                <p className="text-sm text-muted-text">Active</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <p className="text-3xl font-bold text-warning">{trialCount}</p>
                <p className="text-sm text-muted-text">Trial</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <p className="text-3xl font-bold text-error">{expiredCount}</p>
                <p className="text-sm text-muted-text">Expired</p>
              </Card>
              <Card variant="hover" padding="base" className="text-center">
                <p className="text-3xl font-bold text-muted-text">{cancelledCount}</p>
                <p className="text-sm text-muted-text">Cancelled</p>
              </Card>
            </div>

            <Card variant="hover" padding="base">
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-text" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Search memberships..."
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
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                  <option value="expired">Expired</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead>
                    <tr className="border-b border-border/50 text-left">
                      <th className="pb-3 font-semibold text-text">Member</th>
                      <th className="pb-3 font-semibold text-text">Plan</th>
                      <th className="pb-3 font-semibold text-text">Status</th>
                      <th className="pb-3 font-semibold text-text">Start Date</th>
                      <th className="pb-3 font-semibold text-text">Expiry Date</th>
                      <th className="pb-3 font-semibold text-text">Auto-Renew</th>
                      <th className="pb-3 font-semibold text-text text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMemberships.map((m, index) => (
                      <motion.tr
                        key={m.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        className="border-b border-border/30 hover:bg-secondary-bg/50"
                      >
                        <td className="py-3">
                          <div>
                            <p className="font-medium text-text">{m.user}</p>
                            <p className="text-sm text-muted-text">{m.email}</p>
                          </div>
                        </td>
                        <td className="py-3 text-muted-text">{m.plan}</td>
                        <td className="py-3">{getStatusBadge(m.status)}</td>
                        <td className="py-3 text-muted-text">{formatDate(m.startDate)}</td>
                        <td className="py-3 text-muted-text">{formatDate(m.expiryDate)}</td>
                        <td className="py-3">
                          {m.autoRenew ? (
                            <Badge variant="success" className="text-xs">Enabled</Badge>
                          ) : (
                            <Badge variant="default" className="text-xs">Disabled</Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <Button variant="ghost" size="sm" asChild>
                            <a href={`/admin/memberships/${m.id}`}><ChevronRight className="w-4 h-4" aria-hidden="true" /></a>
                          </Button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredMemberships.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-text">No memberships found matching your criteria.</p>
                </div>
              )}
            </Card>
          </Container>
        </Section>
      </div>
    </AdminLayout>
  );
}