import cron from "node-cron";
import { loadEnvConfig } from "@next/env";
import { runReminderCycle } from "./processor";

async function executeRun() {
  const startedAt = new Date().toISOString();
  console.info(`[Worker] Memulai siklus pengingat tagihan (${startedAt})...`);
  try {
    const summary = await runReminderCycle();
    console.info("[Worker] Siklus selesai:", JSON.stringify(summary));
  } catch (err) {
    console.error("[Worker] Terjadi kesalahan:", err);
  }
}

async function main() {
  loadEnvConfig(process.cwd());

  const runOnce = process.argv.includes("--once");

  if (runOnce) {
    await executeRun();
    process.exit(0);
  }

  const schedule = process.env.WORKER_CRON_SCHEDULE || "0 * * * *";
  console.info(
    `[Worker] TagihWA Scheduler aktif dengan jadwal cron: "${schedule}" (Asia/Jakarta)`
  );

  // Jalankan pengecekan awal saat boot worker
  await executeRun();

  cron.schedule(
    schedule,
    () => {
      void executeRun();
    },
    {
      timezone: "Asia/Jakarta",
    }
  );
}

void main();
