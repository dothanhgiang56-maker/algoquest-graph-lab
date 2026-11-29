import { eq, and, sql, desc, isNotNull } from "drizzle-orm";
import * as s from "./db/schema.js";
import { challenges, accountAchievements, evaluateAccountAchievements } from "./catalog.js";
import { HttpError } from "./validation.js";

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
    if (done && status === "Accepted" && done.questId) await awardCompletion(tx, done);
    return !!done;
  });
}
export async function redeem(db, userId, itemId) {
  return db.transaction(async tx => {
    const [progress] = await tx.select().from(s.userProgress).where(eq(s.userProgress.userId, userId)).for("update");
    const [item] = await tx.select().from(s.collectibles).where(eq(s.collectibles.id, itemId));
    if (!item) throw new HttpError(404, "Collectible not found.");
    const [owned] = await tx.select().from(s.userCollectibles).where(and(eq(s.userCollectibles.userId, userId), eq(s.userCollectibles.collectibleId, itemId)));
    if (owned) return;
    if (progress.byteBalance < item.price) throw new HttpError(409, "You need more BYTE for this collectible.");
    await tx.insert(s.userCollectibles).values({ userId, collectibleId: itemId });
    await tx.update(s.userProgress).set({ byteBalance: progress.byteBalance - item.price, updatedAt: new Date() }).where(eq(s.userProgress.userId, userId));
  });
}
export async function getProgress(db, userId, includeAttempts = true) {
  return db.transaction(async tx => {
    const [progress] = await tx.select().from(s.userProgress).where(eq(s.userProgress.userId, userId));
    const done = await tx.select().from(s.completions).where(eq(s.completions.userId, userId));
    const unlocked = await tx.select().from(s.userAchievements).where(eq(s.userAchievements.userId, userId));
    const owned = await tx.select().from(s.userCollectibles).where(eq(s.userCollectibles.userId, userId));
    const attempts = {};
    if (includeAttempts) {
      // DISTINCT ON fetches one latest report per quest, including queued attempts.
      const rows = await tx.selectDistinctOn([s.submissions.questId]).from(s.submissions)
        .where(and(eq(s.submissions.userId, userId), isNotNull(s.submissions.questId)))
        .orderBy(s.submissions.questId, desc(s.submissions.submittedAt), desc(s.submissions.id));
      for (const row of rows) attempts[row.questId] = { ...row.report, source: row.sourceCode, submissionId: row.id, status: row.status };
    }
    return { storage: "account", xp: progress.totalXP, bytes: progress.byteBalance, level: progress.currentLevel,
      completed: Object.fromEntries(done.map(c => [c.questId, c.completedAt.toISOString()])),
      achievements: Object.fromEntries(unlocked.map(a => [a.achievementId, a.unlockedAt.toISOString()])),
      owned: owned.map(i => i.collectibleId), attempts };
  }, { isolationLevel: "repeatable read", readOnly: true });
}
export async function getProfile(db, user, privateProfile) {
  const progress = await getProgress(db, user.id, false);
  const [stats] = await db.select({
    total: sql`count(*)::int`,
    accepted: sql`count(*) FILTER (WHERE status = 'Accepted')::int`,
    wrongAnswers: sql`count(*) FILTER (WHERE status = 'Wrong Answer')::int`,
    judged: sql`count(*) FILTER (WHERE status IN ('Accepted','Wrong Answer','Time Limit Exceeded','Runtime Error','Compilation Error'))::int`,
  }).from(s.submissions).where(and(eq(s.submissions.userId, user.id), isNotNull(s.submissions.questId)));
  const recent = privateProfile ? await db.select({
    id: s.submissions.id, questId: s.submissions.questId, status: s.submissions.status, submittedAt: s.submissions.submittedAt,
  }).from(s.submissions).where(and(eq(s.submissions.userId, user.id), isNotNull(s.submissions.questId)))
    .orderBy(desc(s.submissions.submittedAt), desc(s.submissions.id)).limit(20) : undefined;
  // Explicit whitelists: no source, email, phone, birth date or internal ID in public output.
  const result = { username: user.username, registeredAt: user.createdAt,
    stats: { ...stats, successRate: stats.judged ? Math.round(stats.accepted / stats.judged * 100) : 0, completed: Object.keys(progress.completed).length },
    progress: { xp: progress.xp, level: progress.level, completed: progress.completed, achievements: progress.achievements },
    achievementCatalog: accountAchievements, recent };
  if (privateProfile) result.account = { email: user.email, phoneNumber: user.phoneNumber, dateOfBirth: user.dateOfBirth, publicProfile: user.publicProfile };
  return result;
}
