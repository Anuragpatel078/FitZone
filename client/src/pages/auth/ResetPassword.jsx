import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Dumbbell, Check } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState(token ? 'reset' : 'invalid'); // 'reset' | 'success' | 'invalid'

  const validateForm = () => {
    const newErrors = {};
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

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    setIsSubmitting(false);
    setStep('success');
    setTimeout(() => navigate('/login'), 2000);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  if (step === 'invalid') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-md text-center"
        >
          <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-text mb-6" aria-label="FitZone Home">
            <Dumbbell className="w-10 h-10 text-primary" aria-hidden="true" />
            <span>FITZONE</span>
          </Link>
          <div className="w-16 h-16 rounded-full bg-error/20 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-text mb-2">Invalid Reset Link</h1>
          <p className="text-muted-text mb-6">This password reset link is invalid or has expired.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild>
              <Link to="/forgot-password">Request New Link</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/login">Back to Sign In</Link>
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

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
          {step === 'reset' ? (
            <>
              <h1 className="text-3xl font-bold text-text mb-2">Reset Password</h1>
              <p className="text-muted-text">Enter your new password below</p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-success" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text mb-2">Password Updated!</h1>
              <p className="text-muted-text">Your password has been successfully reset.</p>
            </>
          )}
        </div>

        <Card variant="glassStrong" padding="lg">
          {step === 'reset' && (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="relative">
                <label htmlFor="password" className="label-base">New Password</label>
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

                <div className="mt-3 space-y-1.5" role="list" aria-label="Password requirements">
                  {[
                    { text: 'At least 8 characters', test: (p) => p.length >= 8 },
                    { text: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
                    { text: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
                    { text: 'One number', test: (p) => /[0-9]/.test(p) },
                    { text: 'One special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
                  ].map((req, index) => {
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
                <label htmlFor="confirmPassword" className="label-base">Confirm New Password</label>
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

              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                {isSubmitting ? 'Updating...' : 'Reset Password'}
                <Loader2 className="w-5 h-5" aria-hidden="true" />
              </Button>
            </form>
          )}

          {step === 'success' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center space-y-4"
            >
              <p className="text-success font-medium">Redirecting to sign in...</p>
              <Button variant="secondary" asChild className="w-full">
                <Link to="/login">Go to Sign In</Link>
              </Button>
            </motion.div>
          )}
        </Card>
      </motion.div>
    </div>
  );
}