const Membership = require('../models/Membership');

/**
 * Marks active memberships whose expiryDate has passed as 'expired'.
 * Designed for idempotent scheduled jobs or safe manual admin triggers.
 * Uses the compound { expiryDate: 1, status: 1 } index via single atomic updateMany.
 */
async function expireOverdueMemberships({ now = new Date() } = {}) {
  const cutoff = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(cutoff.getTime())) {
    throw new Error('Invalid reference date for expiry check');
  }

  const result = await Membership.updateMany(
    {
      status: 'active',
      expiryDate: { $lte: cutoff },
    },
    {
      $set: {
        status: 'expired',
        expiredAt: cutoff,
      },
    }
  );

  return {
    matchedCount: result.matchedCount ?? result.n ?? 0,
    modifiedCount: result.modifiedCount ?? result.nModified ?? 0,
    processedAt: cutoff.toISOString(),
  };
}

module.exports = {
  expireOverdueMemberships,
};
