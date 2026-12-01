import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  B, ChunkGenerator, DEEP_DARK, NET, RH, RW, XP, blockDrops, blockIndex, cellId, chestMeta, computeRegionLight, deepDarkAt,
  hasSupport, lightChanges, locateDeepDark, makeCell, regionIndex, seedFromString, selectionBoxes, stack,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { loadStructures } from "../server/src/structFile.js";
import { check } from "./harness.js";
import { fakeConn } from "./netHelpers.js";

loadStructures();
const seedText = "9za21equoa", seed = seedFromString(seedText), gen = new ChunkGenerator(seed);
const { x, y, z } = locateDeepDark(gen.sampler, -915, -51)!;
const cached = new Map<string, ReturnType<ChunkGenerator["generate"]>>();
const chunk = (x: number, z: number) => {
  const cx = x >> 4, cz = z >> 4, key = `${cx},${cz}`;
  let c = cached.get(key);
  if (!c) cached.set(key, c = gen.generate(cx, cz));
  return c;
};
const idx = (x: number, y: number, z: number) => blockIndex(x & 15, y, z & 15);
const at = (x: number, y: number, z: number) => chunk(x, z).data[idx(x, y, z)]!;
check("/locate deep_dark chọn nền hang đứng được và kiểm biome theo độ cao",
  at(x, y, z) === B.AIR && at(x, y + 1, z) === B.AIR && at(x, y - 1, z) !== B.AIR &&
  deepDarkAt(gen.sampler, x, y, z) && !deepDarkAt(gen.sampler, x, 90, z));

const found = new Set<number>();
let liquid = 0, veins = 0, supported = 0;
for (let cz = (z >> 4) - 2; cz <= (z >> 4) + 2; cz++) for (let cx = (x >> 4) - 2; cx <= (x >> 4) + 2; cx++) {
  const c = chunk(cx * 16, cz * 16);
  for (let i = 0; i < c.data.length; i++) {
    const id = c.data[i]!, wx = cx * 16 + (i & 15), wy = i >> 8, wz = cz * 16 + ((i >> 4) & 15);
    if (!deepDarkAt(gen.sampler, wx, wy, wz)) continue;
    found.add(id);
    if (id === B.LAVA || id === B.WATER) liquid++;
    if (id === B.SCULK_VEIN && ((i & 15) === 0 || (i & 15) === 15)) {
      veins++;
      if (hasSupport(makeCell(id, c.meta[i]!), wx, wy, wz, at)) supported++;
    }
  }
}
check("hang khô có đủ khối sculk và quặng đá sâu", liquid === 0 &&
  [B.SCULK, B.SCULK_VEIN, B.SCULK_SENSOR, B.SCULK_SHRIEKER, B.SCULK_CATALYST, B.ORE_IRON_DEEP, B.ORE_DIAMOND_DEEP].every(i => found.has(i)));
check("mạch sculk ở rìa chunk bám đúng mặt", veins > 0 && supported === veins, `${supported}/${veins}`);
const original = chunk(x, z), independent = new ChunkGenerator(seed).generate(x >> 4, z >> 4);
check("bộ sinh chunk độc lập và lặp lại chính xác", original.data.every((id, i) => id === independent.data[i] && original.meta[i] === independent.meta[i]));
const silk = { kind: "pickaxe" as const, tier: "iron" as const, ench: { silk_touch: 1 } };
check("sculk không rơi khi đào thường, Cảm ứng tơ lấy được khối, XP đúng",
  blockDrops(B.SCULK, 0, null, () => 0).length === 0 && XP.ORE.sculk?.[0] === 1 &&
  blockDrops(B.SCULK_SHRIEKER, DEEP_DARK.CAN_SUMMON, silk, () => 0)[0]?.item === "sculk_shrieker" &&
  selectionBoxes(makeCell(B.SCULK_VEIN, 3), x, y, z, at).length === 2);

const blocks = new Uint16Array(RW * RH * RW), metas = new Uint8Array(blocks.length);
for (const [id, row, state] of [[B.SCULK_CATALYST, 8, DEEP_DARK.BLOOM],
  [B.SCULK_SHRIEKER, 28, DEEP_DARK.CAN_SUMMON | DEEP_DARK.SHRIEKING]] as const) {
  const source = regionIndex(15, 37, row);
  blocks[source] = id;
  metas[source] = state;
  const light = computeRegionLight({ blocks, meta: metas });
  check(`khối ${id} phát mức 7, cạnh bên qua rìa chunk còn 6 và cách 6 ô còn 1`,
    (light[source]! & 15) === 7 && (light[regionIndex(16, 37, row)]! & 15) === 6 &&
    (light[regionIndex(21, 37, row)]! & 15) === 1 && (light[regionIndex(22, 37, row)]! & 15) === 0 &&
    !lightChanges(makeCell(id, state), makeCell(id, 0)) && lightChanges(makeCell(id, 0), B.AIR));
}

