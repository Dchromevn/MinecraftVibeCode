// Kiểm tra Giai đoạn 11b: Cõi Hư Không — địa hình đảo, biome, cột obsidian, bệ cổng thoát, bệ tới nơi, cây chorus (luật đỡ, mọc, đổ),
// đồ / công thức, đi qua cổng End, khoảng không, giường nổ, chỉ sinh kẻ hư không, quả chorus, lưu / nạp lại cả ba cõi.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  B, BLOCKS, CHORUS_DEAD, DIM, EB, END, EndGenerator, NET, blockIndex, breakAt, chorusFlowerSurvives, chorusFlowerTick, chorusPlantSurvives,
  createItemEntity, endSpikes, matchGrid, mulberry32, seedFromString, smeltResult, stack, type ChunkData,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { check } from "./harness.js";
import { fakeConn, frame, inputPacket, standAt } from "./netHelpers.js";

const SEED = seedFromString("kiemtra-11b"), gen = new EndGenerator(SEED), t = gen.terrain;

// ---------- địa hình, biome ----------
{
  const top = t.surfaceY(0, 0), bottom = (() => { for (let y = 0; y < 128; y++) if (t.solidAt(0, y, 0)) return y; return -1; })();
  check("đảo chính quanh gốc: mặt ~y 30–45, đáy trên y 0 (cả cõi hạ 24 block)", top >= 30 && top <= 45 && bottom > 0 && bottom < 20, `đáy ${bottom}, mặt ${top}`);
  let far = 0;
  for (let a = 0; a < 16; a++) if (t.surfaceY(Math.round(Math.cos(a) * 200), Math.round(Math.sin(a) * 200)) >= 0) far++;
  check("khoảng trống quanh đảo chính (cách gốc 200 block không có đá)", far === 0, `${far}`);
  const seen = new Set<number>();
  for (let x = 1000; x < 3000; x += 37) for (let z = -1000; z < 1000; z += 41) seen.add(t.biomeAt(x, z));
  check("ngoài 1000 block có đủ 4 biome quần đảo; gần gốc là the_end",
    [EB.HIGHLANDS, EB.MIDLANDS, EB.BARRENS, EB.SMALL_ISLANDS].every((b) => seen.has(b)) && t.biomeAt(500, 300) === EB.THE_END, [...seen].join(","));
  let land = 0, n = 0;
  for (let x = 1000; x < 1600; x += 8) for (let z = 0; z < 600; z += 8, n++) if (t.surfaceY(x, z, 63) >= 0) land++;
  check("quần đảo vô tận: có đảo lớn xen khoảng trống", land / n > 0.2 && land / n < 0.95, (land / n).toFixed(2));
}

