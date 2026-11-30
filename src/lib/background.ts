import { waitUntil } from "@vercel/functions";

/**
 * Work that must finish but that the response doesn't wait for (officer notices). A bare `void promise` can be lost
 * when Vercel suspends the function after responding; waitUntil keeps it alive. Outside Vercel waitUntil does nothing
 * and the process stays up while the task runs: checks await backgroundSettled(). No retries, no queue.
 * `name` is a fixed code: never an address, a name or a family's id.
 */
const pending = new Set<Promise<void>>();

export function inBackground(name: string, task: () => Promise<unknown>): void {
  const run: Promise<void> = Promise.resolve()
    .then(task)
    .then(
      () => {},
      (e) => console.error("background task failed", { task: name, error: e instanceof Error ? e.name : "unknown" }),
    )
    .finally(() => pending.delete(run));
  pending.add(run);
  waitUntil(run);
}

/** For check scripts: resolves once everything started with inBackground has finished. */
export async function backgroundSettled(): Promise<void> {
  while (pending.size) await Promise.all(Array.from(pending));
}
