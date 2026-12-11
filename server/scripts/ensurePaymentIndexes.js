import mongoose from "mongoose";
import env from "../config/env.js";
import {
  ensurePaymentIndexes,
  PaymentIndexProvisioningError,
} from "../services/paymentIndexProvisioning.service.js";

const run = async () => {
  try {
    await mongoose.connect(env.MONGODB_URI, { autoIndex: false });
    await ensurePaymentIndexes(mongoose.connection.db);
    console.log("Payment indexes are provisioned and transaction topology verified.");
  } catch (error) {
    if (error instanceof PaymentIndexProvisioningError) {
      console.error(error.message);
    } else {
      console.error(
        "Payment index provisioning failed. Check database connectivity, privileges, and duplicate records."
      );
    }

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

if (process.argv[1]?.endsWith("ensurePaymentIndexes.js")) {
  await run();
}
