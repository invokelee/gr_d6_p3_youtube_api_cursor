import "dotenv/config";
import { runCollection } from "../src/lib/collector/run";

async function main() {
  const result = await runCollection();
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "failed") {
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
