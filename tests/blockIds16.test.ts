// Kiểm tra id block 2 byte (2026-11-24): ô = id | dữ liệu phụ << 16; chunk giữ id trong Uint16Array; file vùng "VXR2" lưu / đọc lại id
// ≥ 256; file vùng cũ "VXR1" (id 1 byte, ô << 8) và nhà tự lưu dạng cũ tự đổi khi đọc; mẫu công trình bản 1 tự đổi khi nạp.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { B, CHUNK_VOLUME, Chunk, cellId, cellMeta, cellV1, makeCell, templateFromV1 } from "../shared/src/index.js";
import { WorldStorage } from "../server/src/storage.js";
import { check } from "./harness.js";

check("ô: id 2 byte + dữ liệu phụ (id 300, phụ 200 → tách lại đúng)", cellId(makeCell(300, 200)) === 300 && cellMeta(makeCell(300, 200)) === 200 && makeCell(B.STONE) === B.STONE);
const ch = new Chunk(0, 0);
ch.set(1, 2, 3, 300 as never, 5);
check("chunk giữ id ≥ 256 (Uint16Array)", (ch.get(1, 2, 3) as number) === 300 && ch.data instanceof Uint16Array);
check("đổi ô dạng cũ: id | phụ << 8 → id | phụ << 16", cellV1(B.CHEST | (3 << 8)) === makeCell(B.CHEST, 3) && cellV1(-1) === -1);

const dir = mkdtempSync(join(tmpdir(), "vx16-"));
try {
  // file vùng cũ VXR1: 1 chunk, 1 ô sửa (rương hướng 2), id 1 byte
  mkdirSync(join(dir, "region"), { recursive: true });
  const b = Buffer.alloc(8 + 14 + 4 + 2 * CHUNK_VOLUME);
  b.writeUInt32LE(0x31525856, 0); b.writeUInt32LE(1, 4);
  b.writeInt32LE(3, 8); b.writeInt32LE(-2, 12); b.writeUInt16LE(13, 16); b.writeUInt32LE(1, 18);
  b.writeUInt16LE(77, 22); b.writeUInt16LE(B.CHEST | (2 << 8), 24);
  b[26 + 77] = B.CHEST; b[26 + CHUNK_VOLUME + 77] = 2; b[26 + 5] = B.STONE;
  writeFileSync(join(dir, "region", "r.0.-1.bin"), deflateSync(b));
  // nhà tự lưu dạng cũ (không có "cells")
  writeFileSync(join(dir, "structures.json"), JSON.stringify({ list: [{ name: "nha", t: { size: [1, 1, 1], pal: [B.CHEST | (1 << 8)], cells: [0, 0, 0, 0], loot: [],
    jig: [[0, 0, 0, "north_up", "a", "b", "", B.DOOR | (8 << 8)]] } }], cuts: [] }));
  const st = new WorldStorage(dir), old = st.loadAllChunks()[0]!;
  check("đọc file vùng cũ VXR1: ô sửa + nội dung đổi sang dạng mới",
    old.cx === 3 && old.cz === -2 && old.worldgen === 13 && old.edits[0] === 77 && old.edits[1] === makeCell(B.CHEST, 2) && old.data[77] === B.CHEST &&
    old.meta[77] === 2 && old.data[5] === B.STONE && old.data instanceof Uint16Array);
  const cu = st.loadCustoms().list[0]!.t;
  check("đọc nhà tự lưu dạng cũ: ô trong bảng và khối ghép đổi sang dạng mới", cu.pal[0] === makeCell(B.CHEST, 1) && cu.jig[0]![7] === makeCell(B.DOOR, 8));
  // lưu lại (VXR2) với id ≥ 256 rồi đọc
  old.data[100] = 300;
  old.edits.push(100, makeCell(300, 9));
  st.saveChunks([old]);
  st.saveCustoms({ list: [{ name: "nha", t: cu }], cuts: [] });
  const st2 = new WorldStorage(dir), again = st2.loadAllChunks()[0]!;
  check("lưu VXR2 rồi đọc lại: id 300 + ô (300, phụ 9) còn nguyên, ô cũ không đổi",
    again.data[100] === 300 && again.edits.at(-1) === makeCell(300, 9) && again.edits[1] === makeCell(B.CHEST, 2) && again.data[77] === B.CHEST);
  check("nhà tự lưu ghi dạng mới thì đọc lại không đổi lần nữa", st2.loadCustoms().list[0]!.t.pal[0] === makeCell(B.CHEST, 1));
  check("đổi mẫu bản 1 → 2 (bảng ô, khối ghép)", templateFromV1({ size: [1, 1, 1], pal: [B.BED | (5 << 8)], cells: [], loot: [], jig: [] }).pal[0] === makeCell(B.BED, 5));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
