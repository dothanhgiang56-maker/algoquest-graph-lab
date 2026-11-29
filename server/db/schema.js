import { sql } from "drizzle-orm";
import { pgTable, uuid, text, integer, boolean, timestamp, date, jsonb, uniqueIndex, index, check } from "drizzle-orm/pg-core";
const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const userRef = () => uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" });
export const users = pgTable("users", {
  id: id(), username: text("username").notNull().unique(), passwordHash: text("password_hash").notNull(),
  email: text("email").notNull().unique(), phoneNumber: text("phone_number").notNull(),
  dateOfBirth: date("date_of_birth").notNull(), publicProfile: boolean("public_profile").notNull().default(false),
  createdAt: created(), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  check("username_format", sql`${t.username} ~ '^[a-z0-9_]{3,24}$'`),
  check("email_lowercase", sql`${t.email} = lower(${t.email})`),
  check("phone_format", sql`${t.phoneNumber} ~ '^\\+[1-9][0-9]{7,14}$'`),
  check("dob_range", sql`${t.dateOfBirth} >= DATE '1900-01-01' AND ${t.dateOfBirth} <= CURRENT_DATE`),
]);
export const sessions = pgTable("sessions", {
  id: id(), userId: userRef(), tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), createdAt: created(),
}, t => [index("sessions_user_idx").on(t.userId), index("sessions_expiry_idx").on(t.expiresAt)]);
export const quests = pgTable("quests", {
  id: text("id").primaryKey(), title: text("title").notNull(), description: text("description").notNull(),
  algorithm: text("algorithm").notNull(), difficulty: text("difficulty").notNull(),
  statement: text("statement").notNull(), inputFormat: text("input_format").notNull(),
  outputFormat: text("output_format").notNull(), constraints: text("constraints").notNull(),
  sampleInput: text("sample_input").notNull(), sampleOutput: text("sample_output").notNull(),
  xpReward: integer("xp_reward").notNull(), byteReward: integer("byte_reward").notNull(), createdAt: created(),
}, t => [check("quest_rewards_positive", sql`${t.xpReward} >= 0 AND ${t.byteReward} >= 0`)]);
export const achievements = pgTable("achievements", {
  id: text("id").primaryKey(), name: text("name").notNull(), description: text("description").notNull(),
  icon: text("icon").notNull(), category: text("category").notNull(), unlockCondition: jsonb("unlock_condition").notNull(), createdAt: created(),
});
export const userAchievements = pgTable("user_achievements", {
  id: id(), userId: userRef(), achievementId: text("achievement_id").notNull().references(() => achievements.id),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("user_achievement_unique").on(t.userId, t.achievementId)]);
export const userProgress = pgTable("user_progress", {
  id: id(), userId: userRef().unique(), totalXP: integer("total_xp").notNull().default(0),
  currentLevel: integer("current_level").generatedAlwaysAs(sql`1 + total_xp / 100`),
  completedQuests: integer("completed_quests").notNull().default(0), byteBalance: integer("byte_balance").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("progress_nonnegative", sql`${t.totalXP} >= 0 AND ${t.completedQuests} >= 0 AND ${t.byteBalance} >= 0`)]);
export const submissions = pgTable("submissions", {
  id: id(), userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  browserKey: text("browser_key"), questId: text("quest_id").references(() => quests.id),
  sourceCode: text("source_code").notNull(), stdin: text("stdin").notNull().default(""),
  standard: text("standard").notNull().default("c++26"), status: text("status").notNull().default("Queued"),
  report: jsonb("report"), submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }), finishedAt: timestamp("finished_at", { withTimezone: true }),
  workerToken: uuid("worker_token"), idempotencyKey: uuid("idempotency_key").notNull(),
}, t => [
  uniqueIndex("submission_request_unique").on(t.userId, t.idempotencyKey),
  uniqueIndex("submission_browser_request_unique").on(t.browserKey, t.idempotencyKey),
  index("submission_user_time_idx").on(t.userId, t.submittedAt),
  index("submission_browser_time_idx").on(t.browserKey, t.submittedAt),
  index("submission_queue_idx").on(t.status, t.submittedAt),
  check("submission_status", sql`${t.status} IN ('Queued','Running','Accepted','Wrong Answer','Time Limit Exceeded','Runtime Error','Compilation Error','System Error','Cancelled','Completed')`),
  check("source_length", sql`length(${t.sourceCode}) BETWEEN 1 AND 16000 AND length(${t.stdin}) <= 8000`),
  check("submission_owner", sql`(${t.userId} IS NOT NULL) <> (${t.browserKey} IS NOT NULL)`),
]);
export const completions = pgTable("quest_completions", {
  id: id(), userId: userRef(), questId: text("quest_id").notNull().references(() => quests.id),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id),
  completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("user_quest_unique").on(t.userId, t.questId)]);
export const xpTransactions = pgTable("xp_transactions", {
  id: id(), userId: userRef(), amount: integer("amount").notNull(), reason: text("reason").notNull(),
  referenceId: text("reference_id").notNull().references(() => quests.id), createdAt: created(),
}, t => [uniqueIndex("xp_reference_unique").on(t.userId, t.reason, t.referenceId), check("positive_xp", sql`${t.amount} > 0`)]);
export const collectibles = pgTable("collectibles", {
  id: text("id").primaryKey(), title: text("title").notNull(), price: integer("price").notNull(),
}, t => [check("positive_price", sql`${t.price} > 0`)]);
export const userCollectibles = pgTable("user_collectibles", {
  id: id(), userId: userRef(), collectibleId: text("collectible_id").notNull().references(() => collectibles.id),
  redeemedAt: timestamp("redeemed_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("user_collectible_unique").on(t.userId, t.collectibleId)]);
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(), attempts: integer("attempts").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, t => [index("rate_limits_expiry_idx").on(t.expiresAt)]);
export const workerHealth = pgTable("worker_health", {
  id: text("id").primaryKey(), seenAt: timestamp("seen_at", { withTimezone: true }).notNull(),
});

