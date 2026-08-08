import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

import { fetchBalance, formatEth, normalizeAddress } from "./rpc.ts";
import { BalanceWatcher, describeDelta, summarize } from "./watcher.ts";

const USAGE = "wwatch <address> [--rpc <url>] [--interval <ms>] [--once] [--json]";

export type CliOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  once: boolean;
  json: boolean;
};

export class UsageError extends Error {
  readonly exitCode: number;

  constructor(message: string, exitCode = 2) {
    super(message);
    this.name = "UsageError";
    this.exitCode = exitCode;
  }
}

export function parseCli(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      rpc: { type: "string", default: "http://localhost:8545" },
      interval: { type: "string", default: "4000" },
      once: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    throw new UsageError(USAGE, 0);
  }
  const address = positionals[0];
  if (!address) {
    throw new UsageError(`missing address\n${USAGE}`);
  }
  const intervalMs = Number(values.interval);
  if (!Number.isFinite(intervalMs) || intervalMs < 250) {
    throw new UsageError("--interval must be a number of milliseconds >= 250");
  }
  return {
    address: normalizeAddress(address),
    rpc: values.rpc,
    intervalMs,
    once: values.once,
    json: values.json,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function pollOnce(options: CliOptions, watcher: BalanceWatcher): Promise<string> {
  const wei = await fetchBalance(options.address, { url: options.rpc });
  const delta = watcher.observe(wei);
  if (options.json) {
    return JSON.stringify({
      address: options.address,
      balance: formatEth(wei),
      delta: delta ? formatEth(delta.change) : null,
    });
  }
  const stamp = new Date().toISOString();
  if (!delta) {
    return `${stamp} ${formatEth(wei)} ETH (no change)`;
  }
  return `${stamp} ${describeDelta(delta)}`;
}

export async function run(options: CliOptions, out: (line: string) => void = console.log): Promise<number> {
  const watcher = new BalanceWatcher(options.address);
  for (;;) {
    try {
      out(await pollOnce(options, watcher));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      out(`poll failed: ${message}`);
    }
    if (options.once) {
      break;
    }
    await sleep(options.intervalMs);
  }
  const tally = summarize(watcher.history);
  if (!options.json && watcher.history.length > 0) {
    out(`net ${formatEth(tally.net)} ETH over ${tally.increases + tally.decreases} change(s)`);
  }
  return 0;
}

function isEntryPoint(): boolean {
  const script = process.argv[1];
  return script !== undefined && import.meta.url === pathToFileURL(script).href;
}

if (isEntryPoint()) {
  try {
    const code = await run(parseCli(process.argv.slice(2)));
    process.exitCode = code;
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(error.message);
      process.exitCode = error.exitCode;
    } else {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  }
}
