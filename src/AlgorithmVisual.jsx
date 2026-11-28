import React from "react";
import { Search, GitBranch, Network, Route, Layers3 } from "lucide-react";

const icons = {
  search: Search,
  branch: GitBranch,
  network: Network,
  route: Route,
  layers: Layers3,
};
export function AlgorithmIcon({ algorithm, size = 20 }) {
  const Icon = icons[algorithm.icon];
  return <Icon size={size} strokeWidth={1.7} />;
}
export function AlgorithmVisual({ id }) {
  if (id === "binary-search" || id === "prefix-sum") {
    const prefix = id === "prefix-sum";
    return (
      <svg
        viewBox="0 0 300 105"
        aria-hidden="true"
        className="algorithm-visual"
      >
        {[2, 4, 6, 8, 10, 12, 14].map((v, i) => (
          <g key={v}>
            <rect
              x={13 + i * 40}
              y="27"
              width="33"
              height="35"
              rx="6"
              className={
                i === 3
                  ? "visual-selected"
                  : !prefix && (i < 2 || i > 4)
                    ? "visual-dim"
                    : ""
              }
            />
            <text x={29.5 + i * 40} y="49">
              {prefix ? [2, 6, 12, 20, 30, 42, 56][i] : v}
            </text>
            <text x={29.5 + i * 40} y="81" className="visual-index">
              {prefix
                ? "pre[" + i + "]"
                : i === 3
                  ? "mid"
                  : i === 2
                    ? "lo"
                    : i === 4
                      ? "hi"
                      : ""}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  const points = [
    [35, 52],
    [107, 23],
    [107, 82],
    [189, 23],
    [189, 82],
    [264, 52],
  ];
  const edges = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 5],
    [1, 4],
  ];
  const path =
    id === "dfs" ? [0, 1, 3, 5] : id === "bfs" ? [0, 1, 2] : [0, 2, 4, 5];
  return (
    <svg viewBox="0 0 300 105" aria-hidden="true" className="algorithm-visual">
      {edges.map(([a, b], i) => (
        <g key={i}>
          <line
            x1={points[a][0]}
            y1={points[a][1]}
            x2={points[b][0]}
            y2={points[b][1]}
            className={
              path.includes(a) && path.includes(b) ? "visual-path" : ""
            }
          />
          {id === "dijkstra" && (
            <text
              x={(points[a][0] + points[b][0]) / 2}
              y={(points[a][1] + points[b][1]) / 2 - 5}
              className="visual-weight"
            >
              {[4, 2, 5, 3, 6, 1, 8][i]}
            </text>
          )}
        </g>
      ))}
      {points.map(([x, y], i) => (
        <g key={i}>
          <circle
            cx={x}
            cy={y}
            r="14"
            className={path.includes(i) ? "visual-selected" : ""}
          />
          <text x={x} y={y + 4}>
            {String.fromCharCode(65 + i)}
          </text>
        </g>
      ))}
    </svg>
  );
}
