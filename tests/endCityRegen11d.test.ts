// Chuyển chunk Cõi Hư Không đã lưu bằng bố cục Thành phố End cũ sang bố cục ghép theo EndCityPieces (2026-11-27).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  B, CITY, DIM, END_WORLDGEN_VERSION, EndCities, EndGenerator, EndTerrain, blockIndex, cellId, isFullSolid, seedFromString, stack,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { loadStructures } from "../server/src/structFile.js";
import { check } from "./harness.js";

loadStructures();
const seedText = "thanh-pho-end", seed = seedFromString(seedText);
const city = new EndCities(new EndTerrain(seed)).near(-4000, -4000, 4000, 4000).find(c => c.hasShip)!;
const gen = new EndGenerator(seed);
const [ex, ey, ez] = city.entry;
const at = (x: number, y: number, z: number) => gen.generate(x >> 4, z >> 4).data[blockIndex(x & 15, y, z & 15)]!;
const idx = (x: number, y: number, z: number) => blockIndex(x & 15, y, z & 15);
const OLD = END_WORLDGEN_VERSION - 0x100; // bản lưu của bố cục 2026-11-26

/** Chunk lưu kiểu cũ: dữ liệu + danh sách ô sửa. */
function oldChunk(cx: number, cz: number, cells: [number, number, number, number][]) {
  const g = gen.generate(cx, cz), edits: number[] = [];
  for (const [x, y, z, id] of cells) { g.data[idx(x, y, z)] = id; g.meta[idx(x, y, z)] = 0; edits.push(idx(x, y, z), id); }
  return { cx, cz, worldgen: OLD, edits, data: g.data, meta: g.meta };
}

const dir = mkdtempSync(join(tmpdir(), "voxel-end-city-"));
const config = { seed: seedText, world: "test", dataDir: dir, port: 0, spawn: "fixed" as const, admins: [], debug: false };
try {
  const g = new Game(config), end = g.realms[DIM.END]!;
  const floor = [ex, ey - 1, ez] as const; // nền đặc của bố cục mới
  const shell = end.life.mobs.spawn("shulker", ex + 0.5, ey + 1, ez + 0.5);
  shell.persistent = true;
  end.storage.saveChunks([
    oldChunk(ex >> 4, ez >> 4, [[ex, ey, ez, B.CHEST], [ex, ey + 1, ez, B.PLANKS]]),
    oldChunk(0, 0, [[3, 100, 3, B.GOLD_BLOCK]]),
  ]);
  end.storage.saveEntities({
    blocks: [{ kind: "chest", x: ex, y: ey, z: ez, slots: [stack("diamond", 6)] }],
    items: [{ x: floor[0] + 0.5, y: floor[1] + 0.2, z: floor[2] + 0.5, age: 20, stack: stack("flint", 4) }],
    ...end.life.save(), structMobs: [`end_city:${ex},${ey + 1},${ez}`, "end_city:3,100,3"],
  });
  check("chuẩn bị: chỗ đứng mới trống, ô dưới là nền đặc của thành phố", at(ex, ey, ez) === B.AIR && at(ex, ey + 1, ez) === B.AIR &&
    isFullSolid(at(...floor)));

  const next = new Game(config), e2 = next.realms[DIM.END]!;
  const w = e2.w;
  check("chuyển bản lưu cũ: giữ rương có đồ tại chỗ, bỏ khối người chơi đặt trong vùng thành phố",
    cellId(w.cellLoading(ex, ey, ez)) === B.CHEST && e2.entities.get(ex, ey, ez)?.slots[0]?.count === 6 &&
    w.cellLoading(ex, ey + 1, ez) === at(ex, ey + 1, ez));
  check("chuyển bản lưu cũ: ô sửa ngoài vùng thành phố giữ nguyên", w.cellLoading(3, 100, 3) === B.GOLD_BLOCK);
  check("chuyển bản lưu cũ: các ô khác của thành phố theo bố cục mới", city.fixtures.filter(f => f[3] === B.CHEST)
    .every(([x, y, z]) => cellId(w.cellLoading(x, y, z)) === B.CHEST));
  check("chuyển bản lưu cũ: gỡ sò canh của bố cục cũ, đồ rơi bị lấp được đưa lên, mốc sò cũ trong vùng bị xóa",
    !e2.life.mobs.list.some(m => m.def.key === "shulker" && Math.floor(m.x) === ex && Math.floor(m.z) === ez && Math.floor(m.y) === ey + 1) &&
    e2.items.list.some(i => i.stack.item === "flint" && i.y >= ey) &&
    !e2.life.spawner.structMobs.has(`end_city:${ex},${ey + 1},${ez}`) && e2.life.spawner.structMobs.has("end_city:3,100,3"));

  // Sau lần chuyển (đã lưu với phiên bản mới): sửa trong thành phố được giữ, không chuyển lại lần nữa.
  w.setCell(ex, ey + 1, ez, B.PLANKS, 0);
  e2.save(false);
  const third = new Game(config), e3 = third.realms[DIM.END]!;
  check("chỉ chuyển một lần: bản lưu mới giữ khối vừa đặt trong thành phố và ghi phiên bản bố cục",
    e3.w.cellLoading(ex, ey + 1, ez) === B.PLANKS && cellId(e3.w.cellLoading(ex, ey, ez)) === B.CHEST &&
    e3.storage.loadEntities().endCityLayout === CITY.LAYOUT_VERSION);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
