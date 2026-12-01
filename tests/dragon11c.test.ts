// Kiểm tra Giai đoạn 11c1: rồng hư không + tinh thể ender — sinh rồng và tinh thể khi vào cõi, bay vòng, hồi máu từ tinh thể, luật nhận
// sát thương (đầu / thân, miễn lửa / rơi), tinh thể nổ khi bị đánh, đậu → gầm → phun hơi thở, đám hơi gây sát thương bỏ qua giáp, cầu
// lửa rồng, hất cánh, phá block khi bay xuyên, chết → XP + cổng thoát + trứng, cổng thoát về thế giới chính, trứng rồng, tinh thể ender
// (đặt, công thức), hộp nhận đòn nhiều phần, lưu / nạp.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  B, DIM, DRAGON, DRAGON_EXTRA, NET, XP, endSpikes, matchGrid, mobDef, mobRay, seedFromString, stack, dragonParts,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { setPhase } from "../server/src/dragon/dragonAI.js";
import type { Mob } from "../server/src/mobs/mob.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const SEED_TEXT = "kiemtra-11c", SEED = seedFromString(SEED_TEXT);
const cfg = { seed: SEED_TEXT, port: 0, spawn: "fixed" as const, debug: true, world: "e", admins: [], adminAll: true, dataDir: null };

// ---------- hộp nhận đòn nhiều phần ----------
{
  const def = mobDef("ender_dragon");
  const head = mobRay(def, 0, 50, 0, 1, 0, 0, 0, [0, 52, -20], [0, 0, 1]); // rồng nhìn về −Z: bắn từ phía trước vào (đầu ở y + 1.5..2.5)
  const side = mobRay(def, 0, 50, 0, 1, 0, 0, 0, [-20, 51, 0.5], [1, 0, 0]);
  const miss = mobRay(def, 0, 50, 0, 1, 0, 0, 0, [-20, 58, 0.5], [1, 0, 0]); // trên lưng 8 block: hộp to 16 × 8 nhưng các phần thấp hơn
  const parts = dragonParts(0, 50, 0, 0, 0);
  check("rồng: 8 phần (đầu 1 × 1 ở trước 6.5 block, cao ngang đầu vẽ, 2 cánh lệch 4.5, 3 khúc đuôi); bắn trúng đầu / thân / trượt trên lưng",
    parts.length === 8 && head?.head === true && side?.head === false && miss === null, JSON.stringify([head, side, miss]));
}

// ---------- công thức ----------
{
  const r = matchGrid(["glass", "glass", "glass", "glass", "ender_eye", "glass", "glass", "ghast_tear", "glass"], 3);
  check("7 kính + mắt ender + nước mắt ma bay → tinh thể ender", r?.out.item === "end_crystal" && r.out.count === 1);
}

