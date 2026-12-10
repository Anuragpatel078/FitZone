import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, Calendar, Shield, Loader2, Check, Camera } from 'lucide-react';
import UserLayout from '../../layouts/UserLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockUser = {
  name: 'Alex Johnson',
  email: 'alex.johnson@email.com',
  phone: '+1 (555) 123-4567',
  joinDate: '2023-06-15',
  avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
};

export default function Profile() {
  const [activeTab, setActiveTab] = useState('profile');
  const [formData, setFormData] = useState({
    name: mockUser.name,
    email: mockUser.email,
    phone: mockUser.phone,
  });
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Mail },
  ];

  const validateProfile = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    else if (formData.name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validateProfile()) return;

    setIsSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSaving(false);
    setSaveStatus('success');
    setTimeout(() => setSaveStatus(null), 3000);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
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
        >
          <h1 className="text-3xl font-bold text-text">Profile Settings</h1>
          <p className="text-muted-text mt-1">Manage your account information and preferences</p>
        </motion.div>

        <Section>
          <Container size="narrow">
            <div className="grid lg:grid-cols-4 gap-8">
              <motion.aside
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-1 space-y-6"
              >
                <Card variant="hover" padding="base" className="text-center">
                  <div className="relative w-24 h-24 mx-auto mb-4">
                    <img
                      src={mockUser.avatar}
                      alt={mockUser.name}
                      className="w-full h-full rounded-full object-cover border-4 border-border/50"
                    />
                    <button className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-primary text-background flex items-center justify-center hover:opacity-90 transition-opacity" aria-label="Change avatar">
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                  <h2 className="text-xl font-bold text-text">{formData.name}</h2>
                  <p className="text-sm text-muted-text">{formData.email}</p>
                  <Badge variant="default" className="mt-2 inline-flex">
                    <Calendar className="w-3 h-3 mr-1" aria-hidden="true" />
                    Member since {formatDate(mockUser.joinDate)}
                  </Badge>
                </Card>

                <Card variant="hover" padding="base">
                  <h3 className="font-semibold text-text mb-4">Account Info</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Status</span>
                      <Badge variant="success">Active</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Role</span>
                      <span className="font-medium text-text">Member</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Verified</span>
                      <Badge variant="success">Email Verified</Badge>
                    </div>
                  </div>
                </Card>

                <Card variant="hover" padding="base">
                  <h3 className="font-semibold text-text mb-4">Quick Actions</h3>
                  <div className="space-y-2">
                    <Button variant="outline" asChild className="w-full justify-start">
                      <a href="/dashboard/membership">Manage Membership</a>
                    </Button>
                    <Button variant="outline" asChild className="w-full justify-start">
                      <a href="/dashboard/payments">Payment History</a>
                    </Button>
                    <Button variant="ghost" className="w-full justify-start text-error hover:text-error hover:bg-error/10">
                      Delete Account
                    </Button>
                  </div>
                </Card>
              </motion.aside>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="lg:col-span-3 space-y-6"
              >
                <div className="flex border-b border-border/50" role="tablist">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      aria-controls={`${tab.id}-panel`}
                      id={`${tab.id}-tab`}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 px-4 py-4 border-b-2 -mb-px font-medium text-sm transition-all ${
                        activeTab === tab.id
                          ? 'border-primary text-primary'
                          : 'text-muted-text hover:text-text hover:border-border'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" aria-hidden="true" />
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div role="tabpanel" id={`${activeTab}-panel`} aria-labelledby={`${activeTab}-tab`}>
                  {activeTab === 'profile' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-6"
                    >
                      <form onSubmit={handleSave} className="space-y-6" noValidate>
                        <CardHeader>
                          <CardTitle>Personal Information</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5">
                          <div className="grid md:grid-cols-2 gap-5">
                            <Input
                              label="Full Name"
                              name="name"
                              value={formData.name}
                              onChange={handleChange}
                              error={errors.name}
                              placeholder="Your full name"
                              required
                            />
                            <Input
                              label="Email Address"
                              name="email"
                              type="email"
                              value={formData.email}
                              onChange={handleChange}
                              error={errors.email}
                              placeholder="you@example.com"
                              required
                            />
                          </div>
                          <Input
                            label="Phone Number"
                            name="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={handleChange}
                            error={errors.phone}
                            placeholder="+1 (555) 000-0000"
                            required
                          />
                          <div className="pt-4 border-t border-border/50 flex justify-end">
                            <Button type="submit" size="lg" loading={isSaving}>
                              {isSaving ? 'Saving...' : 'Save Changes'}
                              <Loader2 className="w-5 h-5" aria-hidden="true" />
                            </Button>
                          </div>
                        </CardContent>
                      </form>

                      {saveStatus === 'success' && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-4 bg-success/10 border border-success/20 rounded-lg flex items-center gap-3 text-success"
                        >
                          <Check className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                          <div>
                            <p className="font-medium">Changes saved successfully!</p>
                            <p className="text-sm">Your profile has been updated.</p>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'security' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-6"
                    >
                      <Card variant="hover" padding="base">
                        <CardHeader>
                          <CardTitle>Change Password</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5">
                          <Input
                            label="Current Password"
                            name="currentPassword"
                            type="password"
                            placeholder="Enter current password"
                          />
                          <Input
                            label="New Password"
                            name="newPassword"
                            type="password"
                            placeholder="Enter new password"
                          />
                          <Input
                            label="Confirm New Password"
                            name="confirmPassword"
                            type="password"
                            placeholder="Confirm new password"
                          />
                          <Button variant="primary" size="lg">Update Password</Button>
                        </CardContent>
                      </Card>

                      <Card variant="hover" padding="base">
                        <CardHeader>
                          <CardTitle>Two-Factor Authentication</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <p className="text-sm text-muted-text">Add an extra layer of security to your account.</p>
                          <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                            <div>
                              <p className="font-medium text-text">Authenticator App</p>
                              <p className="text-sm text-muted-text">Not configured</p>
                            </div>
                            <Button variant="outline" size="sm">Enable</Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card variant="hover" padding="base">
                        <CardHeader>
                          <CardTitle>Active Sessions</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <Shield className="w-5 h-5 text-primary" aria-hidden="true" />
                              </div>
                              <div>
                                <p className="font-medium text-text">Current Session</p>
                                <p className="text-sm text-muted-text">Chrome on Windows • Active now</p>
                              </div>
                            </div>
                            <Badge variant="success">Active</Badge>
                          </div>
                          <Button variant="ghost" size="sm" className="w-full justify-start text-error hover:text-error hover:bg-error/10">
                            Sign Out of All Sessions
                          </Button>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}

                  {activeTab === 'notifications' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-6"
                    >
                      <Card variant="hover" padding="base">
                        <CardHeader>
                          <CardTitle>Email Notifications</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {[
                            { label: 'Workout Reminders', desc: 'Get notified about upcoming scheduled workouts', enabled: true },
                            { label: 'Class Bookings', desc: 'Confirmations and reminders for booked classes', enabled: true },
                            { label: 'Payment Receipts', desc: 'Receive receipts for all transactions', enabled: true },
                            { label: 'Membership Updates', desc: 'Renewal reminders and plan changes', enabled: true },
                            { label: 'Promotions & Offers', desc: 'Special deals and new program announcements', enabled: false },
                            { label: 'Weekly Progress Report', desc: 'Summary of your weekly activity and achievements', enabled: true },
                          ].map((item) => (
                            <label key={item.label} className="flex items-center justify-between cursor-pointer">
                              <div>
                                <p className="font-medium text-text">{item.label}</p>
                                <p className="text-sm text-muted-text">{item.desc}</p>
                              </div>
                              <input
                                type="checkbox"
                                defaultChecked={item.enabled}
                                className="w-5 h-5 rounded border-border bg-secondary-bg text-primary focus:ring-primary focus:ring-2"
                              />
                            </label>
                          ))}
                        </CardContent>
                      </Card>

                      <Card variant="hover" padding="base">
                        <CardHeader>
                          <CardTitle>Push Notifications</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <p className="text-sm text-muted-text">Enable browser notifications for real-time updates.</p>
                          <Button variant="outline">Enable Push Notifications</Button>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            </div>
          </Container>
        </Section>
      </div>
    </UserLayout>
  );
}