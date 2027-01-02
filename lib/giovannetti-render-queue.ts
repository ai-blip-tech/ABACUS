import { database, objectStorage } from "./server-runtime.ts";
import { giovannettiS3Enabled, readGiovannettiRender, saveGiovannettiRender } from "./giovannetti-s3.ts";

const leaseMs = 90000;
let initialized = false;
let working = false;
let started = false;

function ensureQueue() {
  if (initialized) return;
  database.transaction(db => db.exec(`
    CREATE TABLE IF NOT EXISTS giovannetti_render_queue (
      output_key TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('pending', 'stored', 'complete')),
      attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt INTEGER NOT NULL DEFAULT 0,
      lease_until INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS giovannetti_render_queue_pending
      ON giovannetti_render_queue (state, next_attempt, lease_until);
  `));
  initialized = true;
}

export function giovannettiQueueInsert(outputKey: string, contentType: string) {
  ensureQueue();
  return database.prepare("INSERT INTO giovannetti_render_queue (output_key, content_type, state) VALUES (?, ?, 'pending')")
    .bind(outputKey, contentType);
}

type Job = { output_key: string; content_type: string; state: "pending" | "stored"; attempts: number };

async function processJob() {
  if (working) return;
  working = true;
  try {
    const now = Date.now();
    const job = database.transaction(db => {
      const row = db.prepare(`SELECT output_key, content_type, state, attempts FROM giovannetti_render_queue
        WHERE state IN ('pending', 'stored') AND next_attempt <= ? AND lease_until <= ?
        ORDER BY next_attempt, rowid LIMIT 1`).get(now, now) as Job | undefined;
      if (row) db.prepare("UPDATE giovannetti_render_queue SET lease_until=? WHERE output_key=?")
        .run(now + leaseMs, row.output_key);
      return row;
    });
    if (!job) return;
    try {
      if (job.state === "pending") {
        const file = await objectStorage.get(job.output_key);
        if (!file) throw new Error("Локальный файл рендера недоступен.");
        await saveGiovannettiRender(job.output_key, file.body, job.content_type);
        await database.prepare("UPDATE giovannetti_render_queue SET state='stored' WHERE output_key=?")
          .bind(job.output_key).run();
      }
      await objectStorage.delete(job.output_key);
      await database.prepare("UPDATE giovannetti_render_queue SET state='complete', lease_until=0 WHERE output_key=?")
        .bind(job.output_key).run();
    } catch {
      const delay = Math.min(60 * 60_000, 2000 * 2 ** Math.min(job.attempts, 11));
      await database.prepare("UPDATE giovannetti_render_queue SET attempts=attempts+1, next_attempt=?, lease_until=0 WHERE output_key=?")
        .bind(Date.now() + delay, job.output_key).run();
      console.warn("[giovannetti-s3] render persistence retry scheduled", { attempt: job.attempts + 1 });
    }
  } finally {
    working = false;
  }
}

export function startGiovannettiRenderQueue() {
  if (started || !giovannettiS3Enabled()) return;
  ensureQueue();
  started = true;
  const tick = () => { void processJob().catch(() => console.warn("[giovannetti-s3] queue tick failed")); };
  setInterval(tick, 1500).unref();
  tick();
}

export async function isGiovannettiQueuedRender(outputKey: string) {
  const exists = await database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='giovannetti_render_queue'").first();
  if (!exists) return false;
  return Boolean(await database.prepare("SELECT 1 FROM giovannetti_render_queue WHERE output_key=?").bind(outputKey).first());
}

export async function readGenerationOutput(outputKey: string) {
  const local = await objectStorage.get(outputKey);
  if (local || !await isGiovannettiQueuedRender(outputKey)) return local;
  return { body: await readGiovannettiRender(outputKey) };
}
