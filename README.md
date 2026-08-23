# wwatch-cli

Polls a single address over JSON-RPC and prints balance deltas. No websockets, no indexer, no npm install.

## Quick start

```
git clone https://github.com/ebenton123/wwatch-cli
cd wwatch-cli
node --experimental-strip-types src/cli.ts 0x1111111111111111111111111111111111111111 --rpc http://localhost:8545 --interval 4000
```

The first line is the baseline. Everything after it is a change:

```
2024-05-01T10:00:00.000Z 1.5 ETH (no change)
2024-05-01T10:00:04.000Z +0.25 ETH -> 1.75
2024-05-01T10:00:12.000Z -1 ETH -> 0.75
```

## How it works

Every tick sends `eth_getBalance` with the `latest` tag and decodes the hex wei reply into a `bigint`.
The watcher keeps the previous value, so the first poll only sets the baseline and repeated values print `(no change)`.
Requests time out after 4s and retry twice before the tick is logged as a failure; the loop keeps going.

## Flags

| flag | default | meaning |
| --- | --- | --- |
| `<address>` | required | 0x-prefixed 20-byte address, lowercased on parse |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint |
| `--interval <ms>` | `4000` | delay between polls, minimum 250 |
| `--once` | off | single poll, useful in cron |
| `--json` | off | one JSON object per line |
| `--help` | off | print usage |

## Output

Plain mode prints an ISO timestamp and either the delta or the unchanged balance.
`--json` mode prints `{"address":"0x..","balance":"1.5","delta":"0.25"}` where `delta` is null when nothing moved.

Amounts are wei converted to ether with up to 6 decimals, trailing zeros trimmed.

## Layout

```
src/cli.ts      argument parsing and the poll loop
src/rpc.ts      JSON-RPC call, wei parsing, ether formatting
src/watcher.ts  baseline tracking and delta history
tests/          node:test suites
```

## Tests

```
npm test
```

Runs with the Node 22 type stripper; there is no build step and no dependency tree.

## Limits

- Stub RPC only: plain JSON-RPC over HTTP, no auth headers, no websockets.
- Reorgs are not detected; the watcher trusts whatever `latest` returns.
- History lives in memory and is lost on exit.
