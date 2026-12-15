
import mongoose from "mongoose";
import env from "./env.js";

export const createDatabaseConnector = ({
  connect,
  logger = console,
}) => async () => {
  try {
    const connection = await connect();

    logger.log(
      `MongoDB Connected: ${connection.connection.host}`
    );
    return connection;
  } catch (error) {
    logger.error(
      "MongoDB Connection Failed:",
      error?.name || "Error"
    );
    throw error;
  }
};

const connectDB = createDatabaseConnector({
  connect: () => mongoose.connect(env.MONGODB_URI),
});

export default connectDB;
