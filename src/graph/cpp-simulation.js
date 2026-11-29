import { traceEvents } from "../cpp/simulation-trace.js";
import { LIMITS, neighbors, validateGraph } from "./model.js";

export const cppTemplates = {
  BFS: `#include <algoquest_simulator.hpp>
#include <deque>
namespace viz = aq::viz;

int main() {
    const auto graph = aq::read_graph();
    std::deque<std::string> queue{graph.start};
    std::unordered_map<std::string, std::string> previous;
    std::unordered_map<std::string, int> distance{{graph.start, 0}};
    viz::distance(graph.start, 0);
    viz::frontier({queue.begin(), queue.end()}, "Queue");

    while (!queue.empty()) {
        const auto u = queue.front();
        queue.pop_front();
        viz::frontier({queue.begin(), queue.end()}, "Queue");
        viz::current(u);
        viz::variable("u", u);
        viz::visit(u);
        for (const auto& link : graph.neighbors(u)) {
            viz::edge(link.edge);
            const auto& v = link.node;
            viz::variable("v", v);
            if (!distance.contains(v)) {
                previous[v] = u;
                distance[v] = distance[u] + 1;
                viz::distance(v, distance[v], u);
                queue.push_back(v);
                viz::frontier({queue.begin(), queue.end()}, "Queue");
            }
        }
    }
    viz::path(aq::route(graph, previous));
}
`,
  DFS: `#include <algoquest_simulator.hpp>
#include <unordered_set>
namespace viz = aq::viz;

int main() {
    const auto graph = aq::read_graph();
    std::vector<std::string> stack{graph.start};
    std::unordered_set<std::string> seen;
    std::unordered_map<std::string, std::string> previous;
    viz::frontier(stack, "Stack");

    while (!stack.empty()) {
        const auto u = stack.back();
        stack.pop_back();
        viz::frontier(stack, "Stack");
        viz::current(u);
        viz::variable("u", u);
        if (!seen.insert(u).second) continue;
        viz::visit(u);
        const auto& links = graph.neighbors(u);
        for (auto link = links.rbegin(); link != links.rend(); ++link) {
            viz::edge(link->edge);
            viz::variable("v", link->node);
            if (!seen.contains(link->node)) {
                previous[link->node] = u;
                stack.push_back(link->node);
                viz::frontier(stack, "Stack");
            }
        }
    }
    viz::path(aq::route(graph, previous));
}
`,
  Dijkstra: `#include <algoquest_simulator.hpp>
#include <limits>
#include <unordered_set>
namespace viz = aq::viz;

int main() {
    const auto graph = aq::read_graph();
    const double infinity = std::numeric_limits<double>::infinity();
    auto pending = graph.nodes;
    std::unordered_map<std::string, double> distance;
    std::unordered_map<std::string, std::string> previous;
    std::unordered_set<std::string> settled;
    for (const auto& node : pending) distance[node] = infinity;
    distance[graph.start] = 0;
    viz::distance(graph.start, 0);
    viz::frontier(pending, "Unsettled set");

    while (!pending.empty()) {
        auto best = std::min_element(pending.begin(), pending.end(),
            [&](const auto& a, const auto& b) { return distance[a] < distance[b]; });
        const auto u = *best;
        if (distance[u] == infinity) break;
        pending.erase(best);
        viz::frontier(pending, "Unsettled set");
        settled.insert(u);
        viz::current(u);
        viz::variable("u", u);
        viz::visit(u);
        for (const auto& link : graph.neighbors(u)) {
            viz::edge(link.edge);
            const auto& v = link.node;
            if (settled.contains(v)) continue;
            const double candidate = distance[u] + link.weight;
            viz::variable("candidate", candidate);
            if (candidate < distance[v]) {
                distance[v] = candidate;
                previous[v] = u;
                viz::distance(v, distance[v], u);
            }
        }
    }
    viz::path(aq::route(graph, previous));
}
`,
};

export const emptyGraphFrame = {
  current: null, activeEdge: null, visited: [], frontier: [], frontierKind: "Frontier",
  distances: {}, previous: {}, path: [], pathEdges: [], variables: {},
  pathStatus: "Not computed", line: 0,
  explanation: "Compile a template or your own C++ program to see its steps.",
};

export function graphInput(graph, start, end) {
  validateGraph(graph, start, end);
  return [
    `${graph.nodes.length} ${graph.edges.length} ${Number(graph.directed)}`,
    `${start} ${end}`,
    graph.nodes.map((node) => node.id).join(" "),
    ...graph.edges.map(({ id, from, to, weight }) => `${id} ${from} ${to} ${graph.weighted ? weight : 1}`),
  ].join("\n");
}

export function graphFrames(trace, source, graph, start, end) {
  const ids = new Set(graph.nodes.map((node) => node.id));
  const edges = new Map(graph.edges.map((edge) => [edge.id, edge]));
  let frame = emptyGraphFrame;
  return [frame, ...traceEvents(trace, "graph", source, LIMITS.frames - 1).map(([line, kind, a, b, c]) => {
    const invalid = () => { throw new Error(`Invalid graph visualization event on line ${line}.`); };
    const nodeIds = (value) => Array.isArray(value) && value.every((id) => ids.has(id));
    frame = { ...frame, line };
    switch (kind) {
      case "current":
        if (!ids.has(a)) invalid();
        frame.current = a;
        frame.activeEdge = null;
        frame.explanation = `Examine node ${a}.`;
        break;
      case "visit":
        if (!ids.has(a)) invalid();
        if (!frame.visited.includes(a)) frame.visited = [...frame.visited, a];
        frame.explanation = `Visit ${a}. Traversal ${frame.visited.join(" → ")}.`;
        break;
      case "edge":
        if (!edges.has(a)) invalid();
        frame.activeEdge = a;
        frame.explanation = `Inspect edge ${a}.`;
        break;
      case "frontier":
        if (!nodeIds(a) || a.length > 128 || typeof b !== "string" || !b) invalid();
        frame.frontier = a;
        frame.frontierKind = b;
        frame.explanation = `Update ${b}. ${a.length} ${a.length === 1 ? "entry" : "entries"}.`;
        break;
      case "distance":
        if (!ids.has(a) || !Number.isFinite(b) || b < 0 || !(c === "" || ids.has(c))) invalid();
        frame.distances = { ...frame.distances, [a]: b };
        frame.previous = { ...frame.previous, [a]: c || null };
        frame.explanation = `Set distance[${a}] = ${b}${c ? ` via ${c}` : ""}.`;
        break;
      case "path": {
        if (!nodeIds(a) || new Set(a).size !== a.length || (a.length && (a[0] !== start || a.at(-1) !== end))) invalid();
        const links = a.slice(1).map((id, i) => neighbors(graph, a[i]).find((link) => link.node === id));
        if (links.some((link) => !link)) invalid();
        frame.path = a;
        frame.pathEdges = links.map((link) => link.edge);
        frame.activeEdge = null;
        frame.pathStatus = a.length ? "Path found" : "No path";
        frame.explanation = a.length
          ? `Path ${a.join(" → ")}. Cost ${links.reduce((sum, link) => sum + link.weight, 0)}.`
          : `The program reported no path from ${start} to ${end}.`;
        break;
      }
      case "variable":
        if (typeof a !== "string" || !a || (typeof b !== "string" && !Number.isFinite(b))) invalid();
        frame.variables = { ...frame.variables, [a]: b };
        frame.explanation = `Set ${a} = ${b}.`;
        break;
      case "note":
        if (typeof a !== "string") invalid();
        frame.explanation = a;
        break;
      default:
        invalid();
    }
    return frame;
  })];
}
