import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  B, BLOCKS, LiquidSim, NET, REDSTONE_CIRCUIT as R, SIDES, SWITCHES, TerrainSampler, addSide, breakAt, canPlace, cellMeta,
  circuitId, conductorPower, makeCell, matchGrid, seedFromString, stepArrow, strongholdsOf, switchAnchor, switchMeta, switchOn, uniquePlacements, worldOf,
  type CircuitPos,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { loadStructures } from "../server/src/structFile.js";
import { check } from "./harness.js";
import { Rig } from "./redstone/rig.js";
import "./redstone/logic.js";

const g3 = (a: (string | null)[]) => matchGrid(a, 3)?.out;
const g2 = (a: (string | null)[]) => matchGrid(a, 2)?.out;
check("công thức từ jar cho khối, bụi, đuốc, đèn và tấm vàng/sắt", g3(Array.from({ length: 9 }, () => "redstone"))?.item === "redstone_block" &&
  g2(["redstone_block", null, null, null])?.count === 9 && g2(["redstone", null, "stick", null])?.item === "redstone_torch" &&
  g3([null, "redstone", null, "redstone", "glowstone", "redstone", null, "redstone", null])?.item === "redstone_lamp" &&
  g2(["gold_ingot", "gold_ingot", null, null])?.item === "light_weighted_pressure_plate" &&
  g2(["iron_ingot", "iron_ingot", null, null])?.item === "heavy_weighted_pressure_plate");

{
  const r = new Rig();
  r.line(1, 1, 0, 20, 0); r.lever([0, 1, 0], true);
  r.set([2, 1, 1], B.REDSTONE_LAMP); r.set([2, 0, 0], B.REDSTONE_LAMP);
  r.wait();
  check("dây 20 ô qua ranh giới chunk giảm 15 → 1 rồi 0, chỉ phát dọc hướng nối", Array.from({ length: 20 }, (_, i) => i + 1)
    .every(x => r.powered([x, 1, 0]) === Math.max(0, 16 - x)) && r.id([2, 1, 1]) === B.REDSTONE_LAMP && r.id([2, 0, 0]) === B.REDSTONE_LAMP_ON);
  r.lever([0, 1, 0], false); r.wait(R.LAMP_OFF_TICKS);
  check("dây tắt toàn tuyến, đèn còn sáng tới đúng bốn tick sau cạnh tắt", r.powered([2, 1, 0]) === 0 && r.id([2, 0, 0]) === B.REDSTONE_LAMP_ON);
  r.wait();
  check("đèn đạt 15 ánh sáng khi bật, rồi tắt sau trễ", BLOCKS[B.REDSTONE_LAMP_ON]!.lightEmit === 15 && r.id([2, 0, 0]) === B.REDSTONE_LAMP);
}

{
  const r = new Rig();
  r.set([1, 1, 0], B.STONE); r.lever([0, 1, 0], true, 5); r.dust([2, 1, 0]);
  r.dust([2, 0, 0]); r.set([3, 1, 0], B.REDSTONE_LAMP); r.wait();
  const read = (x: number, y: number, z: number) => r.cell([x, y, z]);
  check("cấp mạnh qua đá dẫn vào dây, cấp yếu qua đá chỉ bật cơ cấu", conductorPower(read, [1, 1, 0], true) === 15 &&
    conductorPower(read, [2, 0, 0], true) === 0 && r.powered([2, 1, 0]) === 15 && r.powered([2, 0, 0]) === 0 && r.id([3, 1, 0]) === B.REDSTONE_LAMP_ON);
}

{
  const r = new Rig();
  r.dust([0, 1, 0]); r.dust([1, 2, 0], B.GLASS);
  r.set([-1, 1, 0], B.REDSTONE_BLOCK); r.wait();
  const ascends = r.powered([1, 2, 0]) === 14;
  r.set([-1, 1, 0], B.AIR); r.set([2, 2, 0], B.REDSTONE_BLOCK); r.wait();
  const glassInsulates = r.powered([0, 1, 0]) === 0;
  r.set([1, 1, 0], B.STONE); r.wait(); const descends = r.powered([0, 1, 0]) === 14;
  r.set([0, 2, 0], B.STONE); r.wait();
  check("dây lên kính, chỉ xuống qua bậc đặc và bị cắt khi phủ ô nối", ascends && glassInsulates && descends && r.powered([0, 1, 0]) === 0);
  const supported = (id: number, meta: number) => canPlace([{ x: 0, y: 1, z: 0, id: B.REDSTONE_WIRE, meta: 0 }], (_x, y) => y === 0 ? makeCell(id, meta) : 0, null);
  check("chỗ đặt dây gồm kính/đá phát sáng/tấm hoặc bậc úp", supported(B.GLASS, 0) && supported(B.GLOWSTONE, 0) &&
    supported(B.STONE_SLAB, 1) && supported(B.STONE_STAIRS, 4) && !supported(B.STONE_SLAB, 0) && !supported(B.STONE_STAIRS, 0));
}

