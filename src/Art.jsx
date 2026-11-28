import React from "react";
import { DATA } from "./model";

export function ArrayArt() {
  const colors = [
    ["#b39bff", "#755ae0", "#7561cf", "#50409e", "#413378"],
    ["#ad99ff", "#8069ed", "#8064e3", "#5944ab", "#493781"],
    ["#b4a3ff", "#8c7af8", "#8875e4", "#6752b8", "#54458f"],
    ["#a2d2ff", "#71a1e6", "#658dd1", "#4c67ac", "#344e99"],
    ["#a2f8ed", "#67dedb", "#41b8c1", "#34949e", "#257c88"],
  ];
  return (
    <svg
      className="array-art"
      viewBox="0 0 470 245"
      role="img"
      aria-label="Isometric array of five blocks labeled 2, 4, 1, 5 and 3"
    >
      <defs>
        <pattern
          id="iso-grid"
          width="60"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="m0 0 60 28m0-28L0 28"
            fill="none"
            stroke="#a2a0ef"
            strokeWidth=".65"
            opacity=".4"
          />
        </pattern>
        <radialGradient id="floor-mask">
          <stop offset="10%" stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </radialGradient>
        <mask id="floor">
          <ellipse
            cx="234"
            cy="149"
            rx="267"
            ry="104"
            fill="url(#floor-mask)"
          />
        </mask>
        <radialGradient id="bloom">
          <stop stopColor="#6e55d9" stopOpacity=".36" />
          <stop offset="1" stopColor="#6e55d9" stopOpacity="0" />
        </radialGradient>
        {colors.map(([light, top, front, mid, dark], i) => (
          <React.Fragment key={i}>
            <linearGradient
              id={"top" + i}
              x2="1"
              y2="1"
              gradientUnits="objectBoundingBox"
            >
              <stop stopColor={light} />
              <stop offset="1" stopColor={top} />
            </linearGradient>
            <linearGradient id={"front" + i} x2="0" y2="1">
              <stop stopColor={front} />
              <stop offset="1" stopColor={mid} />
            </linearGradient>
            <linearGradient id={"side" + i} x2="0" y2="1">
              <stop stopColor={mid} />
              <stop offset="1" stopColor={dark} />
            </linearGradient>
          </React.Fragment>
        ))}
      </defs>
      <ellipse cx="237" cy="147" rx="226" ry="80" fill="url(#bloom)" />
      <rect width="470" height="245" fill="url(#iso-grid)" mask="url(#floor)" />
      <g fill="none" strokeWidth="1.3" strokeLinejoin="round">
        <path
          d="m59 162-21 10 88 41 44-21 27 13 76-36"
          stroke="#a28be2"
          opacity=".55"
        />
        <path
          d="m277 166 39 18 74-34-27-13 45-21"
          stroke="#79e8e0"
          opacity=".5"
        />
        <path d="m53 125 45-21 28 13 36-17" stroke="#ad92de" opacity=".5" />
      </g>
      <g fill="#908ebb">
        <ellipse cx="59" cy="162" rx="2.8" ry="1.6" />
        <ellipse cx="273" cy="169" rx="3" ry="1.7" />
        <ellipse cx="408" cy="116" rx="3.2" ry="1.8" fill="#8adfc8" />
      </g>
      {[4, 3, 2, 1, 0].map((i) => {
        const x = 109 + i * 51,
          y = 140 - i * 19;
        return (
          <g key={i} transform={`translate(${x} ${y})`} strokeLinejoin="round">
            <path d="m-48 38 48-23 49 23-49 23z" fill="#101024" opacity=".65" />
            <path
              d="m-47 0 47 22 0 37-47-22z"
              fill={"url(#front" + i + ")"}
              stroke={colors[i][2]}
            />
            <path
              d="m0 22 47-22v37L0 59Z"
              fill={"url(#side" + i + ")"}
              stroke={colors[i][4]}
            />
            <path
              d="M-47 0 0-22 47 0 0 22Z"
              fill={"url(#top" + i + ")"}
              stroke={colors[i][0]}
              strokeWidth="1.3"
            />
            <path
              d="m-39 0 39-18 39 18L0 18z"
              fill="none"
              stroke="white"
              opacity=".3"
            />
            <text
              x="0"
              y="2"
              transform="matrix(1 .46 -.85 .45 0 0)"
              fill="#fff"
              opacity=".95"
              textAnchor="middle"
              fontFamily="Consolas,monospace"
              fontSize="24"
              fontWeight="bold"
            >
              {DATA[i]}
            </text>
            <path
              d="m-43 29 38 18m10 0 38-18"
              stroke="#e8e6ff"
              strokeOpacity=".2"
              fill="none"
            />
            <g transform="matrix(1 .46 0 1 -29 17)" fill={colors[i][0]}>
              <rect width="5" height="3" />
              <rect x="8" width="11" height="3" opacity=".55" />
            </g>
            <text
              transform="matrix(.95 -.44 0 1 25 51)"
              textAnchor="middle"
              fill="#c7c4e6"
              fontFamily="Consolas,monospace"
              fontSize="11"
            >
              [{i}]
            </text>
          </g>
        );
      })}
      <g stroke="#a69ae6" fill="none" opacity=".85">
        <path d="M111 95V78l22-11" strokeDasharray="3 3" />
        <circle cx="111" cy="97" r="2.1" />
      </g>
      <text
        x="133"
        y="64"
        fontFamily="Consolas,monospace"
        fontSize="13"
        fill="#c4b6ff"
      >
        A[i]
      </text>
      <g fill="#d4bbff">
        <path d="m61 77 1.3 5.1 5.2 1.4-5.2 1.2L61 90l-1.3-5.3-5.1-1.2 5.1-1.4z" />
        <path d="m357 30 .9 3.9 3.9 1-3.9 1-.9 3.8-1-3.8-3.9-1 3.9-1z" />
        <circle cx="213" cy="46" r="1.6" />
        <circle cx="374" cy="174" r="1.7" fill="#85cec8" />
      </g>
      <g transform="translate(388 72)">
        <path d="m-9 0 9-4 9 4-9 4z" fill="#8d82c9" />
        <path d="m-9 0 9 4v9l-9-4z" fill="#524c90" />
        <path d="m0 4 9-4v9l-9 4z" fill="#403769" />
      </g>
    </svg>
  );
}

export function PixelAvatar({ small = false }) {
  const pixels = [
    ".....pppp.....",
    "...ppvvvvpp...",
    "..pvvvvvvvvp..",
    ".pvvllvvllvvp.",
    ".pvvvvvvvvvvp.",
    "ppvvddddddvvpp",
    "pvvdkcckccdvvp",
    "pvvdkcckccdvvp",
    ".pvvddddddvvp.",
    "..pvvvvvvvvp..",
    "...ppvvvvpp...",
    "..pvvppppvvp..",
    "..pvvvppvvvp..",
    "...ppp..ppp...",
  ];
  const palette = {
    p: "#514179",
    v: "#a486e4",
    l: "#ceb7ff",
    d: "#2b2848",
    k: "#253243",
    c: "#8af0d9",
  };
  return (
    <svg
      className={small ? "avatar-mini" : "pixel-avatar"}
      viewBox="-2 -2 18 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {pixels.map((row, y) =>
        [...row].map(
          (ch, x) =>
            ch !== "." && (
              <rect
                key={x + "-" + y}
                x={x}
                y={y}
                width="1"
                height="1"
                fill={palette[ch]}
              />
            ),
        ),
      )}
    </svg>
  );
}