// ---------- chunk: cột obsidian, bệ cổng thoát, bệ tới nơi ----------
const chunks = new Map<string, ChunkData>();
const chunkOf = (cx: number, cz: number): ChunkData => {
  const k = `${cx},${cz}`;
  let c = chunks.get(k);
  if (!c) chunks.set(k, (c = gen.generate(cx, cz)));
  return c;
};
const idAt = (x: number, y: number, z: number): number => (y < 0 || y > 127 ? B.AIR : chunkOf(x >> 4, z >> 4).data[blockIndex(x & 15, y, z & 15)]!);
{
  const spikes = endSpikes(SEED), want = [[42, 0], [33, 24], [12, 39], [-13, 39], [-34, 24], [-42, -1], [-34, -25], [-13, -40], [12, -40], [33, -25]];
  check("10 cột obsidian đúng vị trí wiki", want.every(([x, z], i) => spikes[i]!.x === x && spikes[i]!.z === z), spikes.map((s) => `${s.x},${s.z}`).join(" "));
  check("10 kiểu cột: bán kính 2–5, đỉnh y 52–79 (MC 76–103 − 24), 2 cột có lồng",
    new Set(spikes.map((s) => s.top)).size === 10 && Math.min(...spikes.map((s) => s.top)) === 52 && Math.max(...spikes.map((s) => s.top)) === 79 &&
    spikes.filter((s) => s.guarded).length === 2 && spikes.every((s) => s.r >= 2 && s.r <= 5));
  let bad = "";
  for (const s of spikes) {
    if (idAt(s.x, 5, s.z) !== B.OBSIDIAN || idAt(s.x, s.top - 1, s.z) !== B.OBSIDIAN) bad += ` thân ${s.x},${s.z}`;
    if (idAt(s.x, s.top, s.z) !== B.BEDROCK || idAt(s.x, s.top + 1, s.z) !== B.FIRE) bad += ` đỉnh ${s.x},${s.z}`;
    let bars = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy <= 3; dy++) if (idAt(s.x + dx, s.top + dy, s.z + dz) === B.IRON_BARS) bars++;
    if (bars !== (s.guarded ? 73 : 0)) bad += ` lồng ${s.x},${s.z}=${bars}`;
  }
  check("cột: obsidian từ đáy tới đỉnh, đá nền + lửa trên đỉnh, lồng 73 song sắt ở 2 cột", bad === "", bad);
  const y = gen.podiumLayer();
  let rim = 0, torches = 0;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (idAt(dx, y, dz) === B.BEDROCK && dx * dx + dz * dz >= 6.25) rim++;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (idAt(dx!, y + 2, dz!) === B.TORCH) torches++;
  check("bệ cổng thoát ở gốc: vành đá nền, lòng trống, cột đá nền cao 4, 4 đuốc",
    rim >= 12 && idAt(1, y, 1) === B.AIR && [0, 1, 2, 3].every((i) => idAt(0, y + i, 0) === B.BEDROCK) && torches === 4 && idAt(1, y - 1, 1) === B.BEDROCK, `y ${y}, vành ${rim}, đuốc ${torches}`);
  const py = END.PLATFORM.Y - END.Y_SHIFT;
  let ob = 0;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (idAt(100 + dx, py - 1, dz) === B.OBSIDIAN && idAt(100 + dx, py, dz) === B.AIR) ob++;
  check("bệ tới nơi: obsidian 5 × 5 ở y 24 (MC 48), trống phía trên", ob === 25, `${ob}`);
  check("sinh chunk y hệt theo seed", JSON.stringify(Array.from(new EndGenerator(SEED).generate(2, -3).data)) === JSON.stringify(Array.from(chunkOf(2, -3).data)));
}

// ---------- cây chorus khi sinh thế giới: vắt qua chunk vẫn liền, mọi khúc đều đứng được ----------
{
  let found: [number, number] | null = null;
  for (let x = 1000; x < 4000 && !found; x += 48) for (let z = -800; z < 800 && !found; z += 48) if (t.biomeAt(x, z) === EB.HIGHLANDS) found = [x >> 4, z >> 4];
  let plants = 0, flowers = 0, bad = 0, cross = 0;
  const [cx0, cz0] = found ?? [100, 0];
  for (let cx = cx0 - 2; cx <= cx0 + 2; cx++)
    for (let cz = cz0 - 2; cz <= cz0 + 2; cz++)
      for (let i = 0; i < 16 * 16 * 128; i++) {
        const id = chunkOf(cx, cz).data[i]!, x = cx * 16 + (i & 15), z = cz * 16 + ((i >> 4) & 15), y = i >> 8;
        if (id !== B.CHORUS_PLANT && id !== B.CHORUS_FLOWER) continue;
        if (cx === cx0 - 2 || cx === cx0 + 2 || cz === cz0 - 2 || cz === cz0 + 2) continue; // rìa: cây có thể vắt ra ngoài vùng xét
        if (id === B.CHORUS_PLANT) plants++;
        else flowers++;
        if ((x & 15) === 0 || (x & 15) === 15 || (z & 15) === 0 || (z & 15) === 15) cross++;
        if (!(id === B.CHORUS_PLANT ? chorusPlantSurvives(idAt, x, y, z) : chorusFlowerSurvives(idAt, x, y, z))) bad++;
      }
  check("rừng chorus ở highlands: có cây, hoa tàn ở ngọn; mọi khúc đều đứng được (cả khúc nằm ở mép chunk)", plants > 50 && flowers > 3 && bad === 0 && cross > 0,
    `cây ${plants}, hoa ${flowers}, sai ${bad}, ở mép ${cross}`);
}