{
  const r = new Rig(), near: CircuitPos = [0, 2, 0], far: CircuitPos = [2, 1, 0];
  r.set([0, 1, 0], B.IRON_DOOR); r.set(near, B.IRON_DOOR, 8);
  r.lever(far, true); r.wait(); const closed = !(r.powered(near) & 4);
  r.dust([1, 1, 0]); r.wait();
  check("cửa sắt bỏ luật bán kính 2 ô, mở khi nối thêm một dây", closed && (r.powered(near) & 4) !== 0 && (r.powered([0, 1, 0]) & 4) !== 0);
  r.set([4, 1, 0], B.OAK_TRAPDOOR); r.set([4, 1, 2], B.OAK_FENCE_GATE); r.lever([4, 1, 1], true); r.wait();
  const open = !!(r.powered([4, 1, 0]) & 4) && !!(r.powered([4, 1, 2]) & 4);
  r.lever([4, 1, 1], false); r.wait();
  check("cửa sập sồi và cổng rào nhận điện và đóng khi mất điện", open && !(r.powered([4, 1, 0]) & 4) && !(r.powered([4, 1, 2]) & 4));
}

{
  const r = new Rig(), getCell = (x: number, y: number, z: number) => r.cell([x, y, z]);
  const setCell = (x: number, y: number, z: number, id: number, meta: number) => r.set([x, y, z], id, meta);
  r.dust([0, 1, 0]);
  const drops = breakAt({ getCell, setCell }, 0, 0, 0, () => undefined);
  check("gỡ khối đỡ làm dây rơi", drops.some(d => d.id === B.REDSTONE_WIRE && d.forced) && r.id([0, 1, 0]) === B.AIR);
  r.dust([0, 1, 0]); r.set([0, 2, 0], B.WATER);
  let washed = false;
  const fluid = new LiquidSim({ getCell, setCell, drop: id => { if (id === B.REDSTONE_WIRE) washed = true; } });
  fluid.notify(0, 2, 0);
  for (let i = 0; i < 12; i++) fluid.step(100);
  check("nước chảy qua dây, rơi lại bụi", washed && r.id([0, 1, 0]) === B.WATER);
}

{
  const r = new Rig(), stone: CircuitPos = [0, 1, 0], oak: CircuitPos = [2, 1, 0];
  r.set(stone, B.STONE_BUTTON); r.set(oak, B.OAK_BUTTON);
  r.controls.press(stone); r.controls.press(oak);
  r.wait(Math.round(SWITCHES.STONE_BUTTON_S * NET.SERVER_TICK_RATE) - 1);
  const both = switchOn(r.powered(stone)) && switchOn(r.powered(oak));
  r.wait(); const woodOnly = !switchOn(r.powered(stone)) && switchOn(r.powered(oak));
  r.wait(Math.round((SWITCHES.WOOD_BUTTON_S - SWITCHES.STONE_BUTTON_S) * NET.SERVER_TICK_RATE));
  check("nút đá 1 giây và nút gỗ 1,5 giây", both && woodOnly && !switchOn(r.powered(oak)));
  const a = { x: 2.5, y: 1.5, z: 0.5, vx: 0, vy: -20, vz: 0, stuck: false };
  const hit = stepArrow(a, (x, y, z) => r.cell([x, y, z]), true);
  r.controls.step([], [], [], [a], [oak]); const held = switchOn(r.powered(oak));
  r.controls.step([], []);
  check("tên trúng nút gỗ thì giữ nút tới khi tên rời đi", hit.hit?.x === oak[0] && a.stuck && held && !switchOn(r.powered(oak)));
}

