import { B, REDSTONE_CIRCUIT as R, circuitId, circuitKey, dustCanSend, dustLink, redstoneInput, type CellReader, type CircuitPos } from "../../../shared/src/index.js";

interface Node { p: CircuitPos; key: string; level: number; edges: Node[] }

/** Tìm mạng, lấy điện ngoài mạng, lan theo 15 mức rồi ghi. Mỗi yield tiêu một lượt trong ngân sách tick. */
export function* solveWires(
  read: CellReader, start: CircuitPos, seen: (key: string) => void, write: (p: CircuitPos, power: number) => void,
): Generator<void> {
  const nodes = new Map<string, Node>(), list: Node[] = [];
  const nodeAt = (p: CircuitPos): Node => {
    const key = circuitKey(p), cached = nodes.get(key);
    if (cached) return cached;
    const node: Node = { p, key, level: 0, edges: [] };
    nodes.set(key, node);
    list.push(node);
    return node;
  };
  nodeAt(start);
  for (let i = 0; i < list.length; i++) {
    const n = list[i]!;
    seen(n.key);
    for (let d = 0; d < 4; d++) {
      const p = dustLink(read, n.p, d);
      if (!p) continue;
      const other = nodeAt(p);
      if (dustCanSend(read, n.p, p)) n.edges.push(other);
    }
    yield;
  }
  const buckets: Node[][] = Array.from({ length: R.MAX_POWER + 1 }, () => []);
  for (const n of list) {
    if (circuitId(read(...n.p)) === B.REDSTONE_WIRE) {
      n.level = redstoneInput(read, n.p, true);
      if (n.level) buckets[n.level]!.push(n);
    }
    yield;
  }
  for (let level: number = R.MAX_POWER; level > 1; level--) for (const n of buckets[level]!) {
    if (n.level === level) for (const next of n.edges) if (next.level < level - 1) {
      next.level = level - 1;
      buckets[level - 1]!.push(next);
    }
    yield;
  }
  for (const n of list) { write(n.p, n.level); yield; }
}
