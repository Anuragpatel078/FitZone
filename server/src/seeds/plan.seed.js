const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const connectDB = require('../config/db');
const Plan = require('../models/Plan');

// Default initial plans; admin can update prices/features via MongoDB or /api/v1/admin/plans.
// Upsert uses $setOnInsert so re-running never overwrites admin-configured prices.
const INITIAL_PLANS = [
  {
    name: 'Monthly Membership',
    durationInMonths: 1,
    price: Number(process.env.SEED_PRICE_MONTHLY) || 1499,
    description: 'Flexible 1-month full gym access with foundational workout guidance.',
    features: [
      'Full gym access',
      'Basic workout guidance',
      'Membership tracking',
    ],
    isActive: true,
  },
  {
    name: 'Half-Yearly Membership',
    durationInMonths: 6,
    price: Number(process.env.SEED_PRICE_HALF_YEARLY) || 7499,
    description: '6-month commitment with fitness assessment and structured progress tracking.',
    features: [
      'All Monthly Membership benefits',
      'Fitness assessment',
      'Training progress tracking',
    ],
    isActive: true,
  },
  {
    name: 'Annual Membership',
    durationInMonths: 12,
    price: Number(process.env.SEED_PRICE_ANNUAL) || 12999,
    description: '12-month peak performance membership with priority trainer consultations.',
    features: [
      'All Half-Yearly Membership benefits',
      'Priority trainer consultation',
      'Additional membership benefits',
    ],
    isActive: true,
  },
];

async function seedPlans() {
  await connectDB();

  let inserted = 0;
  let existing = 0;

  for (const plan of INITIAL_PLANS) {
    const res = await Plan.updateOne(
      { name: plan.name },
      { $setOnInsert: plan },
      { upsert: true }
    );
    if (res.upsertedCount > 0) inserted += 1;
    else existing += 1;
  }

  console.log(`Plan seed complete: ${inserted} created, ${existing} already existed.`);
  await mongoose.connection.close(false);
}

if (require.main === module) {
  seedPlans()
    .then(() => process.exit(0))
    .catch(async (err) => {
      console.error('Plan seed failed:', err.message);
      await mongoose.connection.close(false).catch(() => {});
      process.exit(1);
    });
}

module.exports = { INITIAL_PLANS, seedPlans };
