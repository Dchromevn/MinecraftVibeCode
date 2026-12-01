import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ANCIENT_CITY, B, BLOCKS, ChunkGenerator, DEEP_DARK, DIM, MAP, NET, PLAYER, RECIPES, WorldMapper, ancientCitiesOf, anvilResult,
  blockIndex, cellId, chestMeta, createPlayer, isFullSolid, itemDef, locateOverworld, mineshaftLoot, mulberry32,
  pickEnchantments, seedFromString, stack, stepPlayer, structureData, deepDarkAt, worldOf,
} from "../shared/src/index.js";
import { ANCIENT_CITY_LOOT } from "../shared/src/ancientCityLoot.js";
import { Game } from "../server/src/game.js";
import { loadStructures } from "../server/src/structFile.js";
import { compassIcon, compassState } from "../client/src/ui/itemIcons.js";
import { check } from "./harness.js";
import { fakeConn, frame, standAt } from "./netHelpers.js";
import { Spawner } from "../server/src/mobs/spawner.js";
import type { ServerPlayer } from "../server/src/player.js";

loadStructures();
const seedText = "9za21equoa", seed = seedFromString(seedText), gen = new ChunkGenerator(seed), cities = ancientCitiesOf(gen.sampler);
const data = structureData()!, names = new Map(Object.entries(data.templates).map(([name, t]) => [t, name]));
const entry = locateOverworld(gen.sampler, "ancient_city", -931, -37)!;
const plan = cities.near(entry.x, entry.z, entry.x, entry.z)[0]!;
const { x, y, z } = entry, { box } = plan;
const chunks = new Map<string, ReturnType<ChunkGenerator["generate"]>>();
const chunk = (x: number, z: number) => {
  const cx = x >> 4, cz = z >> 4, key = `${cx},${cz}`;
  let c = chunks.get(key);
  if (!c) chunks.set(key, c = gen.generate(cx, cz));
  return c;
};
const index = (x: number, y: number, z: number) => blockIndex(x & 15, y, z & 15);
const at = (x: number, y: number, z: number) => chunk(x, z).data[index(x, y, z)]!;

check("đủ NBT và bảy nhóm ghép từ jar", [...names.values()].filter(n => n.startsWith("ancient_city/")).length === 58 &&
  Object.keys(data.pools).filter(n => n.startsWith("ancient_city/")).length === 7);
check("mọi khối trong mẫu NBT có định nghĩa để client dựng chunk", Object.values(data.templates).every(t => t.pal.every(c => BLOCKS[cellId(c)])));
check("điểm /locate có chỗ đứng trên tầng hầm, sàn thành phố y 13 và nối nhiều chunk", y >= box.y0 + ANCIENT_CITY.ENTRY_OFFSET_Y && box.y0 === ANCIENT_CITY.FLOOR &&
  isFullSolid(at(x, y - 1, z)) && at(x, y, z) === B.AIR && at(x, y + 1, z) === B.AIR && plan.pieces.length > 20);
check("điểm đứng có tầm nhìn về phía khung trung tâm", Array.from({ length: 7 }, (_, i) => at(x + i, y + 1 + Math.floor(i * 0.45), z)).every(id => id === B.AIR));
const t = new WorldMapper(seed).tile(DIM.OVERWORLD, 1, Math.floor(x / MAP.TILE), Math.floor(z / MAP.TILE));
check("bản đồ M đánh dấu đúng ba tọa độ của /locate", t.marks.some(m => m.k === "ancient_city" && m.x === x && m.y === y && m.z === z));

