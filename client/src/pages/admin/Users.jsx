import { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, MoreVertical, Edit, Trash2, UserPlus, ChevronRight } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockUsers = [
  { id: 1, name: 'Sarah Chen', email: 'sarah.chen@email.com', phone: '+1 (555) 123-4567', plan: 'Annual', status: 'active', role: 'member', joined: '2023-01-15', lastActive: '2024-06-10' },
  { id: 2, name: 'Marcus Johnson', email: 'marcus.j@email.com', phone: '+1 (555) 234-5678', plan: 'Half Year', status: 'active', role: 'member', joined: '2023-03-22', lastActive: '2024-06-09' },
  { id: 3, name: 'Emily Davis', email: 'emily.davis@email.com', phone: '+1 (555) 345-6789', plan: 'Monthly', status: 'trial', role: 'member', joined: '2024-06-01', lastActive: '2024-06-08' },
  { id: 4, name: 'James Wilson', email: 'j.wilson@email.com', phone: '+1 (555) 456-7890', plan: 'Annual', status: 'expired', role: 'member', joined: '2022-11-10', lastActive: '2024-05-15' },
  { id: 5, name: 'Lisa Anderson', email: 'lisa.a@email.com', phone: '+1 (555) 567-8901', plan: 'Half Year', status: 'active', role: 'member', joined: '2023-07-18', lastActive: '2024-06-10' },
  { id: 6, name: 'David Kim', email: 'david.kim@email.com', phone: '+1 (555) 678-9012', plan: 'Monthly', status: 'active', role: 'member', joined: '2024-02-14', lastActive: '2024-06-09' },
  { id: 7, name: 'Admin User', email: 'admin@fitzone.com', phone: '+1 (555) 789-0123', plan: 'N/A', status: 'active', role: 'admin', joined: '2022-01-01', lastActive: '2024-06-10' },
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
      return <Badge variant="success">{status}</Badge>;
    case 'trial':
      return <Badge variant="warning">{status}</Badge>;
    case 'expired':
      return <Badge variant="error">{status}</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
};

const getRoleBadge = (role) => {
  return role === 'admin' ? (
    <Badge variant="popular">{role}</Badge>
  ) : (
    <Badge variant="default">{role}</Badge>
  );
};

export default function Users() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('joined');
  const [sortOrder, setSortOrder] = useState('desc');

  const filteredUsers = mockUsers
    .filter((user) => {
      const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      return matchesSearch && matchesStatus && matchesRole;
    })
    .sort((a, b) => {
      let aVal = a[sortBy];
      let bVal = b[sortBy];
      if (sortBy === 'joined' || sortBy === 'lastActive') {
        aVal = new Date(aVal).getTime();
        bVal = new Date(bVal).getTime();
      }
      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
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
            <h1 className="text-3xl font-bold text-text">User Management</h1>
            <p className="text-muted-text mt-1">View and manage all platform users</p>
          </div>
          <Button asChild>
            <a href="/admin/users/new"><UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />Add User</a>
          </Button>
        </motion.div>

        <Section>
          <Container>
            <Card variant="hover" padding="base">
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-text" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input-base pl-12"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input-base w-auto"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="trial">Trial</option>
                    <option value="expired">Expired</option>
                  </select>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="input-base w-auto"
                  >
                    <option value="all">All Roles</option>
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="input-base w-auto"
                  >
                    <option value="joined">Joined Date</option>
                    <option value="lastActive">Last Active</option>
                    <option value="name">Name</option>
                  </select>
                  <button
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="btn-ghost btn-sm p-2"
                    aria-label={sortOrder === 'asc' ? 'Sort descending' : 'Sort ascending'}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sortOrder === 'asc' ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead>
                    <tr className="border-b border-border/50 text-left">
                      <th className="pb-3 font-semibold text-text">User</th>
                      <th className="pb-3 font-semibold text-text">Plan</th>
                      <th className="pb-3 font-semibold text-text">Status</th>
                      <th className="pb-3 font-semibold text-text">Role</th>
                      <th className="pb-3 font-semibold text-text">Joined</th>
                      <th className="pb-3 font-semibold text-text">Last Active</th>
                      <th className="pb-3 font-semibold text-text text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user, index) => (
                      <motion.tr
                        key={user.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        className="border-b border-border/30 hover:bg-secondary-bg/50"
                      >
                        <td className="py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-primary font-semibold">
                                {user.name.split(' ').map(n => n[0]).join('')}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-text">{user.name}</p>
                              <p className="text-sm text-muted-text">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-muted-text">{user.plan}</td>
                        <td className="py-3">{getStatusBadge(user.status)}</td>
                        <td className="py-3">{getRoleBadge(user.role)}</td>
                        <td className="py-3 text-muted-text">{formatDate(user.joined)}</td>
                        <td className="py-3 text-muted-text">{formatDate(user.lastActive)}</td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" className="gap-1" asChild>
                              <a href={`/admin/users/${user.id}`}><Edit className="w-4 h-4" aria-hidden="true" /></a>
                            </Button>
                            <Button variant="ghost" size="sm" className="text-error hover:text-error hover:bg-error/10">
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button variant="ghost" size="sm" className="gap-1" asChild>
                              <a href={`/admin/users/${user.id}`}><ChevronRight className="w-4 h-4" aria-hidden="true" /></a>
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredUsers.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-text">No users found matching your criteria.</p>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between">
                <p className="text-sm text-muted-text">
                  Showing {filteredUsers.length} of {mockUsers.length} users
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" disabled>Previous</Button>
                  <Button variant="ghost" size="sm" disabled>Next</Button>
                </div>
              </div>
            </Card>
          </Container>
        </Section>
      </div>
    </AdminLayout>
  );
}