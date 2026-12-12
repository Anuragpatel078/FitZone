import mongoose from "mongoose";
import {
  testMongoConfig,
  assertSafeTestMongoUri,
} from "../tests/integration/testDatabaseConfig.js";

assertSafeTestMongoUri(testMongoConfig.uri);

const connection = mongoose.createConnection(testMongoConfig.uri, {
  serverSelectionTimeoutMS: 5000,
  autoIndex: false,
});

try {
  await connection.asPromise();
  await connection.db.admin().command({ ping: 1 });

  if (
    connection.host !== testMongoConfig.host
    || Number(connection.port) !== testMongoConfig.port
    || connection.db.databaseName !== testMongoConfig.databaseName
  ) {
    throw new Error("Connected MongoDB target did not match the test guard.");
  }

  console.log(
    `Verified test MongoDB: ${testMongoConfig.host}:${testMongoConfig.port}/${testMongoConfig.databaseName}; ping succeeded.`
  );
} catch (error) {
  console.error(
    `Isolated MongoDB verification failed (${error.name || "Error"}). Check that the dedicated test container is healthy.`
  );
  process.exitCode = 1;
} finally {
  try {
    await connection.close();
  } catch (error) {
    console.error(
      `Could not close the isolated MongoDB connection (${error.name || "Error"}).`
    );
    process.exitCode = 1;
  }
}
