import { formatEth } from "./rpc.ts";

export type Delta = {
  at: number;
  previous: bigint;
  current: bigint;
  change: bigint;
};

export type Tally = {
  increases: number;
  decreases: number;
  net: bigint;
};

export class BalanceWatcher {
  readonly address: string;
  #last: bigint | null = null;
  #history: Delta[] = [];

  constructor(address: string) {
    this.address = address;
  }

  get balance(): bigint | null {
    return this.#last;
  }

  get history(): Delta[] {
    return [...this.#history];
  }

  observe(wei: bigint, at: number = Date.now()): Delta | null {
    const previous = this.#last;
    this.#last = wei;
    if (previous === null || previous === wei) {
      return null;
    }
    const delta: Delta = { at, previous, current: wei, change: wei - previous };
    this.#history.push(delta);
    return delta;
  }

  reset(): void {
    this.#last = null;
    this.#history = [];
  }
}

export function describeDelta(delta: Delta): string {
  const sign = delta.change > 0n ? "+" : "-";
  const magnitude = delta.change > 0n ? delta.change : -delta.change;
  return `${sign}${formatEth(magnitude)} ETH -> ${formatEth(delta.current)}`;
}

export function summarize(history: Delta[]): Tally {
  let increases = 0;
  let decreases = 0;
  let net = 0n;
  for (const delta of history) {
    net += delta.change;
    if (delta.change > 0n) {
      increases += 1;
    } else {
      decreases += 1;
    }
  }
  return { increases, decreases, net };
}
