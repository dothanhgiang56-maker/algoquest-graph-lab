import { eq, and, sql, desc, isNotNull } from "drizzle-orm";
import * as s from "./db/schema.js";
import { challenges, evaluateAccountAchievements } from "./catalog.js";

export async function awardCompletion(tx, submission) {
  // All mutations of a user's progress serialize on this row, including redemption.
  await tx.select().from(s.userProgress).where(eq(s.userProgress.userId, submission.userId)).for("update");
  const inserted = await tx.insert(s.completions).values({
    userId: submission.userId, questId: submission.questId, submissionId: submission.id,
  }).onConflictDoNothing().returning();
  if (!inserted.length) return false;
  const [quest] = await tx.select().from(s.quests).where(eq(s.quests.id, submission.questId));
  await tx.insert(s.xpTransactions).values({ userId: submission.userId, amount: quest.xpReward, reason: "quest_accepted", referenceId: quest.id });
  await tx.update(s.userProgress).set({
    totalXP: sql`${s.userProgress.totalXP} + ${quest.xpReward}`,
    byteBalance: sql`${s.userProgress.byteBalance} + ${quest.byteReward}`,
    completedQuests: sql`${s.userProgress.completedQuests} + 1`, updatedAt: new Date(),
  }).where(eq(s.userProgress.userId, submission.userId));
  const done = await tx.select().from(s.completions).where(eq(s.completions.userId, submission.userId));
  const unlocked = evaluateAccountAchievements(Object.fromEntries(done.map(c => [c.questId, c.completedAt.toISOString()])), challenges);
  for (const [achievementId, date] of Object.entries(unlocked))
    await tx.insert(s.userAchievements).values({ userId: submission.userId, achievementId, unlockedAt: new Date(date) }).onConflictDoNothing();
  return true;
}
export async function finishSubmission(db, submission, status, report) {
  return db.transaction(async tx => {
    const [done] = await tx.update(s.submissions).set({ status, report, finishedAt: new Date(), workerToken: null })
      .where(and(eq(s.submissions.id, submission.id), eq(s.submissions.status, "Running"), eq(s.submissions.workerToken, submission.workerToken))).returning();
    if (done?.userId && status === "Accepted" && done.questId) await awardCompletion(tx, done);
    return !!done;
  });
}
export async function getSubmissionHistory(db, browserKey) {
  const questAttempts = and(eq(s.submissions.browserKey, browserKey), isNotNull(s.submissions.questId));
  return db.transaction(async tx => {
    const [stats] = await tx.select({
      total: sql`count(*)::int`,
      accepted: sql`count(*) FILTER (WHERE status = 'Accepted')::int`,
      wrongAnswers: sql`count(*) FILTER (WHERE status = 'Wrong Answer')::int`,
      judged: sql`count(*) FILTER (WHERE status IN ('Accepted','Wrong Answer','Time Limit Exceeded','Runtime Error','Compilation Error'))::int`,
    }).from(s.submissions).where(questAttempts);
    const recent = await tx.select({
      id: s.submissions.id, questId: s.submissions.questId, status: s.submissions.status, submittedAt: s.submissions.submittedAt,
    }).from(s.submissions).where(questAttempts).orderBy(desc(s.submissions.submittedAt), desc(s.submissions.id)).limit(20);
    return { stats, recent };
  }, { isolationLevel: "repeatable read", readOnly: true });
}

