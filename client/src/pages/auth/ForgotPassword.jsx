import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Loader2, Dumbbell, Mail, Check } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';

export default function ForgotPassword() {
  const [formData, setFormData] = useState({ email: '' });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState('email'); // 'email' | 'success'

  const validateEmail = () => {
    if (!formData.email.trim()) {
      setErrors({ email: 'Email is required' });
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setErrors({ email: 'Invalid email format' });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateEmail()) return;

    setIsSubmitting(true);

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    setIsSubmitting(false);
    setStep('success');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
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
          <h1 className="text-3xl font-bold text-text mb-2">Forgot Password?</h1>
          <p className="text-muted-text">Enter your email and we'll send you a reset link</p>
        </div>

        <Card variant="glassStrong" padding="lg">
          {step === 'email' && (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
                leftIcon={<Mail className="w-5 h-5" />}
              />

              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                {isSubmitting ? 'Sending...' : 'Send Reset Link'}
                <Loader2 className="w-5 h-5" aria-hidden="true" />
              </Button>
            </form>
          )}

          {step === 'success' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center space-y-6"
            >
              <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto">
                <Check className="w-8 h-8 text-success" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-text mb-2">Check Your Email</h2>
                <p className="text-muted-text mb-2">We've sent a password reset link to</p>
                <p className="text-primary font-medium">{formData.email}</p>
              </div>
              <p className="text-sm text-muted-text">
                Didn't receive it? Check your spam folder or{' '}
                <button
                  onClick={() => setStep('email')}
                  className="text-primary hover:text-primary-hover font-medium"
                >
                  try again
                </button>
              </p>
              <Button variant="secondary" asChild className="w-full">
                <Link to="/login">Back to Sign In</Link>
              </Button>
            </motion.div>
          )}
        </Card>

        <p className="text-center text-muted-text mt-6">
          Remember your password?{' '}
          <Link to="/login" className="text-primary hover:text-primary-hover font-medium transition-colors">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}