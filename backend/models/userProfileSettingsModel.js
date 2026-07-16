const userIdentityModel = require("./userIdentityModel");
const db = require("../config/database");

const acknowledgeOnboarding = async (
  userId,
  { onboardingCompleted = true, termsAccepted = true } = {},
) => {
  const updates = [];

  if (onboardingCompleted) {
    updates.push("onboarding_completed_at = COALESCE(onboarding_completed_at, NOW())");
  }

  if (termsAccepted) {
    updates.push("terms_accepted_at = COALESCE(terms_accepted_at, NOW())");
  }

  if (updates.length > 0) {
    await db.query(`UPDATE users SET ${updates.join(", ")} WHERE user_id = ?`, [userId]);
  }

  return userIdentityModel.findUserById(userId);
};

module.exports = {
  acknowledgeOnboarding,
};