const dir = mkdtempSync(join(tmpdir(), "voxel-deep-dark-"));
const config = { seed: seedText, world: "test", dataDir: dir, port: 0, spawn: "fixed" as const, admins: [], debug: false };
const connect = (g: Game, name: string) => {
  const f = fakeConn();
  const send = (m: object) => g.message(f.conn, JSON.stringify(m));
  send({ t: "hello", name, password: "test123", version: NET.PROTOCOL_VERSION });
  return { ...f, send, p: g.online().find(p => p.name === name)! };
};
try {
  const g = new Game(config), a = connect(g, "An"), b = connect(g, "Ba");
  const old = { ...original, data: original.data.slice(), meta: original.meta.slice(), cx: x >> 4, cz: z >> 4, worldgen: 14, edits: [] };
  const put = (px: number, py: number, pz: number, id: number, meta = 0) => {
    const i = idx(px, py, pz);
    old.data[i] = id;
    old.meta[i] = meta;
  };
  const lx = (x & ~15) + 5, lz = (z & ~15) + 4, ly = 18;
  put(lx, ly, lz, B.CHEST, chestMeta(0, 1));
  put(lx - 1, ly, lz, B.CHEST, chestMeta(0, 2));
  put(lx, ly + 1, lz, B.PLANKS);
  put(lx, 100, lz, B.GOLD_BLOCK);
  const buriedY = Array.from({ length: 14 }, (_, i) => i + 2).find(py => at(lx, py, lz) === B.DEEPSLATE)!;
  g.storage.saveChunks([old]);
  g.storage.saveEntities({
    blocks: [{ kind: "chest", x: lx, y: ly, z: lz, slots: [stack("diamond", 6)] }],
    items: [{ x: lx + 0.5, y: buriedY, z: lz + 0.5, age: 20, stack: stack("flint", 4) }],
  });
  a.p.inv.main[0] = stack("diamond", 3);
  a.p.inv.armor[0] = stack("iron_helmet", 1);
  a.p.state.xp = 35;
  a.p.enderChest[0] = stack("gold_ingot", 8);
  a.send({ t: "chat", text: "/keepinventory on" });
  a.send({ t: "chat", text: "/keepinventory" });
  check("người thường bật và đọc /keepinventory riêng theo tài khoản", !a.p.admin && a.p.keepInventory && !b.p.keepInventory &&
    a.msgs.filter(m => m.t === "chat" && m.kind === "info" && m.key === "keepInventoryOn").length === 2);
  g.actions.died(a.p);
  check("bật giữ đồ khi chết: túi và giáp còn, không sinh đồ rơi", a.p.inv.main[0]?.count === 3 && a.p.inv.armor[0]?.item === "iron_helmet" && g.items.list.length === 0);
  Object.assign(a.p, { x: lx + 0.5, y: buriedY, z: lz + 0.5 });
  g.disconnect(a.conn);
  const next = new Game(config), again = connect(next, "An");
  check("save cũ: giữ hai nửa rương, đồ trong rương và ô trên mặt, bỏ ván trong vùng",
    cellId(next.w.cellLoading(lx, ly, lz)) === B.CHEST && cellId(next.w.cellLoading(lx - 1, ly, lz)) === B.CHEST &&
    next.entities.get(lx, ly, lz)?.slots[0]?.count === 6 && next.w.cellLoading(lx, 100, lz) === B.GOLD_BLOCK &&
    next.w.cellLoading(lx, ly + 1, lz) === at(lx, ly + 1, lz));
  check("save cũ: giữ túi, giáp, XP, rương Ender và lựa chọn giữ đồ khi đăng nhập",
    again.p.keepInventory && again.p.inv.main[0]?.count === 3 && again.p.inv.armor[0]?.item === "iron_helmet" &&
    again.p.state.xp === 35 && again.p.enderChest[0]?.count === 8);
  check("save cũ: vị trí đăng nhập và đồ rơi được đưa khỏi khối đặc",
    again.p.y > buriedY && next.items.list.some(e => e.stack.item === "flint" && e.stack.count === 4 && e.y > buriedY));
  again.send({ t: "chat", text: "/keepinventory off" });
  next.actions.died(again.p);
  check("tắt giữ đồ: chết lại rơi vật phẩm", !again.p.keepInventory && !again.p.inv.main[0] && next.items.list.some(e => e.stack.item === "diamond"));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
