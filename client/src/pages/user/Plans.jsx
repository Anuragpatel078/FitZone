import { motion } from 'framer-motion';
import { ChevronRight, Check } from 'lucide-react';
import UserLayout from '../../layouts/UserLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const plans = [
  {
    id: 'monthly',
    name: 'Monthly',
    duration: '1 Month',
    price: 149,
    popular: false,
    features: [
      'Full gym access 24/7',
      'All group classes included',
      'Locker room & amenities',
      'Mobile app access',
      'Guest pass (1/month)',
    ],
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
      'Everything in Monthly',
      'Quarterly fitness assessment',
      'Personalized program (1)',
      'Priority class booking',
      'Guest passes (3/month)',
      'Recovery suite access',
    ],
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
      'Everything in Half Year',
      'Monthly fitness assessments',
      'Personalized programs (4/year)',
      'Unlimited guest passes',
      'Free nutrition consultation',
      'Pro shop discount 20%',
      'Exclusive member events',
    ],
  },
];

export default function Plans() {
  return (
    <UserLayout>
      <div className="space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-3xl font-bold text-text">Available Plans</h1>
            <p className="text-muted-text mt-1">Upgrade or switch your membership anytime</p>
          </div>
        </motion.div>

        <Section>
          <Container>
            <div className="grid md:grid-cols-3 gap-6">
              {plans.map((plan, index) => (
                <motion.article
                  key={plan.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className={`relative card-hover p-6 h-full flex flex-col ${plan.popular ? 'border-primary/30 shadow-glow ring-1 ring-primary/20' : ''}`}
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
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm">
                        <Check className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="text-muted-text">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    variant={plan.popular ? 'primary' : 'outline'}
                    className="w-full"
                    asChild
                  >
                    <a href="/register">{plan.popular ? 'Select Plan' : 'Choose This Plan'} <ChevronRight className="w-4 h-4" aria-hidden="true" /></a>
                  </Button>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section variant="narrow" className="bg-secondary-bg/50">
          <Container size="narrow">
            <h2 className="text-2xl font-bold text-text text-center mb-6">Why Upgrade?</h2>
            <div className="grid md:grid-cols-3 gap-6 text-center">
              {[
                { icon: Check, title: 'Seamless Transition', desc: 'Your progress, history, and preferences transfer instantly' },
                { icon: Check, title: 'Prorated Billing', desc: 'Only pay the difference. No double charges, no wasted days' },
                { icon: Check, title: 'Immediate Benefits', desc: 'New plan features activate the moment you confirm' },
              ].map((item, index) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className="p-6"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <item.icon className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-text mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-text">{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </Container>
        </Section>
      </div>
    </UserLayout>
  );
}