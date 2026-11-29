import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import * as s from "../db/schema.js";
import { finishSubmission } from "../progress.js";
import { evaluateSubmission } from "./engine.js";

export async function runInlineSubmission(db, submission) {
  const token = randomUUID();
  const [claimed] = await db.update(s.submissions).set({
    status: "Running", startedAt: new Date(), workerToken: token,
  }).where(and(
    eq(s.submissions.id, submission.id),
    eq(s.submissions.status, "Queued"),
  )).returning();

  // A retry can arrive while the first invocation is already compiling.
  if (!claimed) {
    return (await db.select().from(s.submissions).where(eq(s.submissions.id, submission.id)).limit(1))[0];
  }

  try {
    const { status, report } = await evaluateSubmission(claimed);
    await finishSubmission(db, claimed, status, report);
  } catch {
    await finishSubmission(db, claimed, "System Error", {
      message: "The judge was interrupted. Please resubmit; no XP was changed.",
    });
  }
  return (await db.select().from(s.submissions).where(eq(s.submissions.id, submission.id)).limit(1))[0];
}
