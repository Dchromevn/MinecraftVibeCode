// Kiểm tra 11a: chỗ đặt pháo đài (128 cái trên 8 vòng), kế hoạch (đủ loại mảnh, đúng giới hạn, có phòng cổng ở lớp ≥ 6, thư viện ở lớp
// ≥ 5, không chồng nhau, dưới mực nước biển, sinh lại y hệt), dựng vào chunk (12 khung cổng, lồng mọt đá, rương, gạch rêu / nứt / nhiễm
// mọt theo tỉ lệ, chunk sinh lại y hệt); bảng đồ rương; công thức mắt ender; mắt ender bay (lên khi xa, xuống khi gần); trên server thử:
// ném mắt ender, đặt mắt vào khung (11 khung chưa mở, đủ 12 thì cổng mở + báo cả server), bước vào cổng (báo chưa có Cõi Hư Không),
// gạch nhiễm mọt ra mọt đá, /locate stronghold, rương pháo đài có đồ.
import {
  B, BLOCKS, ChunkGenerator, DIM, FRAME_RING, NET, SPAWNER_MOBS, STRONGHOLD, STRUCTURE_LOOT, StrongholdLocator, TerrainSampler, WORLD, blockIndex,
  completedPortal, eyeLaunch, eyeStep, inEndPortal, itemDef, matchGrid, ringSpots, seedFromString, stack, strongholdsOf,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const SEED = seedFromString("kiemtra-11a"), sampler = new TerrainSampler(SEED);

// ---------- chỗ đặt ----------
{
  const spots = ringSpots(SEED), d = spots.map((s) => Math.hypot(s.cx, s.cz) * 16);
  const ring1 = d.slice(0, 3), ring8 = d.slice(119);
  check("128 pháo đài; vòng 1: 3 cái cách gốc 1280–2816 block; vòng 8: 9 cái cách 22784–24320",
    spots.length === 128 && ring1.every((x) => x >= 1270 && x <= 2830) && ring8.length === 9 && ring8.every((x) => x >= 22770 && x <= 24330),
    `${ring1.map(Math.round).join(",")} | ${ring8.map(Math.round).join(",")}`);
}

// ---------- kế hoạch ----------
const loc = new StrongholdLocator(SEED, sampler);
{
  const kinds = new Set<string>();
  let bad = "", overlap = 0;
  for (let i = 0; i < 8; i++) {
    const h = loc.at(i);
    if (!h) { bad += ` #${i} không có`; continue; }
    const count = (k: string): number => h.pieces.filter((p) => p.kind === k).length;
    for (const p of h.pieces) kinds.add(p.kind);
    if (count("PortalRoom") !== 1 || count("Library") > 2 || count("PrisonHall") > 5 || count("RoomCrossing") > 6 || count("FiveCrossing") > 5 || count("ChestCorridor") > 4) bad += ` #${i} sai số mảnh`;
    if (h.pieces.some((p) => (p.kind === "PortalRoom" && p.depth < 6) || (p.kind === "Library" && p.depth < 5) || p.depth > 51)) bad += ` #${i} sai lớp`;
    if (h.box.y1 > WORLD.SEA_LEVEL - STRONGHOLD.SEA_OFFSET || h.box.y0 < 1) bad += ` #${i} y ${h.box.y0}–${h.box.y1}`;
    const s = h.pieces[0]!.box;
    if (s.x0 - h.cx * 16 !== 2 || s.z0 - h.cz * 16 !== 2) bad += ` #${i} cầu thang đầu lệch`;
    if (h.pieces.some((p) => Math.abs(p.box.x0 - s.x0) > STRONGHOLD.REACH || Math.abs(p.box.z0 - s.z0) > STRONGHOLD.REACH)) bad += ` #${i} xa`;
    for (let a = 0; a < h.pieces.length; a++)
      for (let b = a + 1; b < h.pieces.length; b++) {
        const A = h.pieces[a]!.box, Bx = h.pieces[b]!.box, filler = h.pieces[a]!.kind === "FillerCorridor" || h.pieces[b]!.kind === "FillerCorridor";
        if (!filler && A.x1 >= Bx.x0 && A.x0 <= Bx.x1 && A.y1 >= Bx.y0 && A.y0 <= Bx.y1 && A.z1 >= Bx.z0 && A.z0 <= Bx.z1) overlap++;
      }
  }
  check("8 pháo đài đầu: đều có đúng 1 phòng cổng (lớp ≥ 6), ≤ 2 thư viện (lớp ≥ 5), đúng giới hạn số mảnh, dưới mực nước biển − 10, " +
    "cầu thang khởi đầu ở ô (2..6) của chunk", bad === "", bad);
  check("mảnh không chồng nhau (trừ hành lang lấp — chạm vào mảnh kia như Minecraft)", overlap === 0, `${overlap}`);
  check("đủ 13 loại mảnh (cầu thang khởi đầu / xoắn / thẳng, hành lang, rẽ, ngã năm, nhà tù, rương, phòng lớn, thư viện, phòng cổng, lấp)",
    kinds.size === 13, [...kinds].join(","));
  const again = new StrongholdLocator(SEED, new TerrainSampler(SEED)).at(2);
  check("kế hoạch sinh lại y hệt theo seed", JSON.stringify(again) === JSON.stringify(loc.at(2)));
  check("tìm gần nhất (mắt ender, /locate): góc chunk của pháo đài vòng 1", (() => {
    const n = loc.nearest(0, 0);
    return !!n && n.i < 3 && n.x % 16 === 0 && n.z % 16 === 0;
  })());
}

// ---------- dựng vào chunk ----------
{
  const g = new ChunkGenerator(SEED), h = g.strongholds.at(0)!;
  const chunks = new Map<string, Uint16Array>(), metas = new Map<string, Uint8Array>();
  for (let cx = h.box.x0 >> 4; cx <= h.box.x1 >> 4; cx++)
    for (let cz = h.box.z0 >> 4; cz <= h.box.z1 >> 4; cz++) {
      const c = g.generate(cx, cz);
      chunks.set(`${cx},${cz}`, c.data);
      metas.set(`${cx},${cz}`, c.meta);
    }
  const at = (x: number, y: number, z: number): number => {
    const k = `${x >> 4},${z >> 4}`, d = chunks.get(k);
    return d ? d[blockIndex(x & 15, y, z & 15)]! | (metas.get(k)![blockIndex(x & 15, y, z & 15)]! << 16) : -1;
  };
  const [px, py, pz] = h.portal;
  const frames = FRAME_RING.filter(([a, b]) => (at(px + a, py, pz + b) & 0xffff) === B.END_PORTAL_FRAME).length;
  check("phòng cổng: 12 khung cổng End quanh lòng 3 × 3", frames === 12, `${frames}`);
  let spawner = false;
  for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) for (let dy = -3; dy <= 3; dy++) {
    const c = at(px + dx, py + dy, pz + dz);
    if ((c & 0xffff) === B.SPAWNER && SPAWNER_MOBS[(c >> 16) & 7] === "silverfish") spawner = true;
  }
  check("phòng cổng có lồng sinh mọt đá", spawner);
  const chestsOk = h.chests.filter(([x, y, z]) => (at(x, y, z) & 0xffff) === B.CHEST).length;
  check("rương đặt đúng chỗ kế hoạch (hành lang rương, kho, thư viện)", chestsOk >= h.chests.length - 1 && h.chests.length >= 6, `${chestsOk}/${h.chests.length}`);
  const n: Record<number, number> = {};
  for (const d of chunks.values()) for (const id of d) if (id === B.STONE_BRICKS || id === B.MOSSY_STONE_BRICKS || id === B.CRACKED_STONE_BRICKS || id === B.INFESTED_STONE_BRICKS) n[id] = (n[id] ?? 0) + 1;
  const tot = Object.values(n).reduce((a, b) => a + b, 0), f = (id: number): number => (n[id] ?? 0) / tot;
  check("gạch vách: thường ~45%, rêu ~30%, nứt ~20%, nhiễm mọt ~5%",
    Math.abs(f(B.MOSSY_STONE_BRICKS) - 0.3) < 0.05 && Math.abs(f(B.CRACKED_STONE_BRICKS) - 0.2) < 0.05 && Math.abs(f(B.INFESTED_STONE_BRICKS) - 0.05) < 0.02,
    [B.STONE_BRICKS, B.MOSSY_STONE_BRICKS, B.CRACKED_STONE_BRICKS, B.INFESTED_STONE_BRICKS].map((id) => Math.round(f(id) * 100) + "%").join(" "));
  let lib = 0, web = 0;
  for (const d of chunks.values()) for (const id of d) (id === B.BOOKSHELF && lib++, id === B.COBWEB && web++);
  check("thư viện: giá sách + mạng nhện", lib > 150 && web > 5, `${lib} giá, ${web} mạng nhện`);
  const [kx, kz] = [h.pieces[0]!.box.x0 >> 4, h.pieces[0]!.box.z0 >> 4];
  check("chunk sinh lại y hệt (pháo đài vắt qua chunk vẫn liền)", new ChunkGenerator(SEED).generate(kx, kz).data.every((v, i) => v === chunks.get(`${kx},${kz}`)![i]));
}

