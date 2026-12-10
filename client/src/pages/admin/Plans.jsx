import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Edit, Trash2, ChevronRight, ToggleLeft, ToggleRight, DollarSign } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Section, Container } from '../../components/common/Section';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockPlans = [
  { id: 1, name: 'Monthly', duration: 1, price: 149, features: ['Full gym access 24/7', 'All group classes', 'Locker room & amenities', 'Mobile app access', 'Guest pass (1/month)'], active: true },
  { id: 2, name: 'Half Year', duration: 6, price: 799, features: ['Everything in Monthly', 'Quarterly fitness assessment', 'Personalized program (1)', 'Priority booking', 'Guest passes (3/month)', 'Recovery suite access'], active: true },
  { id: 3, name: 'Annual', duration: 12, price: 1499, features: ['Everything in Half Year', 'Monthly fitness assessments', 'Personalized programs (4/year)', 'Unlimited guest passes', 'Nutrition consultation', 'Pro shop discount 20%', 'Exclusive member events'], active: true },
];

export default function Plans() {
  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  const handleEdit = (plan) => {
    setEditingPlan(plan);
    setShowModal(true);
  };

  const handleDelete = (id) => {
    if (confirm('Are you sure you want to delete this plan?')) {
      // Delete logic here
    }
  };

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
            <h1 className="text-3xl font-bold text-text">Membership Plans</h1>
            <p className="text-muted-text mt-1">Manage membership plans and pricing</p>
          </div>
          <Button onClick={() => { setEditingPlan(null); setShowModal(true); }}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />Create Plan
          </Button>
        </motion.div>

        <Section>
          <Container>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {mockPlans.map((plan, index) => (
                <motion.article
                  key={plan.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 h-full flex flex-col"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-text">{plan.name}</h3>
                      <p className="text-sm text-muted-text">{plan.duration} Month{plan.duration > 1 ? 's' : ''}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          defaultChecked={plan.active}
                          className="sr-only peer"
                          onChange={() => {}}
                        />
                        <div className="w-11 h-6 bg-muted-text/30 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                  </div>

                  <div className="mb-4">
                    <div className="flex items-baseline gap-1">
                      <DollarSign className="w-6 h-6 text-primary" aria-hidden="true" />
                      <span className="text-3xl font-bold text-text">{plan.price}</span>
                    </div>
                    <p className="text-sm text-muted-text">per {plan.duration === 1 ? 'month' : plan.duration + ' months'}</p>
                  </div>

                  <ul className="space-y-2 mb-6 flex-1" role="list">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm text-muted-text">
                        <svg className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(plan)} className="flex-1">
                      <Edit className="w-4 h-4 mr-1" aria-hidden="true" />Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(plan.id)} className="text-error hover:text-error hover:bg-error/10">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-md bg-card border border-border/50 rounded-2xl p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 id="modal-title" className="text-xl font-bold text-text">
                  {editingPlan ? 'Edit Plan' : 'Create New Plan'}
                </h2>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-2 text-muted-text hover:text-text transition-colors rounded-lg hover:bg-secondary-bg"
                  aria-label="Close modal"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setShowModal(false); }}>
                <Input
                  label="Plan Name"
                  name="name"
                  placeholder="e.g., Monthly"
                  defaultValue={editingPlan?.name || ''}
                  required
                />
                <div className="grid gap-4">
                  <Input
                    label="Duration (months)"
                    name="duration"
                    type="number"
                    placeholder="1"
                    defaultValue={editingPlan?.duration || ''}
                    required
                  />
                  <Input
                    label="Price ($)"
                    name="price"
                    type="number"
                    placeholder="149"
                    defaultValue={editingPlan?.price || ''}
                    required
                  />
                </div>
                <div>
                  <label className="label-base">Features (one per line)</label>
                  <textarea
                    className="input-base min-h-[120px] resize-y font-mono text-sm"
                    defaultValue={editingPlan?.features?.join('\n') || ''}
                    placeholder="Full gym access 24/7
All group classes
Locker room & amenities"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => setShowModal(false)} className="flex-1">
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1">
                    {editingPlan ? 'Save Changes' : 'Create Plan'}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </div>
    </AdminLayout>
  );
}