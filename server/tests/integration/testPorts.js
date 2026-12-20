import { createServer } from "node:net";

export const getAvailableTestPort = async (excludedPorts = []) => {
  while (true) {
    const probe = createServer();
    const port = await new Promise((resolve, reject) => {
      probe.once("error", reject);
      probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        probe.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve(address.port);
        });
      });
    });

    if (!excludedPorts.includes(port)) {
      return port;
    }
  }
};