// ---------- đồ, công thức, khối ----------
{
  const keys = ["stronghold_corridor", "stronghold_crossing", "stronghold_library"];
  check("bảng đồ 3 loại rương pháo đài, mọi món đều có trong game",
    keys.every((k) => STRUCTURE_LOOT[k]?.ENTRIES.every((e) => !!itemDef(e.item))), keys.filter((k) => !STRUCTURE_LOOT[k]).join(","));
  check("chế mắt ender: ngọc hư không + bột quỷ lửa", matchGrid(["ender_pearl", "blaze_powder", null, null, null, null, null, null, null], 3)?.out.item === "ender_eye");
  check("khung cổng End, cổng End không phá được; khung sáng 1, cổng sáng 15; gạch nhiễm mọt không rơi gì",
    BLOCKS[B.END_PORTAL_FRAME]!.hardness === Infinity && BLOCKS[B.END_PORTAL]!.hardness === Infinity && BLOCKS[B.END_PORTAL_FRAME]!.lightEmit === 1 &&
    BLOCKS[B.END_PORTAL]!.lightEmit === 15 && BLOCKS[B.INFESTED_STONE_BRICKS]!.drops.length === 0);
  const ring = new Map<string, number>();
  for (const [a, b] of FRAME_RING) ring.set(`${10 + a},${20 + b}`, B.END_PORTAL_FRAME | (4 << 16));
  const get = (x: number, _y: number, z: number): number => ring.get(`${x},${z}`) ?? 0;
  const done = completedPortal(get, 12, 5, 20);
  ring.set("10,18", B.END_PORTAL_FRAME);
  check("đủ 12 khung có mắt → tâm lòng cổng; thiếu 1 mắt → chưa", done?.x === 10 && done.z === 20 && completedPortal(get, 12, 5, 20) === null);
}

