const cron = require('node-cron');
const { expireOverdueMemberships } = require('./membershipExpiry.service');

let scheduledTask = null;

async function runExpiryJob() {
  try {
    const result = await expireOverdueMemberships();
    console.info(
      `[SCHEDULER] Membership expiry completed: matched=${result.matchedCount}, modified=${result.modifiedCount}`
    );
    return result;
  } catch (error) {
    console.error('[SCHEDULER] Membership expiry failed:', error.message);
    throw error;
  }
}

function startMembershipExpiryScheduler() {
  if (scheduledTask) {
    return scheduledTask;
  }

  const schedule = process.env.MEMBERSHIP_EXPIRY_CRON || '0 * * * *';
  if (!cron.validate(schedule)) {
    throw new Error(`Invalid MEMBERSHIP_EXPIRY_CRON expression: ${schedule}`);
  }

  scheduledTask = cron.schedule(schedule, () => {
    void runExpiryJob();
  });

  console.info(`[SCHEDULER] Membership expiry scheduled with "${schedule}"`);
  return scheduledTask;
}

function stopMembershipExpiryScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startMembershipExpiryScheduler,
  stopMembershipExpiryScheduler,
  runExpiryJob,
};
