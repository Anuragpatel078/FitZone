const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";

globalThis.fetch = async (input, options) => {
  if (String(input) !== RESEND_EMAILS_ENDPOINT) {
    throw new Error("Unmocked outbound request blocked in integration tests.");
  }

  const message = JSON.parse(options.body);
  if (
    !Array.isArray(message.to)
    || message.to.length !== 1
    || typeof message.to[0] !== "string"
  ) {
    throw new Error("Unexpected mocked email request.");
  }

  if (message.to[0].startsWith("delivery-fail-")) {
    return { ok: false, status: 503 };
  }

  return {
    ok: true,
    status: 200,
    json: async () => ({ id: "mocked-resend-message-id" }),
  };
};