// ---------- luật cây chorus ----------
{
  const w = new Map<string, number>(), k = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  const acc = { getCell: (x: number, y: number, z: number) => w.get(k(x, y, z)) ?? 0, setCell: (x: number, y: number, z: number, id: number, m: number) => void w.set(k(x, y, z), id | (m << 16)) };
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) acc.setCell(x, 0, z, B.END_STONE, 0);
  for (let y = 1; y <= 4; y++) acc.setCell(0, y, 0, B.CHORUS_PLANT, 0);
  acc.setCell(1, 4, 0, B.CHORUS_PLANT, 0);
  acc.setCell(1, 5, 0, B.CHORUS_FLOWER, CHORUS_DEAD);
  const drops = breakAt(acc, 0, 1, 0, () => undefined);
  const left = [...w.values()].filter((c) => (c & 0xffff) === B.CHORUS_PLANT || (c & 0xffff) === B.CHORUS_FLOWER).length;
  check("chặt khúc dưới cùng: cả cây đổ (6 khúc rơi ra)", left === 0 && drops.length === 6, `còn ${left}, rơi ${drops.length}`);
  const plantDrop = BLOCKS[B.CHORUS_PLANT]!.drops[0]!;
  check("khúc cây rơi 0–1 quả chorus (50%); cứng 0.4, rìu", plantDrop.item === "chorus_fruit" && plantDrop.chance === 0.5 && BLOCKS[B.CHORUS_PLANT]!.hardness === 0.4 && BLOCKS[B.CHORUS_PLANT]!.tool === "axe");
  w.clear();
  for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) acc.setCell(x, 0, z, B.END_STONE, 0);
  acc.setCell(0, 1, 0, B.CHORUS_FLOWER, 0);
  const rng = mulberry32(7), cw = { idAt: (x: number, y: number, z: number) => acc.getCell(x, y, z) & 0xffff, set: acc.setCell, maxY: 128 };
  for (let i = 0; i < 400; i++) for (const [key, c] of [...w]) if ((c & 0xffff) === B.CHORUS_FLOWER) { const [x, y, z] = key.split(",").map(Number); chorusFlowerTick(cw, x!, y!, z!, c >> 16, rng); }
  const cells = [...w.values()].map((c) => c & 0xffff);
  check("trồng hoa chorus trên đá End: mọc thành cây (nhiều khúc), cuối cùng hoa tàn hết",
    cells.filter((c) => c === B.CHORUS_PLANT).length >= 4 && [...w.values()].every((c) => (c & 0xffff) !== B.CHORUS_FLOWER || c >> 16 === CHORUS_DEAD),
    `${cells.filter((c) => c === B.CHORUS_PLANT).length} khúc`);
  check("hoa chorus chỉ đứng trên đá End / cây chorus", !chorusFlowerSurvives((x, y) => (y === 0 ? B.DIRT : 0), 0, 1, 0) && chorusFlowerSurvives((x, y) => (y === 0 ? B.END_STONE : 0), 0, 1, 0));
}

// ---------- đồ, công thức ----------
{
  const r = matchGrid(["end_stone", "end_stone", "end_stone", "end_stone"], 2);
  check("2 × 2 đá End → 4 gạch đá End; nung quả chorus → quả chorus nổ", r?.out.item === "end_stone_bricks" && r.out.count === 4 && smeltResult("chorus_fruit") === "popped_chorus_fruit");
}

