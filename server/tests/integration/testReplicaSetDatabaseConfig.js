const TEST_DATABASE_HOST = "127.0.0.1";
const TEST_DATABASE_PORT = 27019;
const TEST_DATABASE_NAME = "fitzone_step1273b_test";
const TEST_REPLICA_SET = "fitzoneStep1273B";

export const TEST_REPLICA_SET_MONGODB_URI =
  `mongodb://${TEST_DATABASE_HOST}:${TEST_DATABASE_PORT}/${TEST_DATABASE_NAME}`
  + `?directConnection=true&replicaSet=${TEST_REPLICA_SET}`;

export const assertSafeTestReplicaSetUri = (uri) => {
  let parsedUri;

  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error("Refusing an invalid replica-set integration-test target.");
  }

  const queryEntries = [...parsedUri.searchParams.entries()].sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const expectedQueryEntries = [
    ["directConnection", "true"],
    ["replicaSet", TEST_REPLICA_SET],
  ];
  const databaseName = decodeURIComponent(
    parsedUri.pathname.replace(/^\/+/, "")
  );

  if (
    parsedUri.protocol !== "mongodb:"
    || parsedUri.hostname !== TEST_DATABASE_HOST
    || parsedUri.port !== String(TEST_DATABASE_PORT)
    || databaseName !== TEST_DATABASE_NAME
    || parsedUri.username
    || parsedUri.password
    || parsedUri.hash
    || JSON.stringify(queryEntries) !== JSON.stringify(expectedQueryEntries)
  ) {
    throw new Error(
      "Refusing replica-set tests unless they use the dedicated loopback test database."
    );
  }

  return Object.freeze({
    host: TEST_DATABASE_HOST,
    port: TEST_DATABASE_PORT,
    databaseName: TEST_DATABASE_NAME,
    replicaSet: TEST_REPLICA_SET,
  });
};

export const TEST_REPLICA_SET_TARGET =
  assertSafeTestReplicaSetUri(TEST_REPLICA_SET_MONGODB_URI);

export const testReplicaSetConfig = Object.freeze({
  uri: TEST_REPLICA_SET_MONGODB_URI,
  ...TEST_REPLICA_SET_TARGET,
});
