import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Dumbbell, Check } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';

const passwordRequirements = [
  { text: 'At least 8 characters', test: (p) => p.length >= 8 },
  { text: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { text: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { text: 'One number', test: (p) => /[0-9]/.test(p) },
  { text: 'One special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required';
    else if (formData.name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!/^\+?[\d\s\-\(\)]{10,}$/.test(formData.phone)) newErrors.phone = 'Invalid phone number';
    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitStatus(null);

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Mock successful registration
    setIsSubmitting(false);
    setSubmitStatus('success');
    setTimeout(() => navigate('/dashboard'), 1500);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const getPasswordStrength = () => {
    if (!formData.password) return 0;
    let strength = 0;
    passwordRequirements.forEach((req) => {
      if (req.test(formData.password)) strength++;
    });
    return strength;
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-10">
          <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-text mb-6" aria-label="FitZone Home">
            <Dumbbell className="w-10 h-10 text-primary" aria-hidden="true" />
            <span>FITZONE</span>
          </Link>
          <h1 className="text-3xl font-bold text-text mb-2">Create Account</h1>
          <p className="text-muted-text">Start your transformation journey today</p>
        </div>

        <Card variant="glassStrong" padding="lg">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
              label="Full Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="John Doe"
              required
              autoComplete="name"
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
              autoComplete="email"
            />

            <Input
              label="Phone Number"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              error={errors.phone}
              placeholder="+1 (555) 000-0000"
              required
              autoComplete="tel"
            />

            <div className="relative">
              <label htmlFor="password" className="label-base">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  className={`input-base pr-12 ${errors.password ? 'border-error focus:border-error focus:ring-error/20' : ''}`}
                  required
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby="password-requirements"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-text hover:text-text transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="form-error" role="alert">{errors.password}</p>}

              <div id="password-requirements" className="mt-3 space-y-1.5" role="list" aria-label="Password requirements">
                {passwordRequirements.map((req, index) => {
                  const met = req.test(formData.password);
                  return (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                      className={`flex items-center gap-2 text-sm ${met ? 'text-success' : 'text-muted-text/60'}`}
                    >
                      <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d={met ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                      </svg>
                      <span>{req.text}</span>
                    </motion.li>
                  );
                })}
              </div>
            </div>

            <div className="relative">
              <label htmlFor="confirmPassword" className="label-base">Confirm Password</label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={`input-base pr-12 ${errors.confirmPassword ? 'border-error focus:border-error focus:ring-error/20' : ''}`}
                  required
                  autoComplete="new-password"
                  aria-invalid={!!errors.confirmPassword}
                />
              </div>
              {errors.confirmPassword && <p className="form-error" role="alert">{errors.confirmPassword}</p>}
            </div>

            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="terms"
                name="terms"
                required
                className="w-4 h-4 mt-0.5 rounded border-border bg-secondary-bg text-primary focus:ring-primary focus:ring-2"
              />
              <label htmlFor="terms" className="text-sm text-muted-text">
                I agree to the{' '}
                <Link to="/terms" className="text-primary hover:text-primary-hover">Terms of Service</Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-primary hover:text-primary-hover">Privacy Policy</Link>
              </label>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? 'Creating account...' : 'Create Account'}
              <Loader2 className="w-5 h-5" aria-hidden="true" />
            </Button>

            {submitStatus === 'success' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center p-4 bg-success/10 border border-success/20 rounded-lg"
              >
                <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6 text-success" aria-hidden="true" />
                </div>
                <p className="text-success font-medium">Account created successfully!</p>
                <p className="text-sm text-muted-text mt-1">Welcome to FITZONE. Redirecting to dashboard...</p>
              </motion.div>
            )}
          </form>

          <p className="text-center text-muted-text mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary hover:text-primary-hover font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </Card>
      </motion.div>
    </div>
  );
}