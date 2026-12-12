const TEST_DATABASE_HOST = "127.0.0.1";
const TEST_DATABASE_PORT = 27018;
const TEST_DATABASE_NAME = "fitzone_step1248_test";

export const TEST_MONGODB_URI =
  `mongodb://${TEST_DATABASE_HOST}:${TEST_DATABASE_PORT}/${TEST_DATABASE_NAME}`;

export const assertSafeTestMongoUri = (uri) => {
  let parsedUri;

  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error("Refusing an invalid MongoDB integration-test target.");
  }

  const databaseName = decodeURIComponent(
    parsedUri.pathname.replace(/^\/+/, "")
  );
  const explicitlyTestSpecific =
    /(?:^|[_-])(?:test|testing|integration)(?:[_-]|$)/i.test(databaseName);

  if (
    parsedUri.protocol !== "mongodb:"
    || parsedUri.hostname !== TEST_DATABASE_HOST
    || parsedUri.port !== String(TEST_DATABASE_PORT)
    || databaseName !== TEST_DATABASE_NAME
    || !explicitlyTestSpecific
    || parsedUri.username
    || parsedUri.password
    || parsedUri.search
    || parsedUri.hash
  ) {
    throw new Error(
      "Refusing MongoDB integration tests unless the target is the dedicated loopback test database."
    );
  }

  return Object.freeze({
    host: TEST_DATABASE_HOST,
    port: TEST_DATABASE_PORT,
    databaseName: TEST_DATABASE_NAME,
  });
};

export const TEST_DATABASE_TARGET = assertSafeTestMongoUri(TEST_MONGODB_URI);

export const testMongoConfig = Object.freeze({
  uri: TEST_MONGODB_URI,
  ...TEST_DATABASE_TARGET,
});