{
  const r = new Rig(), gold: CircuitPos = [0, 1, 0], iron: CircuitPos = [2, 1, 0], stone: CircuitPos = [4, 1, 0];
  r.set(gold, B.GOLD_PRESSURE_PLATE); r.set(iron, B.IRON_PRESSURE_PLATE); r.set(stone, B.STONE_PRESSURE_PLATE);
  const body = ([x, y, z]: CircuitPos) => ({ x: x + 0.5, y, z: z + 0.5 });
  r.controls.step([body(gold)], []); const one = r.powered(gold) === 1;
  r.controls.step([], [...Array.from({ length: 15 }, () => body(gold)), ...Array.from({ length: 11 }, () => body(iron)), body(stone)]);
  const counts = r.powered(gold) === 15 && r.powered(iron) === 2 && r.powered(stone) === 0;
  r.controls.step([], [], [body(stone)]);
  check("tấm vàng đếm thực thể, tấm sắt làm tròn mỗi 10, tấm đá nhận sinh vật và bỏ đồ", one && counts && switchOn(r.powered(stone)));
}

loadStructures();
const dir = mkdtempSync(join(tmpdir(), "voxel-redstone-"));
const cfg = { seed: "kiemtra-7e", port: 0, spawn: "fixed" as const, debug: false, world: "12a", admins: [], dataDir: dir };
try {
  const g = new Game(cfg), r = g.realms[0]!;
  const put = (p: CircuitPos, id: number, m = 0) => { r.w.cellLoading(...p); r.w.setCell(...p, id, m); };
  const read = (p: CircuitPos) => r.w.getCell(...p);
  const y = 108, z = -31;
  for (let x = 13; x <= 16; x++) put([x, y - 1, z], B.STONE);
  put([13, y, z], B.LEVER, switchMeta(0, true)); put([14, y, z], B.REDSTONE_WIRE); put([15, y, z], B.REDSTONE_WIRE); put([16, y, z], B.REDSTONE_LAMP);
  r.ticker.redstone.tick();
  check("server mô phỏng đèn và dây xuyên rìa hai chunk đã tải", circuitId(read([16, y, z])) === B.REDSTONE_LAMP_ON && (cellMeta(read([15, y, z])) & 15) === 14);
  r.save(false);
  const next = new Game(cfg), rn = next.realms[0]!;
  rn.w.cellLoading(13, y, z); rn.w.cellLoading(16, y, z); rn.ticker.redstone.tick();
  check("lưu / tải lại giữ cần gạt, đèn và tính đúng lại mức dây", switchOn(cellMeta(rn.w.getCell(13, y, z))) &&
    circuitId(rn.w.getCell(16, y, z)) === B.REDSTONE_LAMP_ON && cellMeta(rn.w.getCell(15, y, z)) === 14);

  const terrain = new TerrainSampler(seedFromString(cfg.seed));
  const template = uniquePlacements(terrain, "desert_pyramid")[0]!.pieces[0]!;
  const [x, tY, zz] = worldOf(template, 10, 3, 10);
  r.w.cellLoading(x, tY, zz);
  const start = r.explosions.primed.length;
  r.ticker.stepPlates([{ x: x + 0.5, y: tY, z: zz + 0.5 }], []); r.ticker.redstone.tick();
  check("tấm của kim tự tháp thật châm TNT qua sàn", circuitId(r.w.getCell(x, tY, zz)) === B.STONE_PRESSURE_PLATE && r.explosions.primed.length > start);

  put([20, y, z], B.TNT); put([21, y, z], B.REDSTONE_BLOCK); r.ticker.redstone.tick();
  check("TNT nối khối đá đỏ dùng luồng châm nổ của server", circuitId(read([20, y, z])) === B.AIR && r.explosions.primed.length > start);

  const hold = strongholdsOf(terrain).at(0)!;
  let works = 0, buttons = 0;
  for (const { box: b } of hold.pieces.filter(p => p.door === 3)) {
    for (let x = b.x0 - 1; x <= b.x1 + 1; x++) for (let z = b.z0 - 1; z <= b.z1 + 1; z++) for (let y = b.y0; y <= b.y1; y++) {
      const c = r.w.cellLoading(x, y, z);
      if (circuitId(c) !== B.STONE_BUTTON) continue;
      const support = switchAnchor(cellMeta(c), x, y, z), door = SIDES.map(d => addSide(support, d)).find(p => circuitId(r.w.cellLoading(...p)) === B.IRON_DOOR);
      if (!door) continue;
      buttons++;
      r.ticker.pressSwitch(x, y, z); r.ticker.redstone.tick();
      if (cellMeta(read(door)) & R.OPEN) works++;
    }
    if (buttons >= 4) break;
  }
  check("nút của cửa sắt trong pháo đài thực sự cấp mạnh vào khung và mở cửa", buttons > 0 && works === buttons, `${works}/${buttons} nút`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
