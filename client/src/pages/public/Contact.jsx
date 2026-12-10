import { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Phone, Mail, Clock, Send, Loader2 } from 'lucide-react';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import { Section, SectionHeader, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const contactInfo = [
  { icon: MapPin, title: 'Visit Us', details: ['123 Fitness Avenue', 'Health City, HC 12345', 'Main Entrance: Building A'] },
  { icon: Phone, title: 'Call Us', details: ['+1 (555) 123-4567', 'Mon-Fri: 6AM - 10PM', 'Sat-Sun: 8AM - 8PM'] },
  { icon: Mail, title: 'Email Us', details: ['hello@fitzone.com', 'support@fitzone.com', 'careers@fitzone.com'] },
  { icon: Clock, title: 'Facility Hours', details: ['Mon-Fri: 5:00 AM - 11:00 PM', 'Saturday: 7:00 AM - 9:00 PM', 'Sunday: 8:00 AM - 8:00 PM'] },
];

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.subject.trim()) newErrors.subject = 'Subject is required';
    if (!formData.message.trim()) newErrors.message = 'Message is required';
    else if (formData.message.trim().length < 10) newErrors.message = 'Message must be at least 10 characters';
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

    setIsSubmitting(false);
    setSubmitStatus('success');
    setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  return (
    <div className="min-h-screen bg-background text-text flex flex-col">
      <Navbar />

      <main className="flex-1">
        <section className="relative min-h-[50vh] flex items-center justify-center overflow-hidden bg-gradient-to-b from-background to-secondary-bg">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--primary)/5,_transparent_70%)]" />
          <Container className="relative z-10 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6"
            >
              Get In <span className="text-gradient">Touch</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-xl text-muted-text max-w-3xl mx-auto leading-relaxed"
            >
              Have questions? Want to book a tour? Ready to join? We'd love to hear from you.
            </motion.p>
          </Container>
        </section>

        <Section id="contact-info">
          <Container>
            <SectionHeader
              title="Contact Information"
              subtitle="Multiple ways to reach us. Choose what works best for you."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
              {contactInfo.map((info, index) => (
                <motion.article
                  key={info.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 h-full"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <info.icon className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-text mb-3">{info.title}</h3>
                  <ul className="space-y-1 text-sm text-muted-text" role="list">
                    {info.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                </motion.article>
              ))}
            </div>

            <div className="grid lg:grid-cols-2 gap-12">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="card-hover p-8"
              >
                <h3 className="text-2xl font-bold text-text mb-6">Send Us a Message</h3>
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div className="grid md:grid-cols-2 gap-5">
                    <Input
                      label="Full Name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      error={errors.name}
                      placeholder="John Doe"
                      required
                    />
                    <Input
                      label="Email Address"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      error={errors.email}
                      placeholder="john@example.com"
                      required
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-5">
                    <Input
                      label="Phone Number (Optional)"
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+1 (555) 000-0000"
                    />
                    <Input
                      label="Subject"
                      name="subject"
                      value={formData.subject}
                      onChange={handleChange}
                      error={errors.subject}
                      placeholder="Membership inquiry"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="message" className="label-base">Message</label>
                    <textarea
                      id="message"
                      name="message"
                      value={formData.message}
                      onChange={handleChange}
                      error={errors.message}
                      placeholder="Tell us how we can help you..."
                      className={cn('input-base min-h-[150px] resize-y', errors.message && 'border-error focus:border-error focus:ring-error/20')}
                      rows={5}
                      required
                    />
                    {errors.message && <p className="form-error" role="alert">{errors.message}</p>}
                  </div>
                  <Button type="submit" size="lg" className="w-full sm:w-auto" loading={isSubmitting}>
                    {isSubmitting ? 'Sending...' : 'Send Message'}
                    <Send className="w-5 h-5" aria-hidden="true" />
                  </Button>
                  {submitStatus === 'success' && (
                    <motion.p
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-success text-sm flex items-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Message sent successfully! We'll get back to you within 24 hours.
                    </motion.p>
                  )}
                </form>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="card-hover p-8"
              >
                <h3 className="text-2xl font-bold text-text mb-6">Visit In Person</h3>
                <p className="text-muted-text mb-6 leading-relaxed">
                  The best way to experience FITZONE is to see it yourself. Schedule a personalized tour with our team.
                </p>
                <div className="space-y-4 mb-6">
                  <div className="flex items-center gap-3 p-4 bg-secondary-bg rounded-lg border border-border/50">
                    <MapPin className="w-6 h-6 text-primary flex-shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-text">123 Fitness Avenue</p>
                      <p className="text-sm text-muted-text">Health City, HC 12345</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-secondary-bg rounded-lg border border-border/50">
                    <Clock className="w-6 h-6 text-primary flex-shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-text">Best Tour Times</p>
                      <p className="text-sm text-muted-text">Mon-Fri: 10AM-12PM or 2PM-6PM</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-secondary-bg rounded-lg border border-border/50">
                    <Phone className="w-6 h-6 text-primary flex-shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-text">Walk-ins Welcome</p>
                      <p className="text-sm text-muted-text">No appointment needed during staffed hours</p>
                    </div>
                  </div>
                </div>
                <Button variant="secondary" size="lg" asChild>
                  <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer">Get Directions</a>
                </Button>
              </motion.div>
            </div>
          </Container>
        </Section>

        <Section id="map" variant="full" className="py-0">
          <div className="aspect-video w-full">
            <iframe
              title="FITZONE Location Map"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3022.123456789!2d-73.987654!3d40.758987!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89c259a9b3117469%3A0x1234567890abcdef!2s123%20Fitness%20Ave%2C%20New%20York%2C%20NY%2010001!5e0!3m2!1sen!2sus!4v1234567890"
              style={{ border: 0, width: '100%', height: '100%' }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Section>

        <Section id="cta" className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5" aria-hidden="true" />
          <Container className="relative text-center max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-4xl md:text-5xl font-bold mb-6">
                Ready to <span className="text-gradient">Start?</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Join thousands who've already transformed. Your journey begins with a single message.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild>
                  <a href="/register">JOIN NOW</a>
                </Button>
                <Button variant="secondary" size="lg" asChild>
                  <a href="/membership">VIEW PLANS</a>
                </Button>
              </div>
            </motion.div>
          </Container>
        </Section>
      </main>

      <Footer />
    </div>
  );
}