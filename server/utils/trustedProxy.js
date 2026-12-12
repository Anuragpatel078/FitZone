export const getTrustedProxySetting = (nodeEnv) =>
  nodeEnv === "production" ? 2 : false;