const game = new Game(cfg);
for (const r of game.realms) r.life.spawning = false;
const conn = fakeConn();
game.message(conn.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
const p = game.online()[0]!, end = game.realms[DIM.END]!, fight = end.fight!, mobs = end.life.mobs;
game.portals.toEnd(p);
const top = fight.podiumTop(), spikes = endSpikes(SEED);
let gy = top.y; // mặt đá End ở (0, 20)
for (let y = 80; y > 0; y--) if (end.w.cellLoading(0, y, 20) !== B.AIR) { gy = y + 1; break; }
let at = { x: 0.5, y: gy, z: 20.5 };
const run = (n: number, each?: (i: number) => boolean | void): number => {
  for (let i = 0; i < n; i++) {
    standAt(p, at.x, at.y, at.z);
    Object.assign(p.state, { health: 20, dead: false });
    p.deathHandled = false;
    game.tick();
    if (each?.(i)) return i;
  }
  return n;
};
const dragon = (): Mob | undefined => mobs.list.find((m) => m.def.key === "ender_dragon" && !m.dead);
const crystals = (): Mob[] => mobs.list.filter((m) => m.def.key === "end_crystal" && !m.dead);

// ---------- sinh rồng, tinh thể, bay ----------
run(60);
{
  const d = dragon(), cs = crystals();
  check("vào Cõi Hư Không 1 giây: rồng sinh (máu 200), 10 tinh thể trên đỉnh 10 cột (có đế)",
    !!d && d.health === 200 && fight.started && cs.length === 10 && cs.every((c) => c.variant === 1 && spikes.some((s) => c.x === s.x + 0.5 && c.y === s.top + 1 && c.z === s.z + 0.5)),
    `${cs.length} tinh thể`);
  check("tinh thể giữ lửa dưới chân (đỉnh cột: đá nền + lửa)", spikes.every((s) => end.w.getCell(s.x, s.top, s.z) === B.BEDROCK && end.w.getCell(s.x, s.top + 1, s.z) === B.FIRE));
}
{
  const d = dragon()!, ai = end.dragons.ai(d);
  setPhase(ai, "hold");
  let path = 0, maxR = 0, minY = 999, maxY = 0, beam = false, healed = false, px = d.x, pz = d.z;
  d.health = 150;
  run(1200, () => {
    const m = dragon()!;
    if (end.dragons.ai(m).phase !== "hold") setPhase(end.dragons.ai(m), "hold"); // chỉ xét bay vòng
    path += Math.hypot(m.x - px, m.z - pz);
    px = m.x;
    pz = m.z;
    maxR = Math.max(maxR, Math.hypot(m.x, m.z));
    minY = Math.min(minY, m.y);
    maxY = Math.max(maxY, m.y);
    beam ||= crystals().some((c) => (c.spec & 1) !== 0);
    healed ||= m.health > 150;
  });
  check("bay vòng quanh các cột (vòng 60 block): đi xa, không rời đảo", path > 300 && maxR < 110 && minY > 20 && maxY < 125, `quãng ${path.toFixed(0)}, xa nhất ${maxR.toFixed(0)}, y ${minY.toFixed(0)}–${maxY.toFixed(0)}`);
  check("tinh thể gần chiếu tia hồi máu cho rồng (1 máu / 0.5 giây)", beam && healed, `${dragon()!.health}`);
}

// ---------- luật nhận sát thương ----------
{
  const d = dragon()!;
  const hit = (amount: number, src: Parameters<typeof mobs.hurt>[2], o: Parameters<typeof mobs.hurt>[3] = {}): number => {
    d.invulnS = 0;
    const h = d.health;
    mobs.hurt(d, amount, src, o);
    return h - d.health;
  };
  d.health = 200;
  const body = hit(20, "player", { by: p }), head = hit(20, "player", { by: p, head: true }), fire = hit(8, "fire"), fall = hit(8, "fall"), magic = hit(6, "magic");
  check("đánh thân: sát thương / 4 + 1; trúng đầu: đủ; lửa / rơi / phép không phải của người chơi: không mất máu",
    body === 6 && head === 20 && fire === 0 && fall === 0 && magic === 0, `${body} ${head} ${fire} ${fall} ${magic}`);
  const c = crystals()[0]!, ai = end.dragons.ai(d);
  setPhase(ai, "hold");
  ai.crystal = c;
  d.health = 100;
  d.invulnS = 0;
  conn.msgs.length = 0;
  mobs.hurt(c, 1, "player", { by: p });
  check("đánh tinh thể: nổ sức 6, rồng đang được nó hồi mất 10 máu, rồng lao về phía người phá",
    c.dead && conn.msgs.some((m) => m.t === "fx" && m.kind === "boom" && m.n === 6) && d.health <= 90 && ai.phase === "strafe" && ai.victim === p, `${d.health} ${ai.phase}`);
  const c2 = crystals()[0]!, before = conn.msgs.filter((m) => m.t === "fx" && m.kind === "boom").length;
  mobs.hurt(c2, 5, "explosion");
  check("tinh thể trúng vụ nổ khác: biến mất, không nổ", c2.dead && conn.msgs.filter((m) => m.t === "fx" && m.kind === "boom").length === before);
}

// ---------- hạ cánh, đậu, gầm, phun hơi thở ----------
{
  const d = dragon()!, ai = end.dragons.ai(d);
  setPhase(ai, "approach");
  at = { x: 0.5, y: gy, z: 12.5 }; // trong 20 block quanh bệ
  const t = run(2400, () => ai.phase === "scan");
  check("hạ cánh: bay về bệ cổng thoát rồi đậu trên đỉnh cột giữa", ai.phase === "scan" && Math.abs(d.x - 0.5) < 0.01 && d.y === top.y && (d.spec & DRAGON_EXTRA.SITTING) !== 0, `${t} tick`);
  const t2 = run(200, () => ai.phase === "flame" && ai.t > DRAGON.FLAME_START);
  check("thấy người trong 20 block: gầm 2 giây rồi phun hơi thở (đám hơi bán kính 5 trước đầu)",
    ai.phase === "flame" && end.clouds.list.some((c) => c.breath && c.r === 5), `${t2} tick, ${end.clouds.list.length} đám`);
  d.invulnS = 0;
  const h = d.health;
  mobs.hurt(d, 9, "arrow", { by: p });
  check("đang đậu: tên không gây sát thương", d.health === h);
  for (let i = 0; i < 6; i++) (d.invulnS = 0), mobs.hurt(d, 10, "player", { by: p, head: true });
  check("đánh dồn > 50 máu khi đậu: cất cánh", ai.phase === "takeoff" || ai.phase === "hold", ai.phase);
  // phá block khi bay xuyên: đặt đá + obsidian vào chỗ thân rồng
  setPhase(ai, "scan");
  run(1);
  const body = dragonParts(d.x, d.y, d.z, d.yaw, -1).find((q) => q.name === "body")!.box, bx = Math.floor((body[0]! + body[3]!) / 2), bz = Math.floor((body[2]! + body[5]!) / 2);
  end.w.setCell(bx, d.y + 1, bz, B.STONE, 0);
  end.w.setCell(bx + 1, d.y + 1, bz, B.OBSIDIAN, 0);
  run(1);
  check("rồng bay xuyên: phá đá, không phá obsidian", end.w.getCell(bx, d.y + 1, bz) === B.AIR && end.w.getCell(bx + 1, d.y + 1, bz) === B.OBSIDIAN);
  end.w.setCell(bx + 1, d.y + 1, bz, B.AIR, 0);
}

// ---------- đám hơi, cầu lửa rồng, hất cánh ----------
{
  for (const c of [...end.clouds.list]) end.clouds.remove(c);
  ["diamond_helmet", "diamond_chestplate", "diamond_leggings", "diamond_boots"].forEach((k, i) => (p.inv.armor[i] = stack(k)));
  const d = dragon()!;
  Object.assign(d.body, { x: 200, z: 200 }); // rồng ra xa
  end.clouds.add(at.x, at.y, at.z, DRAGON.BREATH_CLOUD, true);
  let lost = 0;
  for (let i = 0; i < 20; i++) (standAt(p, at.x, at.y, at.z), (p.state.health = 20), (p.state.invulnS = 0), end.clouds.tick(), (lost = Math.max(lost, 20 - p.state.health)));
  check("hơi thở: 6 máu mỗi giây, bỏ qua giáp kim cương", lost === 6, `${lost}`);
  for (const c of [...end.clouds.list]) end.clouds.remove(c);
  end.dragons.fireballLanded(at.x + 30, at.y, at.z);
  const fc = end.clouds.list[0]!;
  for (let i = 0; i < 300; i++) end.clouds.tick();
  check("cầu lửa rồng chạm đất: đám hơi bán kính 3 to dần (sau 15 giây ~5), cấp II (12 máu)", Math.abs(fc.r - 5) < 0.05 && fc.level === 2, fc.r.toFixed(2));
  for (const c of [...end.clouds.list]) end.clouds.remove(c);
  const ai = end.dragons.ai(d);
  setPhase(ai, "strafe");
  ai.victim = p;
  Object.assign(d.body, { x: 0.5, y: gy + 20, z: 70 });
  let fired = false;
  run(400, () => (fired ||= end.archery.list.some((a) => a.kind === "dragon_fireball")));
  check("lao bắn: trong 64 block, quay đầu về người chơi thì bắn cầu lửa rồng", fired);
  setPhase(ai, "hold");
  run(1);
  d.sinceHurtS = 5;
  const wing = dragonParts(d.x, d.y, d.z, d.yaw, 0).find((q) => q.name === "wing")!.box;
  at = { x: (wing[0]! + wing[3]!) / 2, y: wing[1]! - 1, z: (wing[2]! + wing[5]!) / 2 };
  let pushed = 0, hurt = 0;
  for (let i = 0; i < 3; i++) {
    Object.assign(d.body, { x: d.x - (end.dragons.ai(d).vx), z: d.z - end.dragons.ai(d).vz }); // giữ rồng gần chỗ cũ
    standAt(p, at.x, at.y, at.z);
    Object.assign(p.state, { health: 20, invulnS: 0 });
    game.tick();
    pushed = Math.max(pushed, Math.hypot(p.state.vx, p.state.vz));
    hurt = Math.max(hurt, 20 - p.state.health);
  }
  check("hất cánh: người chơi bị đẩy văng ra và mất máu", pushed > 5 && hurt > 0, `đẩy ${pushed.toFixed(1)}, mất ${hurt}`);
  p.inv.armor.fill(null);
}

// ---------- chết: XP, cổng thoát, trứng ----------
{
  at = { x: 0.5, y: gy, z: 40.5 };
  const d = dragon()!, ai = end.dragons.ai(d), xp0 = p.state.xp;
  setPhase(ai, "hold");
  Object.assign(d.body, { x: 0.5, y: top.y + 20, z: 30.5 });
  d.health = 5;
  d.invulnS = 0;
  mobs.hurt(d, 40, "player", { by: p, head: true });
  check("máu về 0: không chết ngay mà vào trạng thái chết (còn 1 máu)", ai.phase === "dying" && d.health === 1 && !d.dead);
  const t = run(1200, () => !dragon());
  const orbs = end.items.list.filter((e) => e.stack.item === XP.ORB_KEY).reduce((s, e) => s + e.stack.count, 0) + (p.state.xp - xp0);
  const y = top.y - 4;
  check("rồng bay về bệ, bay lên rồi tan (~10 giây); rơi 12000 XP lần đầu", !dragon() && orbs === 12000, `${t} tick, ${orbs} XP`);
  check("bệ thành cổng thoát (lòng là cổng End), trứng rồng trên đỉnh cột giữa",
    end.w.getCell(2, y, 0) === B.END_PORTAL && end.w.getCell(-1, y, -1) === B.END_PORTAL && end.w.getCell(0, top.y, 0) === B.DRAGON_EGG && fight.killed && fight.previouslyKilled);
  run(300);
  check("đã hạ rồng: không tự sinh rồng mới", !dragon());
}

// ---------- trứng rồng ----------
{
  // Kiểm cả digStart của client cũ và đường use của hai nút chuột hiện tại.
  let ex = 0, ey = top.y, ez = 0;
  const find = (): void => {
    const [ox, oy, oz] = [ex, ey, ez];
    ey = -1;
    for (let x = ox - 15; x <= ox + 15; x++) for (let y = oy - 7; y <= oy + 7; y++) for (let z = oz - 15; z <= oz + 15; z++) if (end.w.getCell(x, y, z) === B.DRAGON_EGG) [ex, ey, ez] = [x, y, z];
  };
  p.inv.main.fill(null); // tay không; túi đầy thì trứng rơi ra đất
  standAt(p, 0.5, top.y, 3.5);
  end.actions.digStart(p, 0, top.y, 0);
  find();
  check("chuột trái vào trứng rồng: dịch chuyển tới chỗ trống gần đó", end.w.getCell(0, top.y, 0) === B.AIR && ey > 0);
  const [x1, y1, z1] = [ex, ey, ez];
  standAt(p, ex + 0.5, ey, ez + 3.5);
  end.actions.use(p, { x: ex, y: ey, z: ez, nx: 0, ny: 0, nz: 1 }, null, false, 0);
  find();
  check("chuột phải tay không vào trứng: dịch chuyển", end.w.getCell(x1, y1, z1) === B.AIR && ey > 0);
  check("tọa độ báo trong chat trùng với ô chứa trứng", conn.msgs.some((m) =>
    m.t === "chat" && m.kind === "info" && m.key === "dragonEggMoved" && m.args.join(",") === [ex, ey, ez].join(",")));
  standAt(p, ex + 0.5, ey, ez + 3.5);
  // Shift trong gói bấm có thể đến trước tick di chuyển (và cả khi quản trị viên đang bay).
  p.state.sneaking = false;
  end.actions.use(p, { x: ex, y: ey, z: ez, nx: 0, ny: 0, nz: 1 }, null, true, 0);
  check("Shift + bấm: nhặt trứng vào túi", end.w.getCell(ex, ey, ez) === B.AIR && p.inv.main.some((s) => s?.item === "dragon_egg"));

  const bx = 4096, by = 120, bz = 4096;
  end.w.cellLoading(bx, by, bz);
  end.w.setCell(bx, by - 1, bz, B.OBSIDIAN, 0);
  end.w.setCell(bx, by, bz, B.DRAGON_EGG, 0);
  standAt(p, bx + 0.5, by, bz + 2.5);
  end.actions.use(p, { x: bx, y: by, z: bz, nx: 0, ny: 0, nz: 1 }, null, false, 0);
  check("trên bục đơn độc: trứng ở nguyên khi xung quanh chỉ có khoảng không", end.w.getCell(bx, by, bz) === B.DRAGON_EGG);
}

// ---------- cổng thoát, rồng lần sau ----------
{
  const y = top.y - 4;
  game.message(conn.conn, JSON.stringify({ t: "chat", text: "/summon ender_dragon" }));
  const d2 = dragon()!;
  Object.assign(d2.body, { x: 0.5, y: top.y + 15, z: 20.5 });
  d2.invulnS = 0;
  mobs.hurt(d2, 400, "player", { by: p, head: true });
  at = { x: 0.5, y: gy, z: 60.5 };
  const before = end.items.list.filter((e) => e.stack.item === XP.ORB_KEY).reduce((s, e) => s + e.stack.count, 0), xp0 = p.state.xp;
  run(1200, () => !dragon());
  const xp = end.items.list.filter((e) => e.stack.item === XP.ORB_KEY).reduce((s, e) => s + e.stack.count, 0) - before + (p.state.xp - xp0);
  check("/summon ender_dragon; hạ lần sau: 500 XP, không có trứng mới", !dragon() && xp === 500 && end.w.getCell(0, top.y, 0) !== B.DRAGON_EGG, `${xp} XP`);
  standAt(p, 2.5, y, 0.5);
  game.tick();
  check("bước vào cổng thoát: về thế giới chính", p.dim === DIM.OVERWORLD);
}

// ---------- tinh thể ender (đặt) ----------
{
  const ow = game.realms[DIM.OVERWORLD]!, x = Math.floor(p.x) + 3, z = Math.floor(p.z), y = 110;
  for (const [dx, id] of [[0, B.OBSIDIAN], [2, B.STONE]] as const) {
    ow.w.cellLoading(x + dx, y, z);
    ow.w.setCell(x + dx, y, z, id, 0);
    ow.w.setCell(x + dx, y + 1, z, B.AIR, 0);
    ow.w.setCell(x + dx, y + 2, z, B.AIR, 0);
  }
  p.inv.main[p.inv.selected] = stack("end_crystal", 2);
  ow.actions.onSpecial(p, x + 2, y, z, ow.w.getCell(x + 2, y, z));
  ow.actions.onSpecial(p, x, y, z, ow.w.getCell(x, y, z));
  const c = ow.life.mobs.list.filter((m) => m.def.key === "end_crystal");
  check("đặt tinh thể ender: chỉ trên obsidian / đá nền (không đế), mất 1 cái",
    c.length === 1 && c[0]!.x === x + 0.5 && c[0]!.y === y + 1 && c[0]!.variant === 0 && p.inv.held?.count === 1);
}

// ---------- lưu / nạp ----------
{
  const dir = mkdtempSync(join(tmpdir(), "vx11c-"));
  try {
    const c2 = { ...cfg, dataDir: dir }, g1 = new Game(c2), k1 = fakeConn();
    for (const r of g1.realms) r.life.spawning = false;
    g1.message(k1.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
    const p1 = g1.online()[0]!, e1 = g1.realms[DIM.END]!;
    g1.portals.toEnd(p1);
    for (let i = 0; i < 40; i++) (standAt(p1, 0.5, gy, 20.5), g1.tick());
    const d1 = e1.life.mobs.list.find((m) => m.def.key === "ender_dragon")!;
    d1.health = 123;
    g1.saveAll();
    g1.disconnect(k1.conn);
    const g2 = new Game(c2), k2 = fakeConn();
    for (const r of g2.realms) r.life.spawning = false;
    g2.message(k2.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
    const p2 = g2.online()[0]!, e2 = g2.realms[DIM.END]!;
    for (let i = 0; i < 220; i++) (standAt(p2, 0.5, gy, 20.5), g2.tick());
    const ds = e2.life.mobs.list.filter((m) => m.def.key === "ender_dragon");
    check("khởi động lại: trận đánh đã bắt đầu, vẫn đúng 1 rồng với máu cũ (+ hồi từ tinh thể), tinh thể còn trên cột",
      e2.fight!.started && ds.length === 1 && ds[0]!.health >= 123 && ds[0]!.health <= 123 + 23 && e2.life.mobs.list.filter((m) => m.def.key === "end_crystal").length === 10,
      `${ds.length} rồng, máu ${ds[0]?.health}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
