export const achievements = [
  {
    id: "prefix-explorer",
    name: "Prefix Explorer",
    description: "Complete all three Prefix Sum quests.",
    category: "prefix-sum",
    icon: "layers",
    required: 3,
    all: true,
  },
  {
    id: "binary-beginner",
    name: "Search Party",
    description: "Complete your first Binary Search quest.",
    category: "binary-search",
    icon: "search",
    required: 1,
  },
  ...[
    ["dfs", "DFS Beginner", "Deep Explorer", "DFS Master", "branch"],
    ["bfs", "BFS Beginner", "Level Explorer", "BFS Master", "network"],
    [
      "dijkstra",
      "Shortest Path Beginner",
      "Path Finder",
      "Dijkstra Master",
      "route",
    ],
  ].flatMap(([category, beginner, explorer, master, icon]) => [
    {
      id: category + "-beginner",
      name: beginner,
      description: `Complete your first ${category === "dijkstra" ? "Dijkstra" : category.toUpperCase()} quest.`,
      category,
      icon,
      required: 1,
    },
    {
      id: category + "-explorer",
      name: explorer,
      description: `Complete 5 ${category === "dijkstra" ? "Dijkstra" : category.toUpperCase()} quests.`,
      category,
      icon,
      required: 5,
    },
    {
      id: category + "-master",
      name: master,
      description: `Complete every ${category === "dijkstra" ? "Dijkstra" : category.toUpperCase()} quest.`,
      category,
      icon,
      required: 5,
      all: true,
    },
  ]),
];

export function evaluateAchievements(completed, quests) {
  return Object.fromEntries(
    achievements.flatMap((a) => {
      const category = quests.filter((q) => q.algorithm === a.category);
      const dates = category
        .map((q) => completed[q.id])
        .filter(Boolean)
        .sort();
      const required = a.all ? category.length : a.required;
      return required > 0 && dates.length >= required
        ? [[a.id, dates[required - 1]]]
        : [];
    }),
  );
}

// Account milestones extend the original local collection without changing legacy saves.
export const accountAchievements = [
  ...achievements.map(a => a.id === "dijkstra-beginner" ? { ...a, name: "Dijkstra Beginner" } : a),
  ...[[1, "First AC"], [10, "10 Problems Solved"], [50, "50 Problems Solved"], [100, "100 Problems Solved"]].map(([required, name]) => ({
    id: "solved-" + required, name, description: `Solve ${required} different quest${required === 1 ? "" : "s"}.`, category: "all", icon: "award", required,
  })),
  { id: "algorithm-master", name: "Algorithm Master", description: "Solve at least one quest in every algorithm collection.", category: "all", icon: "award", required: 5, everyAlgorithm: true },
];
export function evaluateAccountAchievements(completed, quests) {
  const result = evaluateAchievements(completed, quests);
  const dates = quests.map(q => completed[q.id]).filter(Boolean).sort();
  for (const a of accountAchievements.filter(a => a.category === "all")) {
    const milestones = a.everyAlgorithm
      ? [...new Set(quests.map(q => q.algorithm))].map(category => quests.filter(q => q.algorithm === category).map(q => completed[q.id]).filter(Boolean).sort()[0])
      : dates;
    if (a.everyAlgorithm ? milestones.length > 0 && milestones.every(Boolean) : dates.length >= a.required)
      result[a.id] = a.everyAlgorithm ? milestones.sort().at(-1) : dates[a.required - 1];
  }
  return result;
}
