export type RpcOptions = {
  url: string;
  timeoutMs: number;
  retries: number;
};

export type JsonRpcReply = {
  result?: string;
  error?: { code?: number; message?: string };
};

const DEFAULTS: RpcOptions = {
  url: "http://localhost:8545",
  timeoutMs: 4000,
  retries: 2,
};

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const HEX_RE = /^0x[0-9a-fA-F]+$/;

export function normalizeAddress(input: string): string {
  const trimmed = input.trim();
  if (!ADDRESS_RE.test(trimmed)) {
    throw new Error(`invalid address: ${input}`);
  }
  return trimmed.toLowerCase();
}

export function parseWei(hex: string): bigint {
  if (typeof hex !== "string" || !HEX_RE.test(hex)) {
    throw new Error(`unexpected balance payload: ${String(hex)}`);
  }
  return BigInt(hex);
}

export function formatEth(wei: bigint, decimals = 18, precision = 6): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base)
    .toString()
    .padStart(decimals, "0")
    .slice(0, precision)
    .replace(/0+$/, "");
  const body = fraction.length > 0 ? `${whole}.${fraction}` : `${whole}`;
  return negative ? `-${body}` : body;
}

export async function fetchBalance(address: string, overrides: Partial<RpcOptions> = {}): Promise<bigint> {
  const options: RpcOptions = { ...DEFAULTS, ...overrides };
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getBalance",
    params: [normalizeAddress(address), "latest"],
  });
  let lastError: unknown = new Error("rpc unavailable");
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const response = await fetch(options.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!response.ok) {
        throw new Error(`rpc http ${response.status}`);
      }
      const reply = (await response.json()) as JsonRpcReply;
      if (reply.error) {
        throw new Error(reply.error.message ?? "rpc error");
      }
      return parseWei(reply.result ?? "");
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