// ---------- trên server ----------
const game = new Game({ seed: "kiemtra-11b", port: 0, spawn: "fixed", debug: true, world: "e", admins: [], adminAll: true, dataDir: null });
for (const r of game.realms) r.life.spawning = false;
const conn = fakeConn();
game.message(conn.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
const p = game.online()[0]!, end = game.realms[DIM.END]!;
let seq = 1;
{
  const X = Math.floor(game.spawn.x) + 30, Z = Math.floor(game.spawn.z), Y = 100;
  for (let i = 0; i < 60; i++) (standAt(p, X + 0.5, Y + 3, Z + 3.5), game.tick()); // tải chunk quanh đó
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) game.w.setCell(X + dx, Y - 1, Z + dz, B.END_PORTAL, 0);
  standAt(p, X + 0.5, Y - 0.6, Z + 0.5);
  game.tick();
  const dimMsg = conn.msgs.find((m) => m.t === "dim");
  check("bước vào cổng End: sang Cõi Hư Không ngay, đứng giữa bệ obsidian (100, 25, 0) quay mặt về tây",
    p.dim === DIM.END && Math.floor(p.x) === 100 && Math.floor(p.y) === 24 + 1 && end.w.getCell(100, 24, 0) === B.OBSIDIAN && !!dimMsg && dimMsg.t === "dim" && Math.abs((dimMsg.yaw ?? 0) - Math.PI / 2) < 1e-6,
    `${p.dim} ${p.x} ${p.y} ${p.z}`);
  end.w.setCell(101, 25, 1, B.END_STONE, 0); // có người xây lên bệ
  game.portals.transfer(p, DIM.OVERWORLD, { x: X + 0.5, y: Y + 2, z: Z + 3.5 });
  const items0 = end.items.list.length;
  standAt(p, X + 0.5, Y - 0.6, Z + 0.5);
  game.tick();
  check("vào lại: bệ dựng lại, khối chắn rơi thành vật phẩm", p.dim === DIM.END && end.w.getCell(101, 25, 1) === B.AIR && end.items.list.length > items0);
}
{
  game.message(conn.conn, JSON.stringify({ t: "chat", text: "/locate village" }));
  check("/locate ở Cõi Hư Không: báo chưa có công trình", conn.msgs.some((m) => m.t === "chat" && "key" in m && m.key === "locateEnd"));
  const cnt = 3;
  p.inv.main[p.inv.selected] = stack("ender_eye", cnt);
  game.message(conn.conn, JSON.stringify({ t: "use", hit: null, src: null, sneaking: false, yaw: 0 }));
  game.tick();
  check("mắt ender không ném được ở Cõi Hư Không", p.inv.held?.count === cnt && !end.archery.list.some((a) => a.kind === "eye"));
  check("cổng Vực Lửa không châm được ở Cõi Hư Không", end.actions.onIgnite(100, 26, 0) === false);
}
{ // quả chorus
  standAt(p, 100.5, 25, 0.5);
  p.inv.main[p.inv.selected] = stack("chorus_fruit", 2);
  p.state.hunger = 10;
  const x0 = p.x, z0 = p.z;
  game.message(conn.conn, inputPacket((seq = p.lastSeq + 1), [frame({ eat: true })]));
  const moved = Math.hypot(p.x - x0, p.z - z0);
  check("ăn quả chorus: +4 đói, dịch chuyển ≤ 8 block (ngang) tới chỗ có sàn", p.state.hunger === 14 && p.inv.held?.count === 1 && moved > 0 && Math.abs(p.x - x0) <= 8 && Math.abs(p.z - z0) <= 8 &&
    conn.msgs.some((m) => m.t === "tp"), `dời ${moved.toFixed(1)}`);
  game.message(conn.conn, inputPacket(++seq, [frame({ eat: true })]));
  check("ăn tiếp ngay: phải chờ 1 giây", p.inv.held?.count === 1);
}
{ // giường nổ
  standAt(p, 100.5, 25, 0.5);
  end.w.setCell(98, 25, 0, B.BED, 0);
  conn.msgs.length = 0;
  end.actions.onBed(p, 98, 25, 0, B.BED);
  game.tick();
  check("dùng giường ở Cõi Hư Không: nổ (giường mất, có vụ nổ)", end.w.getCell(98, 25, 0) !== B.BED && conn.msgs.some((m) => m.t === "fx" && m.kind === "boom"));
}
{ // khoảng không
  Object.assign(p.state, { health: 20, dead: false, invulnS: 0 });
  p.deathHandled = false;
  end.items.list.push(createItemEntity(stack("dirt"), 100.5, END.VOID_Y - 5, 0.5, 0, 0, 0, 0));
  standAt(p, 100.5, END.VOID_Y - 2, 0.5);
  for (let i = 0; i < 6; i++) game.tick();
  check("rơi xuống dưới y −64: mất máu tới chết (thông báo rơi khỏi thế giới)", p.state.dead && conn.msgs.some((m) => m.t === "chat" && "key" in m && m.key === "dieVoid"));
  check("vật phẩm rơi vào khoảng không: mất", !end.items.list.some((e) => e.y < END.VOID_Y));
  game.message(conn.conn, inputPacket(++seq, [frame({ respawn: true })]));
  check("hồi sinh ở thế giới chính", p.dim === DIM.OVERWORLD && !p.state.dead);
}
{ // chỉ kẻ hư không
  game.portals.toEnd(p);
  standAt(p, 0.5, gen.podiumLayer() + 1, 6.5);
  end.life.spawning = true;
  for (let i = 0; i < 400; i++) (standAt(p, 0.5, gen.podiumLayer() + 1, 6.5), Object.assign(p.state, { health: 20, dead: false }), game.tick());
  const keys = new Set(end.life.mobs.list.filter((m) => !m.def.special).map((m) => m.def.key)); // (11c1) rồng + tinh thể của trận đánh: tính riêng
  check("Cõi Hư Không: kẻ hư không sinh ra, không có loài nào khác", keys.has("enderman") && keys.size === 1, [...keys].join(","));
  end.life.spawning = false;
}

