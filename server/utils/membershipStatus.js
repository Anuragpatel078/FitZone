export const overlappingMembership = ({ user, gym, membershipPlan }, startDate, endDate) => ({
  user,
  gym,
  membershipPlan,
  status: "active",
  startDate: { $lt: endDate },
  endDate: { $gt: startDate },
});

export const CAPTURE_REVIEW_MESSAGE =
  "Payment captured. Contact the gym for reconciliation. Do not pay again.";

export const getEffectiveMembershipStatus = (membership, now = new Date()) => {
  if (membership.status !== "active") {
    return membership.status;
  }

  if (membership.startDate > now) {
    return "upcoming";
  }

  if (membership.endDate <= now) {
    return "expired";
  }

  return "active";
};

export const activeMembershipAt = (asOf) => ({
  status: "active",
  startDate: { $lte: asOf },
  endDate: { $gt: asOf },
});

export const effectiveStatusExpression = (asOf = "$$NOW", prefix = "$") => ({
  $switch: {
    branches: [
      { case: { $ne: [`${prefix}status`, "active"] }, then: `${prefix}status` },
      { case: { $gt: [`${prefix}startDate`, asOf] }, then: "upcoming" },
      { case: { $lte: [`${prefix}endDate`, asOf] }, then: "expired" },
    ],
    default: "active",
  },
});
