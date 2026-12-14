import { ErrorCode } from "@/lib/bank-feed/enums";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ApiException } from "../errors";
import { buildSeed } from "./seed/build-seed";
import { type DemoState, SCHEMA_VERSION } from "./state";

export interface BankFeedStore {
  read(): Promise<DemoState>;
  /** Runs alone. `mutate` must be synchronous; if it throws, nothing is written. */
  update<T>(mutate: (draft: DemoState) => T): Promise<T>;
  /** Never reads the old file, so it also recovers from a damaged one. */
  reset(): Promise<DemoState>;
}

/**
 * Vercel's project folder is read-only, so the file goes in the temp folder there. Each server
 * instance has its own and loses it when it stops, so a hosted demo can go back to the seed.
 */
const stateFolder = () =>
  process.env.VERCEL ? tmpdir() : path.join(/* turbopackIgnore: true */ process.cwd(), ".data");

const statePath = () =>
  process.env.BANK_FEED_STATE_FILE ?? path.join(stateFolder(), "bank-feed.json");

// On globalThis because route handlers are bundled separately and reloaded in dev.
const shared = globalThis as typeof globalThis & { bankFeedWrites?: Promise<unknown> };

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = (shared.bankFeedWrites ?? Promise.resolve()).then(task);
  shared.bankFeedWrites = run.catch(() => undefined);
  return run;
}

/** Returns null when there is no usable state yet and it should be seeded. */
async function load(): Promise<DemoState | null> {
  let text: string;
  try {
    text = await readFile(/* turbopackIgnore: true */ statePath(), "utf8");
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw cause;
  }
  let state: DemoState | null;
  try {
    state = JSON.parse(text);
  } catch {
    state = null;
  }
  if (typeof state?.schemaVersion !== "number") {
    throw new ApiException(
      ErrorCode.StateUnreadable,
      "The saved demo data is damaged. Reset the demo to restore it.",
    );
  }
  return state.schemaVersion === SCHEMA_VERSION ? state : null;
}

/** Writes a temporary file, then renames it, so readers never see half a file. */
async function save(state: DemoState) {
  const target = statePath();
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${crypto.randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(state));
  await rename(temporary, target);
  return state;
}

export const store: BankFeedStore = {
  async read() {
    return (await load()) ?? enqueue(async () => (await load()) ?? save(buildSeed()));
  },
  update(mutate) {
    return enqueue(async () => {
      const draft = (await load()) ?? buildSeed();
      const result = mutate(draft);
      await save(draft);
      return result;
    });
  },
  reset() {
    return enqueue(() => save(buildSeed()));
  },
};
