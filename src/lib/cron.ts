import cron from "node-cron";
import { runCollection } from "@/lib/collector/run";

const globalCron = globalThis as typeof globalThis & {
  __kimhyeCronStarted?: boolean;
};

export function maybeStartCron(): void {
  if (process.env.VERCEL === "1") return;
  if (process.env.ENABLE_CRON !== "1") return;
  if (globalCron.__kimhyeCronStarted) return;
  globalCron.__kimhyeCronStarted = true;

  const schedule =
    process.env.CRON_COLLECT_SCHEDULE ?? "*/30 * * * *";

  cron.schedule(schedule, () => {
    runCollection().catch((err) => {
      console.error("[cron] collect failed", err);
    });
  });

  console.info("[cron] scheduled:", schedule);
}
