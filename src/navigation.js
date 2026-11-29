import { algorithmById } from "./algorithms.js";

const pageNames = [
  "Dashboard",
  "Simulator",
  "Quests",
  "Achievements",
  "Rewards",
  "Profile",
  "Login",
  "Register",
];
export function parseRoute(hash = "") {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  const [name, selected] = path.toLowerCase().split("/");
  const page = pageNames.find((p) => p.toLowerCase() === name) || "Dashboard";
  const id = selected || new URLSearchParams(query).get("algorithm");
  return {
    page,
    ...(page === "Profile" && selected ? { username: selected } : {}),
    algorithm: algorithmById[id]
      ? id
      : page === "Simulator"
        ? "prefix-sum"
        : "all",
  };
}
export function pageHref(page, algorithm) {
  const suffix =
    (page === "Simulator" || page === "Quests") &&
    algorithm &&
    algorithm !== "all"
      ? "/" + algorithm
      : "";
  return "#" + page.toLowerCase() + suffix;
}
