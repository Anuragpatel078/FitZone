export const getEmailDeliveryStatus = () => "unavailable";

export const sendVerificationEmail = async ({
  email,
  verificationToken,
}) => {
  if (getEmailDeliveryStatus() === "unavailable") {
    return {
      status: "unavailable",
      delivered: false,
    };
  }

  return {
    status: "unavailable",
    delivered: false,
  };
};
