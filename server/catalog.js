import { challenges, items } from "../src/model.js";
import { achievements, evaluateAccountAchievements } from "../src/learning/achievements.js";
import { accountAchievements } from "../src/learning/achievements.js";
import * as s from "./db/schema.js";
export { challenges, items, evaluateAccountAchievements, accountAchievements };
export async function seedCatalog(db) {
  for (const q of challenges) {
    const values = { id: q.id, title: q.title, description: q.description, algorithm: q.algorithm,
      difficulty: q.difficulty, statement: q.task, inputFormat: q.inputFormat, outputFormat: q.outputFormat,
      constraints: q.constraints, sampleInput: q.sampleInput, sampleOutput: q.sampleOutput,
      xpReward: q.xp, byteReward: q.bytes };
    await db.insert(s.quests).values(values).onConflictDoUpdate({ target: s.quests.id, set: values });
  }
  for (const a of accountAchievements) {
    const values = { id: a.id, name: a.name, description: a.description, icon: a.icon, category: a.category,
      unlockCondition: { required: a.required, all: !!a.all, everyAlgorithm: !!a.everyAlgorithm } };
    await db.insert(s.achievements).values(values).onConflictDoUpdate({ target: s.achievements.id, set: values });
  }
  for (const item of items) await db.insert(s.collectibles).values(item).onConflictDoUpdate({ target: s.collectibles.id, set: item });
}

