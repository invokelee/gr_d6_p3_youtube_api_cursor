export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { maybeStartCron } = await import("@/lib/cron");
    maybeStartCron();
  }
}
