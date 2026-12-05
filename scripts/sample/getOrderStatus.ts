import "dotenv/config";
import { createInfoClient } from "@gammaswap/v2-exchange-sdk";

async function main() {
  const hash = process.argv[2];
  if (!hash) {
    throw new Error("Usage: pnpm sample:order-status <request-hash>");
  }

  const client = createInfoClient({
    apiUrl: process.env.API_URL || "http://localhost:3000",
  });
  const { data } = await client.getOrderStatus(hash);
  console.dir(data, { depth: null });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
