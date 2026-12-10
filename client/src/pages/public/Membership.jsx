import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Dumbbell, Trophy, Shield, Users, Sparkles, Star, Check, ChevronRight, HelpCircle } from 'lucide-react';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import { Section, SectionHeader, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const membershipPlans = [
  {
    id: 'monthly',
    name: 'Monthly',
    duration: '1 Month',
    price: 149,
    originalPrice: null,
    popular: false,
    badge: null,
    features: [
      { text: 'Full gym access 24/7', included: true },
      { text: 'All group classes included', included: true },
      { text: 'Locker room & premium amenities', included: true },
      { text: 'Mobile app access & booking', included: true },
      { text: 'Guest pass (1 per month)', included: true },
      { text: 'Quarterly fitness assessment', included: false },
      { text: 'Personalized training program', included: false },
      { text: 'Recovery suite access', included: false },
      { text: 'Priority class booking', included: false },
      { text: 'Nutrition consultation', included: false },
    ],
    cta: 'Start Monthly',
    accent: '#D0F529',
  },
  {
    id: 'half-year',
    name: 'Half Year',
    duration: '6 Months',
    price: 799,
    originalPrice: 894,
    popular: true,
    badge: 'Save 10%',
    features: [
      { text: 'Full gym access 24/7', included: true },
      { text: 'All group classes included', included: true },
      { text: 'Locker room & premium amenities', included: true },
      { text: 'Mobile app access & booking', included: true },
      { text: 'Guest passes (3 per month)', included: true },
      { text: 'Quarterly fitness assessment', included: true },
      { text: 'Personalized training program (1)', included: true },
      { text: 'Recovery suite access', included: true },
      { text: 'Priority class booking', included: true },
      { text: 'Nutrition consultation', included: false },
    ],
    cta: 'Most Popular',
    accent: '#D0F529',
  },
  {
    id: 'annual',
    name: 'Annual',
    duration: '1 Year',
    price: 1499,
    originalPrice: 1788,
    popular: false,
    badge: 'Save 16%',
    features: [
      { text: 'Full gym access 24/7', included: true },
      { text: 'All group classes included', included: true },
      { text: 'Locker room & premium amenities', included: true },
      { text: 'Mobile app access & booking', included: true },
      { text: 'Unlimited guest passes', included: true },
      { text: 'Monthly fitness assessments', included: true },
      { text: 'Personalized programs (4 per year)', included: true },
      { text: 'Recovery suite access', included: true },
      { text: 'Priority class booking', included: true },
      { text: 'Nutrition consultation (quarterly)', included: true },
      { text: 'Pro shop discount 20%', included: true },
      { text: 'Exclusive member events', included: true },
    ],
    cta: 'Best Value',
    accent: '#CAEF41',
  },
];

const faqs = [
  {
    question: 'Can I upgrade or downgrade my plan?',
    answer: 'Yes, you can change your plan at any time. Upgrades take effect immediately with prorated billing. Downgrades apply at your next billing cycle.',
  },
  {
    question: 'Is there a cancellation fee?',
    answer: 'No. You can cancel anytime with no penalties. Your access continues until the end of your current billing period.',
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We accept all major credit cards, debit cards, and digital wallets. Annual plans can also be paid via bank transfer.',
  },
  {
    question: 'Can I freeze my membership?',
    answer: 'Yes, you can freeze your membership for up to 3 months per year for travel, injury, or personal reasons. Contact our team to arrange.',
  },
  {
    question: 'Are there any hidden fees?',
    answer: 'Absolutely not. The price you see is the price you pay. No enrollment fees, no maintenance fees, no cancellation fees.',
  },
  {
    question: 'Do you offer student or corporate discounts?',
    answer: 'Yes! Students with valid ID receive 15% off. Corporate partnerships start at 5+ employees with tiered discounts up to 25%.',
  },
];

export default function Membership() {
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [openFaq, setOpenFaq] = useState(null);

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
              Membership <span className="text-gradient">Plans</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-xl text-muted-text max-w-3xl mx-auto leading-relaxed"
            >
              Simple, transparent pricing. No hidden fees. No contracts. Cancel anytime.
            </motion.p>
          </Container>
        </section>

        <Section id="plans">
          <Container>
            <div className="flex items-center justify-between mb-12">
              <SectionHeader title="Choose Your Plan" subtitle="All plans include full facility access. Upgrade or downgrade anytime." align="left" />
              <div className="flex items-center gap-4 bg-secondary-bg rounded-full p-1 border border-border/50">
                {['monthly', 'annual'].map((cycle) => (
                  <button
                    key={cycle}
                    onClick={() => setBillingCycle(cycle)}
                    className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      billingCycle === cycle
                        ? 'bg-primary text-background shadow-glow'
                        : 'text-muted-text hover:text-text'
                    }`}
                  >
                    {cycle === 'monthly' ? 'Monthly' : 'Annual (Save 16%)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {membershipPlans.map((plan, index) => (
                <motion.article
                  key={plan.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className={`
                    relative card-hover p-6 h-full flex flex-col
                    ${plan.popular ? 'border-primary/30 shadow-glow ring-1 ring-primary/20' : ''}
                  `}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge variant="popular" className="px-3 py-1">MOST POPULAR</Badge>
                    </div>
                  )}

                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-text mb-1">{plan.name}</h3>
                    <p className="text-muted-text text-sm">{plan.duration}</p>
                  </div>

                  <div className="mb-4">
                    <div className="flex items-baseline gap-1 mb-1">
                      <span className="text-4xl font-bold text-text">${plan.price}</span>
                      <span className="text-muted-text">/ {plan.duration.toLowerCase()}</span>
                    </div>
                    {plan.originalPrice && (
                      <p className="text-sm line-through text-muted-text/50">
                        ${plan.originalPrice} / {plan.duration.toLowerCase()}
                      </p>
                    )}
                    {plan.badge && (
                      <p className="text-sm text-success mt-1">{plan.badge}</p>
                    )}
                  </div>

                  <ul className="space-y-3 mb-6 flex-1" role="list">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm">
                        {feature.included ? (
                          <svg className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5 text-muted-text/30 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        )}
                        <span className={feature.included ? 'text-muted-text' : 'text-muted-text/40 line-through'}>
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    variant={plan.popular ? 'primary' : 'outline'}
                    className="w-full"
                    style={{ '--tw-ring-color': plan.accent }}
                    asChild
                  >
                    <Link to="/register">{plan.cta}</Link>
                  </Button>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="comparison" variant="narrow" className="bg-secondary-bg/50">
          <Container size="narrow">
            <SectionHeader
              title="Quick Comparison"
              subtitle="See the key differences at a glance."
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left" role="table">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="pb-4 font-semibold text-text">Feature</th>
                    {membershipPlans.map((plan) => (
                      <th key={plan.id} className="pb-4 text-center font-semibold text-text">
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { key: 'access', label: '24/7 Gym Access' },
                    { key: 'classes', label: 'All Group Classes' },
                    { key: 'locker', label: 'Locker Room & Amenities' },
                    { key: 'app', label: 'Mobile App & Booking' },
                    { key: 'guest', label: 'Guest Passes', detail: '1/mo • 3/mo • Unlimited' },
                    { key: 'assessment', label: 'Fitness Assessments', detail: '— • Quarterly • Monthly' },
                    { key: 'program', label: 'Personalized Programs', detail: '— • 1/year • 4/year' },
                    { key: 'recovery', label: 'Recovery Suite Access' },
                    { key: 'priority', label: 'Priority Booking' },
                    { key: 'nutrition', label: 'Nutrition Consultation', detail: '— • — • Quarterly' },
                    { key: 'discount', label: 'Pro Shop Discount', detail: '— • — • 20%' },
                    { key: 'events', label: 'Exclusive Events' },
                  ].map((row) => (
                    <tr key={row.key} className="border-b border-border/30">
                      <td className="py-4 font-medium text-text">{row.label}</td>
                      {membershipPlans.map((plan) => {
                        const details = {
                          access: true,
                          classes: true,
                          locker: true,
                          app: true,
                          guest: true,
                          assessment: plan.id !== 'monthly',
                          program: plan.id !== 'monthly',
                          recovery: plan.id !== 'monthly',
                          priority: plan.id !== 'monthly',
                          nutrition: plan.id === 'annual',
                          discount: plan.id === 'annual',
                          events: plan.id === 'annual',
                        };
                        return (
                          <td key={plan.id} className="py-4 text-center">
                            {details[row.key] ? (
                              <Check className="w-5 h-5 text-primary mx-auto" aria-hidden="true" />
                            ) : (
                              <span className="text-muted-text/40">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Container>
        </Section>

        <Section id="faq" variant="narrow">
          <Container size="narrow">
            <SectionHeader
              title="Frequently Asked Questions"
              subtitle="Everything you need to know before joining."
            />
            <div className="space-y-4 max-w-3xl mx-auto">
              {faqs.map((faq, index) => (
                <motion.div
                  key={faq.question}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                >
                  <Card variant="glass" className="overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(openFaq === index ? null : index)}
                      className="w-full p-6 flex items-center justify-between gap-4 text-left"
                      aria-expanded={openFaq === index}
                    >
                      <span className="font-medium text-text pr-4">{faq.question}</span>
                      <HelpCircle className={`w-5 h-5 text-muted-text flex-shrink-0 transition-transform ${openFaq === index ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    <AnimatePresence>
                      {openFaq === index && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeInOut' }}
                        >
                          <div className="px-6 pb-6 border-t border-border/50">
                            <p className="text-muted-text leading-relaxed">{faq.answer}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                </motion.div>
              ))}
            </div>
          </Container>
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
                Still Have <span className="text-gradient">Questions?</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Our team is here to help you find the perfect plan. Chat with us, call us, or visit for a tour.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild>
                  <Link to="/contact">CONTACT US</Link>
                </Button>
                <Button variant="secondary" size="lg" asChild>
                  <Link to="/register">START FREE TRIAL</Link>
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