let reinforced = 0, wool = 0, shriekers = 0, lanterns = 0, wet = 0;
for (let z = box.z0; z <= box.z1; z++) for (let x = box.x0; x <= box.x1; x++) for (let y = box.y0; y <= box.y1; y++) {
  const c = chunk(x, z), i = index(x, y, z), id = c.data[i];
  if (id === B.REINFORCED_DEEPSLATE) reinforced++;
  if (id === B.WOOL && c.meta[i] === 7) wool++;
  if (id === B.SOUL_LANTERN) lanterns++;
  if (id === B.SCULK_SHRIEKER && (c.meta[i]! & DEEP_DARK.CAN_SUMMON)) shriekers++;
  if (id === B.WATER && plan.boxes.some(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1)) wet++;
}
const cover = plan.boxes.every(b => {
  for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) {
    const c = gen.sampler.column(x, z);
    if (c.waterTop > c.height || b.y1 + ANCIENT_CITY.COVER > c.height) return false;
  }
  return true;
});
check("cổng, đường len xám và đèn linh hồn hiện trong thành phố khô dưới núi", reinforced === 56 && wool > 1000 &&
  lanterns > 10 && BLOCKS[B.SOUL_LANTERN]?.lightEmit === 10 && wet === 0 && cover, `${reinforced} đá gia cố, ${wool} len xám, ${lanterns} đèn`);
check("có các cụm sculk và sculk gào có thể gọi Warden", plan.patches.length >= 5 && shriekers >= 2, `${shriekers} sculk gào`);
const fresh = new ChunkGenerator(seed);
check("hai chunk sát nhau lặp lại chính xác khi sinh theo thứ tự ngược", [x + 16, x].every(wx => {
  const a = chunk(wx, z), b = fresh.generate(wx >> 4, z >> 4);
  return a.data.every((id, i) => id === b.data[i] && a.meta[i] === b.meta[i]);
}));

const specialCity = cities.near(-517, 2148, -517, 2148)[0]!;
const [iceKey] = [...specialCity.loot].find(([, table]) => table === "ancient_city_ice_box")!;
const [ix, iy, iz] = iceKey.split(",").map(Number) as [number, number, number];
check("mẫu phòng xông hơi và hộp băng xuất hiện, rương hộp băng ở đúng tọa độ", specialCity.pieces.some(p => names.get(p.t)?.endsWith("/sauna_1")) &&
  specialCity.pieces.some(p => names.get(p.t)?.endsWith("/ice_box_1")) && at(ix, iy, iz) === B.CHEST);
const drawLoot = (key: string) => Array.from({ length: 30 }, (_, i) => mineshaftLoot(seed, i, 16, 42, ANCIENT_CITY_LOOT[key]!)).flat();
const loot = drawLoot("ancient_city"), ice = drawLoot("ancient_city_ice_box");
check("rương có mảnh vang, sách Lẻn nhanh, quần phù phép và cuốc mòn", loot.some(s => s?.item === "echo_shard") &&
  loot.some(s => s?.ench?.swift_sneak === 3) && loot.some(s => s?.item === "diamond_leggings" && !!s.ench) &&
  loot.some(s => s?.item === "diamond_pickaxe" && s.damage > 0) && loot.every(s => !s || !!itemDef(s.item) && s.count <= itemDef(s.item)!.maxStack));
check("bảng hộp băng có bóng tuyết và băng nén", ice.some(s => s?.item === "snowball") && ice.some(s => s?.item === "packed_ice") &&
  ice.every(s => !s || ["snowball", "packed_ice", "baked_potato", "golden_carrot"].includes(s.item)));
const compass = RECIPES.find(r => r.out.item === "recovery_compass")!;
check("la bàn hồi tưởng chế từ tám mảnh vang và một la bàn", compass?.inputs.some(i => i.item === "echo_shard" && i.count === 8) &&
  compass.inputs.some(i => i.item === "compass" && i.count === 1));

const sneakBook = { ...stack("enchanted_book", 1), ench: { swift_sneak: 3 } };
const enchanted = anvilResult(stack("iron_leggings", 1), sneakBook, "").out;
const rng = mulberry32(502);
check("chỉ ghép Lẻn nhanh cho quần ở đe, không ra từ bàn phù phép", enchanted?.ench?.swift_sneak === 3 &&
  !anvilResult(stack("iron_boots", 1), sneakBook, "").out &&
  Array.from({ length: 64 }, () => pickEnchantments(rng, "iron_leggings", 30)).every(e => !e.swift_sneak));
