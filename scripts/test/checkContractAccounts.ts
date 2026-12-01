import { config } from "dotenv";
import { Contract, JsonRpcProvider, getAddress, type ContractMethod } from "ethers";

config({ quiet: true });

const LEDGER_ADDRESS = "0x4a9816D7ED0E3ef4E3eD29aD3bd6011d85020bCE";
const EXCHANGE_ADDRESS = "0x21506cb57E2897F33f219d692Ab20c63057bA92A";
const RPC_URL = process.env.RPC_URL?.trim() || "https://sepolia.base.org";
const BATCH_SIZE = 10;
const BALANCE_OF_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function totalBalance() view returns (uint256)",
];
const TOTAL_MARGIN_ABI = ["function totalMarginByLedger(address account) view returns (uint256)"];

async function main(): Promise<void> {
  if (!Number.isInteger(BATCH_SIZE) || BATCH_SIZE < 1 || BATCH_SIZE > 10) {
    throw new Error("BATCH_SIZE must be an integer from 1 to 10");
  }

  const accounts = (process.env.ACCOUNT_LIST ?? "")
    .split(",")
    .map((account) => account.trim())
    .filter(Boolean)
    .map(getAddress);
  if (accounts.length === 0) {
    throw new Error("ACCOUNT_LIST must contain at least one address");
  }

  const provider = new JsonRpcProvider(RPC_URL, "base-sepolia", { batchMaxCount: 1 });
  try {
    const contract = new Contract(LEDGER_ADDRESS, BALANCE_OF_ABI, provider);
    const balanceOf = contract.getFunction<ContractMethod<string[], bigint>>("balanceOf");
    let totalAccountBalances = 0n;

    for (let offset = 0; offset < accounts.length; offset += BATCH_SIZE) {
      const batch = accounts.slice(offset, offset + BATCH_SIZE);
      const balances = await Promise.all(batch.map((account) => balanceOf.staticCall(account)));
      for (const balance of balances) {
        totalAccountBalances += balance;
      }
    }

    console.log(`Total account balances (base units): ${totalAccountBalances.toString()}`);

    const totalBalance = contract.getFunction<ContractMethod<string[], bigint>>("totalBalance");
    const mTotalBalance = await totalBalance.staticCall();
    console.log(`Total balances (base units): ${mTotalBalance.toString()}`);

    const _contract = new Contract(EXCHANGE_ADDRESS, TOTAL_MARGIN_ABI, provider);
    const totalMargin =
      _contract.getFunction<ContractMethod<string[], bigint>>("totalMarginByLedger");
    const mTotalMargin = await totalMargin.staticCall(LEDGER_ADDRESS);
    console.log(`Total margin (base units): ${mTotalMargin.toString()}`);
    console.log("Total combined (base units):", (totalAccountBalances + mTotalMargin).toString());
  } finally {
    provider.destroy();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to check contract balances:", error);
  process.exitCode = 1;
});
