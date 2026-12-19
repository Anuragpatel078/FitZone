import mongoose from "mongoose";
import env from "../config/env.js";
import mediaService from "../services/media.service.js";

const parseArgs = (argv) => {
  const dryRun = argv.includes("--dry-run");
  let batchLimit = env.MEDIA_CLEANUP_BATCH_LIMIT;
  let minAgeMs = env.MEDIA_CLEANUP_MIN_AGE_MS;

  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--batch" && argv[index + 1]) {
      batchLimit = Number(argv[index + 1]);
      index += 1;
    }
    if (argv[index] === "--age-ms" && argv[index + 1]) {
      minAgeMs = Number(argv[index + 1]);
      index += 1;
    }
  }

  if (
    !Number.isSafeInteger(batchLimit)
    || batchLimit < 1
    || batchLimit > 500
  ) {
    throw new Error("Batch limit must be an integer between 1 and 500.");
  }
  if (
    !Number.isSafeInteger(minAgeMs)
    || minAgeMs < 60 * 60 * 1000
  ) {
    throw new Error("Minimum age must be at least 3600000 ms.");
  }

  return { dryRun, batchLimit, minAgeMs };
};

const run = async () => {
  try {
    const options = parseArgs(process.argv.slice(2));
    await mongoose.connect(env.MONGODB_URI, { autoIndex: false });
    const report = await mediaService.runAbandonedCleanup({
      dryRun: options.dryRun,
      minAgeMs: options.minAgeMs,
      batchLimit: options.batchLimit,
    });

    console.log(JSON.stringify({
      dryRun: report.dryRun,
      examined: report.examined,
      eligible: report.eligible,
      deleted: report.deleted,
      referenced: report.referenced,
      failed: report.failed,
      skipped: report.skipped,
    }));

    if (report.failed > 0) {
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(
      error instanceof Error
        ? "Abandoned media cleanup failed."
        : "Abandoned media cleanup failed."
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

if (process.argv[1]?.endsWith("cleanupAbandonedMedia.js")) {
  await run();
}