const travel = (sneak: boolean, level: number) => {
  const state = createPlayer(0, 1, 0);
  state.encSneak = level;
  for (let i = 0; i < PLAYER.PHYSICS_HZ; i++) stepPlayer(state, frame({ forward: 1, sneak }), (_x, y) => y === 0 ? B.STONE : B.AIR);
  return -state.z;
};
const walking = travel(false, 0), sneaking = travel(true, 0), sneakingIII = travel(true, 3);
check("Lẻn nhanh III đạt 75% tốc độ đi bộ với bước vật lý thật", Math.abs(sneaking / walking - 0.3) < 0.03 && Math.abs(sneakingIII / walking - 0.75) < 0.03);

const dir = mkdtempSync(join(tmpdir(), "voxel-ancient-city-"));
const cfg = { seed: seedText, world: "test", dataDir: dir, port: 0, spawn: "fixed" as const, admins: [], debug: false };
const connect = (g: Game) => {
  const f = fakeConn(), send = (m: object) => g.message(f.conn, JSON.stringify(m));
  send({ t: "hello", name: "An", password: "test123", version: NET.PROTOCOL_VERSION });
  return { ...f, send, p: g.online()[0]! };
};
try {
  const g = new Game(cfg), a = connect(g);
  standAt(a.p, -931.5, 34, -37.5);
  a.send({ t: "chat", text: "/locate ancient_city" });
  check("người chơi thường nhận đúng tọa độ qua lệnh", a.msgs.some(m => m.t === "chat" && m.kind === "info" && m.key === "locateFound" &&
    m.args.slice(0, 4).join(",") === `place:ancient_city,${x},${y},${z}`));
  const old = { cx: x >> 4, cz: z >> 4, worldgen: 15, edits: [], data: chunk(x, z).data.slice(), meta: chunk(x, z).meta.slice() };
  const put = (wx: number, wy: number, wz: number, id: number, meta = 0) => {
    old.data[index(wx, wy, wz)] = id;
    old.meta[index(wx, wy, wz)] = meta;
  };
  put(x, y, z, B.PLANKS);
  put(x + 1, y, z, B.CHEST, chestMeta(0, 0));
  put(x, 90, z, B.GOLD_BLOCK);
  g.storage.saveChunks([old]);
  g.storage.saveEntities({ blocks: [{ kind: "chest", x: x + 1, y, z, slots: [stack("diamond", 4)] }], items: [] });
  standAt(a.p, x + 0.5, y, z + 0.5);
  a.p.keepInventory = true;
  a.p.inv.main[0] = stack("recovery_compass", 1);
  g.realms[DIM.OVERWORLD]!.combat.mobHit(a.p, 100, x + 2, z, "mob:zombie", "mob");
  check("chết thật: server gửi nơi chết ngay, kể cả bật giữ đồ", a.msgs.some(m => m.t === "lastDeath" &&
    m.location.x === x + 0.5 && m.location.y === y && m.location.z === z + 0.5 && m.location.dim === DIM.OVERWORLD));
  g.disconnect(a.conn);
  const next = new Game(cfg), b = connect(next);
  check("chuyển bản sinh 15 giữ rương có đồ và ô ngoài vùng, tái sinh trong hộp", cellId(next.w.cellLoading(x, y, z)) === B.AIR &&
    cellId(next.w.cellLoading(x + 1, y, z)) === B.CHEST && next.entities.get(x + 1, y, z)?.slots[0]?.count === 4 &&
    cellId(next.w.cellLoading(x, 90, z)) === B.GOLD_BLOCK);
  check("nạp lại tài khoản: giữ la bàn và tọa độ chết", b.p.inv.main[0]?.item === "recovery_compass" &&
    b.msgs.some(m => m.t === "welcome" && m.lastDeath?.x === x + 0.5 && m.lastDeath.dim === DIM.OVERWORLD));
  const [chestKey] = [...plan.loot.keys()], [cx, cy, cz] = chestKey!.split(",").map(Number) as [number, number, number];
  check("rương thực tế của server lấy đúng bảng thường và bảng hộp băng", cellId(next.w.cellLoading(cx, cy, cz)) === B.CHEST &&
    next.entities.lootAt(cx, cy, cz) === ANCIENT_CITY_LOOT.ancient_city && next.entities.lootAt(ix, iy, iz) === ANCIENT_CITY_LOOT.ancient_city_ice_box);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const recovery = { item: "recovery_compass" };
Object.assign(compassState, { x, z: z + 10, yaw: 0, dim: DIM.OVERWORLD, lastDeath: { x, y, z, dim: DIM.OVERWORLD } });
const ahead = compassIcon(recovery);
compassState.yaw = Math.PI;
const behind = compassIcon(recovery);
compassState.dim = DIM.NETHER;
const other = compassIcon(recovery);
compassState.lastDeath = null;
check("kim chỉ đúng phía trong cùng cõi, dùng ảnh động khi khác cõi hoặc chưa chết", ahead?.endsWith("_16.png") === true &&
  behind?.endsWith("_00.png") === true && other?.includes("/recovery_compass_") === true && compassIcon(recovery)?.includes("/recovery_compass_") === true);

// (bổ sung 2026-11-27) Mảnh thành phố vẽ sau hang: mọi ô đặc của mẫu (sau bộ xử lý xuống cấp) còn nguyên trong chunk sinh ra; mảnh
// không lộ lên mặt đất / đáy nước.
{
  let solidCells = 0, cut = 0;
  for (const p of plan.pieces) {
    const c = p.t.cells;
    for (let i = 0; i < c.length; i += 4) {
      let cell: number | null = p.t.pal[c[i + 3]!]!;
      if (!cell) continue;
      const [wx, wy, wz] = worldOf(p, c[i]!, c[i + 1]!, c[i + 2]!);
      if (Math.abs(wx - x) > 40 || Math.abs(wz - z) > 40) continue; // vùng 5 × 5 chunk quanh lối vào
      cell = p.proc ? p.proc(cell, wx, wy, wz) : cell;
      if (cell === null || !cell || !BLOCKS[cell & 0xffff]?.solid) continue;
      solidCells++;
      const got = at(wx, wy, wz);
      if (got === B.AIR) cut++;
    }
  }
  check("hang không cắt ngang thành phố: ô đặc của mẫu quanh lối vào đều còn", solidCells > 5000 && cut === 0, `${cut}/${solidCells}`);
  const exposed = plan.boxes.filter(b => {
    for (let wx = b.x0; wx <= b.x1; wx += 4) for (let wz = b.z0; wz <= b.z1; wz += 4) {
      const col = gen.sampler.column(wx, wz);
      if (col.height < b.y1 + ANCIENT_CITY.COVER || col.waterTop > col.height) return true;
    }
    return false;
  }).length;
  check("thành phố không lộ lên mặt đất hay dưới nước: mọi mảnh có ≥ 6 block đá phủ", exposed === 0, `${exposed} mảnh`);
}

// (bổ sung 2026-11-27) Không quái tự sinh trong Vùng Tối Sâu / hộp thành phố: thế giới phẳng tối giả lập, người chơi đứng ở lối vào.
{
  const run = (floorY: number) => {
    const g = new Game({ seed: seedText, world: "ram", port: 0, spawn: "fixed", admins: [], debug: false, dataDir: null });
    const mobs = g.realms[DIM.OVERWORLD]!.life.mobs, rng = mulberry32(42);
    const cell = (_x: number, cy: number) => cy === floorY ? B.STONE : cy < floorY ? B.DEEPSLATE : B.AIR;
    const spawner = new Spawner(mobs, seed, cell, () => 0, rng);
    const p = { x: x + 0.5, y: floorY + 1, z: z + 0.5, dead: false } as unknown as ServerPlayer;
    const spots: [number, number, number][] = [];
    for (let t = 0; t < 600; t++) {
      spawner.tick([p], 0, 0.05);
      for (const m of [...mobs.list]) { spots.push([Math.floor(m.x), Math.floor(m.y), Math.floor(m.z)]); mobs.remove(m); }
    }
    return spots;
  };
  const low = run(y - 1), high = run(100);
  const inside = low.filter(([a, b, c]) => deepDarkAt(gen.sampler, a, b, c) || cities.contains(a, b, c));
  check("không quái tự sinh trong Vùng Tối Sâu và hộp thành phố cổ (nền y 12), vẫn sinh ở nền y 100 ngoài vùng",
    inside.length === 0 && high.length > 0, `trong vùng ${inside.length}/${low.length}, nền cao ${high.length}`);
}
