import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Bell, Shield, Globe, Database, Save, Loader2, Check } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const settingsTabs = [
  { id: 'general', label: 'General', icon: Globe },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'integrations', label: 'Integrations', icon: Database },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  const handleSave = async () => {
    setIsSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSaving(false);
    setSaveStatus('success');
    setTimeout(() => setSaveStatus(null), 3000);
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-3xl font-bold text-text">Settings</h1>
          <p className="text-muted-text mt-1">Configure platform settings and preferences</p>
        </motion.div>

        <Section>
          <Container size="wide">
            <div className="flex border-b border-border/50 mb-8" role="tablist">
              {settingsTabs.map((tab) => (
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
              {activeTab === 'general' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Platform Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Platform Name"
                          name="platformName"
                          defaultValue="FITZONE"
                        />
                        <Input
                          label="Support Email"
                          name="supportEmail"
                          type="email"
                          defaultValue="support@fitzone.com"
                        />
                      </div>
                      <Input
                        label="Platform URL"
                        name="platformUrl"
                        type="url"
                        defaultValue="https://fitzone.com"
                      />
                      <Input
                        label="Timezone"
                        name="timezone"
                        defaultValue="America/New_York"
                      />
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Branding</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid md:grid-cols-3 gap-5">
                        <div>
                          <label className="label-base">Primary Color</label>
                          <input type="color" defaultValue="#D0F529" className="w-full h-12 rounded-lg border border-border/50 bg-secondary-bg cursor-pointer" />
                        </div>
                        <div>
                          <label className="label-base">Secondary Color</label>
                          <input type="color" defaultValue="#CAEF41" className="w-full h-12 rounded-lg border border-border/50 bg-secondary-bg cursor-pointer" />
                        </div>
                        <div>
                          <label className="label-base">Background Color</label>
                          <input type="color" defaultValue="#0B0B0D" className="w-full h-12 rounded-lg border border-border/50 bg-secondary-bg cursor-pointer" />
                        </div>
                      </div>
                      <div>
                        <label className="label-base">Logo URL</label>
                        <input type="url" defaultValue="https://fitzone.com/logo.svg" className="input-base" />
                      </div>
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Default Settings</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Default Membership Plan"
                          name="defaultPlan"
                          defaultValue="Monthly"
                        />
                        <Input
                          label="Trial Period (days)"
                          name="trialDays"
                          type="number"
                          defaultValue="7"
                        />
                      </div>
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Auto-approve new members</p>
                          <p className="text-sm text-muted-text">Automatically activate new registrations</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Maintenance Mode</p>
                          <p className="text-sm text-muted-text">Disable new signups and show maintenance page</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-error"></div>
                        </label>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="flex justify-end">
                    <Button size="lg" onClick={handleSave} loading={isSaving}>
                      <Save className="w-5 h-5 mr-2" aria-hidden="true" />
                      Save Changes
                    </Button>
                  </div>
                </motion.div>
              )}

              {activeTab === 'notifications' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Email Templates</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {[
                        { name: 'Welcome Email', subject: 'Welcome to FITZONE!', enabled: true },
                        { name: 'Payment Receipt', subject: 'Your Payment Receipt', enabled: true },
                        { name: 'Membership Renewal', subject: 'Your Membership is Renewing', enabled: true },
                        { name: 'Class Reminder', subject: 'Upcoming Class Reminder', enabled: true },
                        { name: 'Password Reset', subject: 'Reset Your Password', enabled: true },
                      ].map((template) => (
                        <div key={template.name} className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                          <div>
                            <p className="font-medium text-text">{template.name}</p>
                            <p className="text-sm text-muted-text">Subject: {template.subject}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input type="checkbox" defaultChecked={template.enabled} className="sr-only peer" />
                              <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                            </label>
                            <Button variant="ghost" size="sm">Edit</Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Admin Alerts</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {[
                        { label: 'New User Registration', desc: 'Notify when a new user signs up', enabled: true },
                        { label: 'Payment Failed', desc: 'Alert when a payment fails', enabled: true },
                        { label: 'Membership Expiring', desc: 'Notify 7 days before membership expires', enabled: true },
                        { label: 'High Traffic Alert', desc: 'Alert when concurrent users exceed threshold', enabled: false },
                        { label: 'System Errors', desc: 'Notify on critical system errors', enabled: true },
                      ].map((alert) => (
                        <label key={alert.label} className="flex items-center justify-between cursor-pointer">
                          <div>
                            <p className="font-medium text-text">{alert.label}</p>
                            <p className="text-sm text-muted-text">{alert.desc}</p>
                          </div>
                          <input
                            type="checkbox"
                            defaultChecked={alert.enabled}
                            className="w-5 h-5 rounded border-border bg-secondary-bg text-primary focus:ring-primary focus:ring-2"
                          />
                        </label>
                      ))}
                    </CardContent>
                  </Card>

                  <div className="flex justify-end">
                    <Button size="lg" onClick={handleSave} loading={isSaving}>
                      <Save className="w-5 h-5 mr-2" aria-hidden="true" />
                      Save Changes
                    </Button>
                  </div>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Authentication</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Two-Factor Authentication</p>
                          <p className="text-sm text-muted-text">Require 2FA for all admin accounts</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Session Timeout</p>
                          <p className="text-sm text-muted-text">Auto-logout after inactivity</p>
                        </div>
                        <select className="input-base w-auto">
                          <option value="30">30 minutes</option>
                          <option value="60" defaultValue>1 hour</option>
                          <option value="120">2 hours</option>
                          <option value="480">8 hours</option>
                        </select>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Password Policy</p>
                          <p className="text-sm text-muted-text">Enforce strong passwords for all users</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>API Security</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Rate Limiting</p>
                          <p className="text-sm text-muted-text">Limit API requests per minute</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Max Requests/Minute"
                          name="rateLimit"
                          type="number"
                          defaultValue="100"
                        />
                        <Input
                          label="Block Duration (minutes)"
                          name="blockDuration"
                          type="number"
                          defaultValue="15"
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Admin Access</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-muted-text">Manage admin user accounts and permissions.</p>
                      <Button variant="outline" asChild>
                        <a href="/admin/users?role=admin">Manage Admins</a>
                      </Button>
                    </CardContent>
                  </Card>

                  <div className="flex justify-end">
                    <Button size="lg" onClick={handleSave} loading={isSaving}>
                      <Save className="w-5 h-5 mr-2" aria-hidden="true" />
                      Save Changes
                    </Button>
                  </div>
                </motion.div>
              )}

              {activeTab === 'integrations' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Payment Gateway</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                            <DollarSign className="w-6 h-6 text-primary" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-medium text-text">Razorpay</p>
                            <p className="text-sm text-muted-text">Primary payment processor</p>
                          </div>
                        </div>
                        <Badge variant="success">Connected</Badge>
                      </div>
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Key ID"
                          name="razorpayKeyId"
                          type="password"
                          placeholder="rzp_live_********"
                        />
                        <Input
                          label="Key Secret"
                          name="razorpayKeySecret"
                          type="password"
                          placeholder="****************"
                        />
                      </div>
                      <div className="flex items-center justify-between p-4 bg-secondary-bg/50 rounded-lg">
                        <div>
                          <p className="font-medium text-text">Test Mode</p>
                          <p className="text-sm text-muted-text">Use sandbox environment for testing</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" className="sr-only peer" />
                          <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-warning"></div>
                        </label>
                      </div>
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Email Service</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="SMTP Host"
                          name="smtpHost"
                          placeholder="smtp.sendgrid.net"
                        />
                        <Input
                          label="SMTP Port"
                          name="smtpPort"
                          type="number"
                          placeholder="587"
                        />
                      </div>
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Username"
                          name="smtpUser"
                          placeholder="apikey"
                        />
                        <Input
                          label="Password"
                          name="smtpPass"
                          type="password"
                          placeholder="****************"
                        />
                      </div>
                      <div>
                        <label className="label-base">From Email</label>
                        <input type="email" defaultValue="noreply@fitzone.com" className="input-base" />
                      </div>
                    </CardContent>
                  </Card>

                  <Card variant="hover" padding="lg">
                    <CardHeader>
                      <CardTitle>Analytics & Tracking</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid md:grid-cols-2 gap-5">
                        <Input
                          label="Google Analytics ID"
                          name="gaId"
                          placeholder="G-XXXXXXXXXX"
                        />
                        <Input
                          label="Facebook Pixel ID"
                          name="fbPixelId"
                          placeholder="1234567890"
                        />
                      </div>
                      <div>
                        <label className="label-base">Custom Head Scripts</label>
                        <textarea className="input-base min-h-[100px] font-mono text-sm" placeholder="&lt;script&gt;...&lt;/script&gt;" />
                      </div>
                    </CardContent>
                  </Card>

                  <div className="flex justify-end">
                    <Button size="lg" onClick={handleSave} loading={isSaving}>
                      <Save className="w-5 h-5 mr-2" aria-hidden="true" />
                      Save Changes
                    </Button>
                  </div>
                </motion.div>
              )}
            </div>
          </Container>
        </Section>
      </div>
    </AdminLayout>
  );
}