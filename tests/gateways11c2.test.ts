import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { B, DIM, END, EndTerrain, GATEWAY, NET, RESUMMON, endSpikes, gatewayRing, naturalGateway, paintGateway, stack } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { endArrival } from "../server/src/endWorld.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const dir = mkdtempSync(join(tmpdir(), "vx-end-gates-"));
try {
  const cfg = { seed: "goi-lai-rong", port: 0, spawn: "fixed" as const, debug: true, world: "test", admins: [], adminAll: true, dataDir: dir };
  const joinEnd = () => {
    const game = new Game(cfg), c = fakeConn();
    for (const r of game.realms) r.life.spawning = false;
    game.message(c.conn, JSON.stringify({ t: "hello", name: "Nga", password: "test", version: NET.PROTOCOL_VERSION }));
    const p = game.online()[0]!, end = game.realms[DIM.END]!;
    if (p.dim !== DIM.END) game.portals.toEnd(p);
    return { game, c, p, end, fight: end.fight! };
  };
  let { game, c, p, end, fight } = joinEnd();
  const seed = end.w.seed, ring = gatewayRing(seed), gate = ring[0]!, spikes = endSpikes(seed);
  check("20 vị trí khác nhau, đúng bán kính và độ cao; thứ tự phụ thuộc seed",
    new Set(ring.map(g => [g.x, g.z].join())).size === 20 && ring.every(g => Math.abs(Math.hypot(g.x, g.z) - GATEWAY.RADIUS) < 2 && g.y === 51)
    && JSON.stringify(ring) === JSON.stringify(gatewayRing(seed)) && JSON.stringify(ring) !== JSON.stringify(gatewayRing(seed + 1)));
  fight.load({ started: true, previouslyKilled: true, killed: true, pending: [] });
  fight.tick(); fight.tick();
  const shape: number[] = [];
  paintGateway(gate, (x, y, z, id) => { if (end.w.getCell(x, y, z) === id) shape.push(id); });
  check("save 11c1 đã thắng: tạo đúng một cổng với 12 đá nền và khe thông", fight.save().gateways?.length === 1 &&
    shape.length === 45 && shape.filter(id => id === B.BEDROCK).length === 12 && shape.filter(id => id === B.END_GATEWAY).length === 1);
  check("tia cổng mới sáng 10 giây", c.msgs.some(m => m.t === "gatewayBeam" && m.ticks === GATEWAY.CREATE_TICKS));
  const shoot = (g: typeof gate) => {
    standAt(p, g.x - 4, g.y, g.z + 0.5);
    end.archery.add({ x: g.x - 2, y: g.y + 0.5, z: g.z + 0.5, vx: 50, vy: 0, vz: 0, noGravity: true,
      owner: p.id, shooter: p.name, kind: "pearl", crit: false, pickup: false, mobOwner: 0, dmg: 0 });
    end.archery.tick();
  };
  end.w.setCell(gate.x - 1, gate.y, gate.z, B.OBSIDIAN, 0);
  shoot(gate);
  check("ngọc bị tường chắn trước khe không mở cổng đôi", fight.save().gateways?.[0]?.outer === null);
  end.archery.tick();
  end.w.setCell(gate.x - 1, gate.y, gate.z, B.AIR, 0);
  shoot(gate);
  const outer = fight.save().gateways?.[0]?.outer;
  if (!outer) throw Error("ngọc ném qua khe chưa tạo cổng đôi");
  check("ngọc vào khe đưa người ném tới quần đảo, có sàn và 2 ô trống",
    Math.hypot(p.x - outer.x, p.z - outer.z) < 9 && Math.hypot(p.x, p.z) > 730 &&
    end.w.getCell(Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z)) > 0 &&
    end.w.getCell(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) === B.AIR &&
    end.w.getCell(Math.floor(p.x), Math.floor(p.y) + 1, Math.floor(p.z)) === B.AIR);
  standAt(p, outer.x + 0.5, outer.y, outer.z + 0.5);
  fight.tick();
  check("chạm cổng đôi trả về đúng cổng gốc và báo tp cho client", Math.hypot(p.x - gate.x, p.z - gate.z) < 9 &&
    c.msgs.some(m => m.t === "tp" && m.x === p.x && m.y === p.y));
  const terrain = new EndTerrain(seed);
  let natural: typeof gate | null = null;
  for (let cx = 65; cx < 320 && !natural; cx++) for (let cz = -300; cz < 300 && !natural; cz++) {
    const spot = naturalGateway(terrain, cx, cz);
    if (spot && ((spot.x & 15) === 0 || (spot.z & 15) === 15)) natural = spot;
  }
  if (!natural) throw Error("không tìm thấy cổng tự nhiên qua biên chunk");
  let fits = true;
  paintGateway(natural, (x, y, z, id) => { fits &&= end.w.cellLoading(x, y, z) === id; });
  check("cổng về tự nhiên ở highlands sinh liền mạch qua biên chunk", fits);
  const arrival = endArrival();
  end.w.cellLoading(END.PLATFORM.X, arrival.y - 1, 0);
  end.w.setCell(END.PLATFORM.X, arrival.y - 1, 0, B.STONE_BRICKS, 0);
  end.fight!.gateways.travel(p, natural);
  check("cổng tự nhiên trả về bệ vào End, giữ khối đã sửa", p.x === arrival.x && p.y === arrival.y + 1 && p.z === arrival.z &&
    end.w.getCell(END.PLATFORM.X, arrival.y - 1, 0) === B.STONE_BRICKS);

  const top = fight.podiumTop(), y = top.y - END.PODIUM.PILLAR;
  const edges = [[3, 0], [-3, 0], [0, 3], [0, -3]] as const;
  const prep = () => {
    for (const [x, z] of edges) {
      end.w.cellLoading(x, y, z);
      end.w.setCell(x, y + 1, z, B.AIR, 0);
      standAt(p, x + 0.5, y + 1, z + 3.5);
      p.inv.main[p.inv.selected] = stack("end_crystal");
      end.actions.use(p, { x, y, z, nx: 0, ny: 1, nz: 0 }, null, false, 0);
    }
    standAt(p, 0.5, top.y + 5, 10.5);
  };
  prep();
  end.w.setCell(0, top.y, 0, B.DRAGON_EGG, 0);
  fight.tick();
  check("đặt bốn tinh thể bằng thao tác dùng: đóng cổng, bỏ trứng và bắt đầu tia trời",
    fight.ritual.elapsed === 1 && end.w.getCell(2, y, 0) === B.AIR && end.w.getCell(0, top.y, 0) === B.AIR &&
    end.dragons.crystals().filter(m => fight.ritual.crystalBeam(m) === RESUMMON.SKY_BEAM).length === 4);
  const first = end.dragons.crystals()[0]!;
  end.life.mobs.hurt(first, 1, "player", { by: p });
  check("phá một tinh thể hủy ngay, mở lại cổng thoát và không sinh rồng", fight.ritual.elapsed < 0 && !fight.hasDragon() && end.w.getCell(2, y, 0) === B.END_PORTAL);
  for (const m of [...end.life.mobs.list]) if (m.def.key === "end_crystal") end.life.mobs.remove(m);
  prep();
  for (let n = 0; n <= RESUMMON.PREPARE; n++) fight.tick();
  check("bốn tia chuyển sang cột đầu", end.dragons.crystals().every(m => fight.ritual.crystalBeam(m) === RESUMMON.SPIKE_BEAM));
  const s = spikes[0]!;
  end.w.cellLoading(s.x + 9, s.top, s.z);
  end.w.setCell(s.x + 9, s.top, s.z, B.GLASS, 0);
  game.saveAll();
  const time = fight.ritual.elapsed;
  ({ game, c, p, end, fight } = joinEnd());
  for (const [x, z] of edges) end.w.cellLoading(x, y, z);
  check("mở lại save giữ đích cổng đôi và tiến độ nghi thức", fight.ritual.elapsed === time &&
    JSON.stringify(fight.save().gateways?.[0]?.outer) === JSON.stringify(outer));
  for (let i = time; i < RESUMMON.TOTAL; i++) fight.tick();
  check("đủ 604 tick: đúng một rồng, bốn tinh thể bệ đã nổ và 10 cột được phục hồi", !fight.killed && fight.ritual.elapsed < 0 &&
    end.life.mobs.list.filter(m => m.def.key === "ender_dragon" && !m.dead).length === 1 && end.dragons.crystals().length === 10 &&
    spikes.every(s => end.w.getCell(s.x, s.top, s.z) === B.BEDROCK && (!s.guarded || end.w.getCell(s.x + 2, s.top, s.z) === B.IRON_BARS)) &&
    end.w.getCell(s.x + 9, s.top, s.z) === B.AIR && c.msgs.filter(m => m.t === "fx" && m.kind === "boom").length >= 4);
  const dragon = end.life.mobs.list.find(m => m.def.key === "ender_dragon")!;
  for (let i = 0; i < 21; i++) fight.dragonDied(dragon);
  check("hạ thêm rồng mở tối đa 20 cổng, không có trứng mới", fight.save().gateways?.length === 20 &&
    ring.every(g => end.w.cellLoading(g.x, g.y, g.z) === B.END_GATEWAY) && end.w.getCell(0, top.y, 0) !== B.DRAGON_EGG);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
