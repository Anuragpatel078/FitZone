export const getTrustedProxySetting = (nodeEnv, productionProxyHops = 1) =>
  nodeEnv === "production" ? productionProxyHops : false;