// ---------- mắt ender bay ----------
{
  const pos = { x: 0, y: 70, z: 0 }, e = eyeLaunch(0, 70, 0, 1000, 0, true);
  let maxY = 70, steps = 0;
  while (!eyeStep(pos, e)) (maxY = Math.max(maxY, pos.y), steps++);
  const near = { x: 0, y: 70, z: 0 }, e2 = eyeLaunch(0, 70, 0, 5, 0, true);
  for (let i = 0; i < 60; i++) eyeStep(near, e2);
  check("mắt ender ở xa: bay chếch lên về phía pháo đài, ~4 giây (80 tick)", steps === 80 && pos.x > 3 && Math.abs(pos.z) < 0.01 && maxY > 72, `x ${pos.x.toFixed(1)}, y tối đa ${maxY.toFixed(1)}`);
  check("mắt ender ở gần (< 12 block): bay xuống", near.y < 69 && near.x > 0, `y ${near.y.toFixed(1)}`);
}

// ---------- trên server ----------
const game = new Game({ seed: "kiemtra-11a", port: 0, spawn: "fixed", debug: true, world: "a", admins: [], adminAll: true, dataDir: null });
game.life.spawning = false;
const conn = fakeConn();
game.message(conn.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
const p = game.online()[0]!, X = Math.floor(game.spawn.x) + 40, Z = Math.floor(game.spawn.z), Y = 100;
const set = (x: number, y: number, z: number, id: number, meta = 0): void => void game.w.setCell(x, y, z, id, meta);
const stand = (): void => {
  standAt(p, X + 0.5, Y, Z + 0.5);
  Object.assign(p.state, { health: 20, dead: false, hunger: 20 });
};
const ticks = (k: number): void => {
  for (let i = 0; i < k; i++) (stand(), game.tick());
};
stand();
ticks(90);
for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) set(X + dx, Y - 1, Z + dz, B.STONE);
ticks(5);
const use = (hit: { x: number; y: number; z: number } | null): void =>
  game.message(conn.conn, JSON.stringify({ t: "use", hit: hit ? { ...hit, nx: 0, ny: 1, nz: 0 } : null, src: null, sneaking: false, yaw: 0 }));
const hold = (item: string, count = 1): void => void (p.inv.main[p.inv.selected] = stack(item, count));
const realm = game.realmOf(p);

