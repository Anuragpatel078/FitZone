export const createGracefulShutdown = ({
  server,
  disconnectDatabase,
  disconnectRateLimitStore = () => Promise.resolve(),
  timeoutMs = 25_000,
}) => {
  let shutdownPromise;

  return () => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        server.closeAllConnections?.();
      }, timeoutMs);
      timeout.unref();

      server.close((error) => {
        clearTimeout(timeout);

        Promise.resolve()
          .then(async () => {
            let firstError = error;

            for (const disconnect of [
              disconnectDatabase,
              disconnectRateLimitStore,
            ]) {
              try {
                await disconnect();
              } catch (cleanupError) {
                firstError ??= cleanupError;
              }
            }

            if (firstError) {
              throw firstError;
            }
          })
          .then(resolve, reject);
      });
    });

    return shutdownPromise;
  };
};
