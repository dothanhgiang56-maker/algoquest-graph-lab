import { traceSource } from "../trace/run.js";

export const cppAlgorithmExamples = {
  "binary-search": {
    title: "Binary Search in C++",
    stdin: "7 8\n1 3 5 8 12 16 20",
    source: `#include <iostream>
using namespace std;

int main() {
    int n, target;
    cin >> n >> target;
    int a[n];
    for (int i = 0; i < n; ++i) cin >> a[i];

    int lo = 0, hi = n - 1, answer = -1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) {
            answer = mid;
            break;
        }
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    cout << answer;
}`,
  },
  dfs: {
    title: "Depth-First Search in C++",
    stdin: "6 5\n0 1\n0 2\n1 3\n2 4\n4 5\n0",
    source: `#include <iostream>
#include <stack>
#include <vector>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;
    int edges[m][2];
    for (int i = 0; i < m; ++i) cin >> edges[i][0] >> edges[i][1];
    int start;
    cin >> start;

    bool seen[n];
    for (int i = 0; i < n; ++i) seen[i] = false;
    stack<int> frontier;
    vector<int> visitedNodes;
    frontier.push(start);

    while (!frontier.empty()) {
        int current = frontier.top();
        frontier.pop();
        if (seen[current]) continue;
        seen[current] = true;
        visitedNodes.push_back(current);
        cout << current << " ";

        for (int i = m - 1; i >= 0; --i) {
            int next = -1;
            if (edges[i][0] == current) next = edges[i][1];
            else if (edges[i][1] == current) next = edges[i][0];
            if (next != -1 && !seen[next]) frontier.push(next);
        }
    }
}`,
  },
  bfs: {
    title: "Breadth-First Search in C++",
    stdin: "6 5\n0 1\n0 2\n1 3\n2 4\n4 5\n0",
    source: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;
    int edges[m][2];
    for (int i = 0; i < m; ++i) cin >> edges[i][0] >> edges[i][1];
    int start;
    cin >> start;

    bool seen[n];
    for (int i = 0; i < n; ++i) seen[i] = false;
    queue<int> frontier;
    vector<int> visitedNodes;
    frontier.push(start);
    seen[start] = true;

    while (!frontier.empty()) {
        int current = frontier.front();
        frontier.pop();
        visitedNodes.push_back(current);
        cout << current << " ";

        for (int i = 0; i < m; ++i) {
            int next = -1;
            if (edges[i][0] == current) next = edges[i][1];
            else if (edges[i][1] == current) next = edges[i][0];
            if (next != -1 && !seen[next]) {
                seen[next] = true;
                frontier.push(next);
            }
        }
    }
}`,
  },
  dijkstra: {
    title: "Dijkstra in C++",
    stdin: "5 6\n0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 7\n3 4 3\n0",
    source: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;
    long long edges[m][3];
    for (int i = 0; i < m; ++i)
        cin >> edges[i][0] >> edges[i][1] >> edges[i][2];
    int start;
    cin >> start;

    long long dist[n];
    bool used[n];
    for (int i = 0; i < n; ++i) {
        dist[i] = 1000000000000LL;
        used[i] = false;
    }
    dist[start] = 0;
    vector<int> visitedNodes;

    for (int turn = 0; turn < n; ++turn) {
        int current = -1;
        for (int node = 0; node < n; ++node)
            if (!used[node] && (current == -1 || dist[node] < dist[current])) current = node;
        if (current == -1 || dist[current] == 1000000000000LL) break;
        used[current] = true;
        visitedNodes.push_back(current);

        for (int i = 0; i < m; ++i) {
            int u = edges[i][0], v = edges[i][1];
            long long weight = edges[i][2];
            if (u == current && dist[u] + weight < dist[v]) dist[v] = dist[u] + weight;
            if (v == current && dist[v] + weight < dist[u]) dist[u] = dist[v] + weight;
        }
    }

    for (int i = 0; i < n; ++i) cout << dist[i] << " ";
}`,
  },
};

const programCache = new Map();
export function cppAlgorithmProgram(id) {
  const example = cppAlgorithmExamples[id];
  if (!example) return null;
  if (!programCache.has(id))
    programCache.set(id, traceSource(example.source, example.stdin, "cpp"));
  return programCache.get(id);
}