// ném mắt ender
hold("ender_eye", 2);
use(null);
const eye = realm.archery.list.find((a) => a.kind === "eye");
const target = strongholdsOf(sampler).nearest(p.x, p.z)!;
ticks(40);
const toward = eye ? (eye.x - X) * (target.x - X) + (eye.z - Z) * (target.z - Z) > 0 : false;
check("ném mắt ender: mất 1 mắt, mắt bay về phía pháo đài gần nhất", !!eye && p.inv.held?.count === 1 && toward, eye ? `(${eye.x.toFixed(1)}, ${eye.y.toFixed(1)}, ${eye.z.toFixed(1)})` : "không có mắt");
const before = realm.items.list.length;
ticks(45);
const dropped = realm.items.list.length > before, broke = conn.msgs.some((m) => m.t === "fx" && m.kind === "portal");
check("bay xong (~4 giây): rơi thành vật phẩm hoặc vỡ", !realm.archery.list.some((a) => a.kind === "eye") && (dropped || broke));

// khung cổng End
const cx = X + 4, cz = Z + 4;
FRAME_RING.forEach(([a, b], i) => set(cx + a, Y, cz + b, B.END_PORTAL_FRAME, i === 0 ? 0 : 4));
ticks(2);
hold("dirt");
use({ x: cx + FRAME_RING[0]![0], y: Y, z: cz + FRAME_RING[0]![1] });
check("chuột phải khung bằng thứ khác: không có mắt", (game.w.getCell(cx + FRAME_RING[0]![0], Y, cz + FRAME_RING[0]![1]) >> 16 & 4) === 0);
set(cx + FRAME_RING[1]![0], Y, cz + FRAME_RING[1]![1], B.END_PORTAL_FRAME, 0); // còn 2 khung trống
hold("ender_eye", 5);
use({ x: cx + FRAME_RING[0]![0], y: Y, z: cz + FRAME_RING[0]![1] });
ticks(1);
check("đặt mắt vào khung (11/12): khung có mắt, mất 1 mắt, cổng chưa mở",
  (game.w.getCell(cx + FRAME_RING[0]![0], Y, cz + FRAME_RING[0]![1]) >> 16 & 4) === 4 && p.inv.held?.count === 4 && (game.w.getCell(cx, Y, cz) & 0xffff) !== B.END_PORTAL);
use({ x: cx + FRAME_RING[1]![0], y: Y, z: cz + FRAME_RING[1]![1] });
ticks(1);
let lit = 0;
for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if ((game.w.getCell(cx + dx, Y, cz + dz) & 0xffff) === B.END_PORTAL) lit++;
check("đủ 12 mắt: lòng 3 × 3 thành cổng End, báo cả server", lit === 9 && conn.msgs.some((m) => m.t === "chat" && "key" in m && m.key === "endPortalOpen"), `${lit}`);
check("người đứng trong cổng chạm khối cổng End", inEndPortal((x, y, z) => game.w.getCell(x, y, z), cx + 0.5, Y + 0.4, cz + 0.5, 0.6));
standAt(p, cx + 0.5, Y + 0.4, cz + 0.5);
game.tick();
check("bước vào cổng End: sang Cõi Hư Không (11b), đứng trên bệ obsidian", p.dim === DIM.END && Math.floor(p.x) === 100 && (game.realms[DIM.END]!.w.getCell(100, Math.floor(p.y) - 1, 0) & 0xffff) === B.OBSIDIAN, `${p.dim} ${p.x} ${p.y}`);
game.portals.transfer(p, DIM.OVERWORLD, { x: cx + 3.5, y: Y + 1, z: cz + 3.5 });

// gạch nhiễm mọt
const nMobs = realm.life.mobs.list.filter((m) => m.def.key === "silverfish").length;
realm.actions.onBroken(p, B.INFESTED_STONE_BRICKS, X + 2, Y, Z + 2);
check("phá gạch đá nhiễm mọt: mọt đá chui ra", realm.life.mobs.list.filter((m) => m.def.key === "silverfish").length === nMobs + 1);

// /locate, rương
game.message(conn.conn, JSON.stringify({ t: "chat", text: "/locate stronghold" }));
const msg = [...conn.msgs].reverse().find((m) => m.t === "chat" && "key" in m && m.key === "locateFound");
const args = msg && "args" in msg ? msg.args ?? [] : [];
check("/locate stronghold: báo góc chunk pháo đài gần nhất", args[0] === "place:stronghold" && Number(args[1]) === target.x && Number(args[3]) === target.z, args.join(" "));
const h0 = strongholdsOf(sampler).at(0)!, [chx, chy, chz, key] = h0.chests[0]!;
check("rương pháo đài lấy đồ theo bảng của nó", realm.entities.lootAt(chx, chy, chz) === STRUCTURE_LOOT[key], key);
