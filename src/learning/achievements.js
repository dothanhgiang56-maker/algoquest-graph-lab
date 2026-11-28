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
