// Web Worker của bản đồ quản trị viên: tính ô bản đồ theo seed (WorldMapper), không làm khựng khung hình.
import { WorldMapper, setCustomStructures, setStructureData, setVillageCuts, type CustomStructure, type MapMark, type StructureData } from "../../../shared/src/index.js";

export type ToMapWorker =
  | { type: "init"; seed: number; structures: StructureData | null; customs: { list: CustomStructure[]; cuts: number[] } }
  | { type: "tile"; id: number; dim: number; scale: number; tx: number; tz: number };
export interface FromMapWorker { id: number; kind: Uint8Array; h: Uint8Array; marks: MapMark[] }

interface WorkerScope {
  onmessage: ((e: MessageEvent<ToMapWorker>) => void) | null;
  postMessage(msg: FromMapWorker, transfer?: Transferable[]): void;
}
const ctx = self as unknown as WorkerScope;
let mapper: WorldMapper | null = null;

ctx.onmessage = (e) => {
  const m = e.data;
  if (m.type === "init") {
    if (m.structures) setStructureData(m.structures); // như worker sinh chunk: làng / công trình giống hệt server
    setCustomStructures(m.customs.list);
    setVillageCuts(m.customs.cuts);
    mapper = new WorldMapper(m.seed);
    return;
  }
  if (!mapper) return;
  try {
    const t = mapper.tile(m.dim, m.scale, m.tx, m.tz);
    ctx.postMessage({ id: m.id, kind: t.kind, h: t.h, marks: t.marks }, [t.kind.buffer, t.h.buffer]);
  } catch (err) {
    console.error("[mapWorker]", err);
    ctx.postMessage({ id: m.id, kind: new Uint8Array(0), h: new Uint8Array(0), marks: [] });
  }
};
