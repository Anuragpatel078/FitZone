import mongoose from "mongoose";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { setupInitial, SetupError } from "../services/initialSetup.service.js";

async function main() {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === "--apply";
  if (args.length && !apply) throw new SetupError("Usage: npm run setup:initial [-- --apply]");
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new SetupError("Run interactively in a private terminal.");
  }
  const uri = process.env.MONGODB_URI;
  if (!uri || !/^mongodb(?:\+srv)?:\/\/[^/]+\/[\w-]+(?:\?|$)/.test(uri)) {
    throw new SetupError("Provide MONGODB_URI with an explicit application database in the service environment.");
  }
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const database = mongoose.connection.db.databaseName;
  if (["admin", "local", "config"].includes(database)) throw new SetupError("Use an application database.");
  console.log(`Database ${database} • ${apply ? "APPLY" : "read-only preview"}`);
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  terminal.on("SIGINT", () => { process.exitCode = 1; terminal.close(); });
  const ask = async (label, secret = false) => {
    process.stdout.write(label + " > ");
    hidden = secret;
    try {
      return await terminal.question("");
    } finally {
      hidden = false;
      if (secret) process.stdout.write("\n");
    }
  };

  try {
    const input = {};
    for (const [field, label] of Object.entries({
      ownerName: "Owner name", email: "Owner email", gymName: "Gym name",
      line1: "Street address", city: "City", state: "State", postalCode: "Postal code", country: "Country",
    })) input[field] = await ask(label);
    await setupInitial(input);
    if (!apply) {
      console.log("Inputs and database checks passed. No writes. Run again with --apply to initialize.");
      return;
    }
    const confirmation = await ask("Confirm by typing the database name");
    if (confirmation !== database) throw new SetupError("Database name did not match.");
    const password = await ask("Owner password (hidden)", true);
    if (password !== await ask("Repeat password (hidden)", true)) throw new SetupError("Passwords differ.");
    await setupInitial(input, { apply, confirmation, password });
    console.log("Owner and gym created. Use the owner login.");
  } finally {
    terminal.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof SetupError ? error.message :
    "Setup failed. Check connectivity, permissions and existing records. Preview before retrying.");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
