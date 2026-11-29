#pragma once

#include <wasi/api.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <optional>
#include <source_location>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

namespace aq {
namespace detail {
[[noreturn]] inline void fail(const char* message) {
    std::fputs(message, stderr);
    std::exit(1);
}
}

struct Link {
    std::string node, edge;
    double weight;
};

struct Graph {
    std::vector<std::string> nodes;
    std::string start, end;
    std::unordered_map<std::string, std::vector<Link>> links;

    const std::vector<Link>& neighbors(const std::string& node) const {
        return links.at(node);
    }
};

inline Graph read_graph(std::istream& in = std::cin) {
    Graph graph;
    int nodes, edges;
    bool directed;
    if (!(in >> nodes >> edges >> directed >> graph.start >> graph.end))
        detail::fail("Missing simulator graph input.");
    for (int i = 0; i < nodes; ++i) {
        std::string node;
        in >> node;
        graph.nodes.push_back(node);
        graph.links.try_emplace(node);
    }
    for (int i = 0; i < edges; ++i) {
        std::string id, from, to;
        double weight;
        if (!(in >> id >> from >> to >> weight))
            detail::fail("Invalid simulator edge input.");
        graph.links.at(from).push_back({to, id, weight});
        if (!directed) graph.links.at(to).push_back({from, id, weight});
    }
    return graph;
}

template<class Predecessors>
std::vector<std::string> route(const Graph& graph, const Predecessors& previous) {
    std::vector<std::string> path{graph.end};
    while (path.back() != graph.start) {
        const auto parent = previous.find(path.back());
        if (parent == previous.end()) return {};
        if (path.size() >= graph.nodes.size())
            detail::fail("Cycle in the predecessor chain.");
        path.push_back(parent->second);
    }
    std::reverse(path.begin(), path.end());
    return path;
}

namespace detail {
inline std::string json(std::string_view text) {
    std::string out = "\"";
    for (unsigned char c : text) {
        if (c == '"' || c == '\\') {
            out += '\\';
            out += c;
        } else if (c < 32) {
            constexpr char hex[] = "0123456789abcdef";
            out += "\\u00";
            out += hex[c >> 4];
            out += hex[c & 15];
        } else {
            out += c;
        }
    }
    return out + '"';
}

inline std::string json(const std::vector<std::string>& values) {
    std::string out = "[";
    for (const auto& value : values) {
        if (out.size() > 1) out += ',';
        out += json(value);
    }
    return out + ']';
}

inline std::string json(int value) { return std::to_string(value); }
inline std::string json(std::optional<int> value) { return value ? json(*value) : "null"; }

inline std::string json(double value) {
    if (!std::isfinite(value)) return "null";
    char buffer[32];
    std::snprintf(buffer, sizeof(buffer), "%.17g", value);
    return buffer;
}

template<class... Args>
void emit(std::source_location location, std::string_view kind, const Args&... args) {
    std::string record = "[" + std::to_string(location.line()) + "," + json(kind);
    ((record += "," + json(args)), ...);
    record += "]\n";
    // The simulator runner provides a write-only trace stream at WASI fd 3.
    const __wasi_ciovec_t iov{reinterpret_cast<const uint8_t*>(record.data()), record.size()};
    size_t written;
    if (__wasi_fd_write(3, &iov, 1, &written) != 0 || written != record.size())
        fail("Simulator trace stream is unavailable.");
}
}

namespace viz {
using Location = std::source_location;

inline void search(int lo, int hi, std::optional<int> mid, int comparisons,
                   std::optional<int> result = {}, std::string_view note = {},
                   Location at = Location::current()) {
    detail::emit(at, "search", lo, hi, mid, comparisons, result, note);
}
inline void current(std::string_view node, Location at = Location::current()) {
    detail::emit(at, "current", node);
}
inline void visit(std::string_view node, Location at = Location::current()) {
    detail::emit(at, "visit", node);
}
inline void edge(std::string_view id, Location at = Location::current()) {
    detail::emit(at, "edge", id);
}
inline void frontier(const std::vector<std::string>& nodes, std::string_view kind,
                     Location at = Location::current()) {
    detail::emit(at, "frontier", nodes, kind);
}
inline void distance(std::string_view node, double value, std::string_view previous = {},
                     Location at = Location::current()) {
    detail::emit(at, "distance", node, value, previous);
}
inline void path(const std::vector<std::string>& nodes, Location at = Location::current()) {
    detail::emit(at, "path", nodes);
}
inline void variable(std::string_view name, std::string_view value, Location at = Location::current()) {
    detail::emit(at, "variable", name, value);
}
inline void variable(std::string_view name, double value, Location at = Location::current()) {
    detail::emit(at, "variable", name, value);
}
inline void note(std::string_view message, Location at = Location::current()) {
    detail::emit(at, "note", message);
}
}
}
