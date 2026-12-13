import "dotenv/config";
import { runAcceptanceTests } from "./acceptanceRunner.ts";

async function main() {
  console.log("Running API Example Generator Acceptance Test Suite...\n");
  const results = await runAcceptanceTests();

  for (const r of results) {
    const status = r.passed ? "PASS" : "FAIL";
    console.log(`[${status}] ${r.name} (${r.durationMs}ms)`);
    console.log(`  Expected: ${r.expectedSummary}`);
    console.log(`  Actual:   ${r.actualSummary}`);
    if (r.error) {
      console.log(`  Error:    ${r.error}`);
    }
    console.log("");
  }

  const failed = results.filter((r) => !r.passed).length;
  console.log(
    `Summary: ${results.length - failed}/${results.length} tests passed.`
  );
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