// ---------- lưu / nạp lại cả ba cõi ----------
{
  const dir = mkdtempSync(join(tmpdir(), "vx11b-"));
  try {
    const cfg = { seed: "kiemtra-11b", port: 0, spawn: "fixed" as const, debug: true, world: "e", admins: [], adminAll: true, dataDir: dir };
    const g1 = new Game(cfg), c1 = fakeConn();
    g1.message(c1.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
    const p1 = g1.online()[0]!;
    const put = (w: (typeof g1)["w"], x: number, y: number, z: number, id: number): void => void (w.cellLoading(x, y, z), w.setCell(x, y, z, id, 0));
    put(g1.realms[DIM.END]!.w, 95, 30, 5, B.END_STONE_BRICKS);
    put(g1.realms[DIM.NETHER]!.w, 0, 70, 0, B.GLOWSTONE);
    put(g1.w, Math.floor(g1.spawn.x), 120, Math.floor(g1.spawn.z), B.GOLD_BLOCK);
    g1.portals.toEnd(p1);
    g1.saveAll();
    g1.disconnect(c1.conn);
    const g2 = new Game(cfg), c2 = fakeConn();
    g2.message(c2.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
    const p2 = g2.online()[0]!;
    check("khởi động lại: block đã đặt còn ở cả ba cõi; thoát ở Cõi Hư Không thì vào lại vẫn ở đó",
      g2.realms[DIM.END]!.w.cellLoading(95, 30, 5) === B.END_STONE_BRICKS && g2.realms[DIM.NETHER]!.w.cellLoading(0, 70, 0) === B.GLOWSTONE &&
      g2.w.cellLoading(Math.floor(g2.spawn.x), 120, Math.floor(g2.spawn.z)) === B.GOLD_BLOCK && p2.dim === DIM.END);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
