import {
  B, PISTON as P, SIDES, addSide, breakAt, cellMeta, matchGrid, oppositeFace, pistonBoxes, placementCells, signalAt, type CircuitPos,
} from "../shared/src/index.js";
import { check } from "./harness.js";
import { Rig } from "./redstone/rig.js";
import "./redstone/pistonCircuits.js";
import "./redstone/pistonServer.js";

const base: CircuitPos = [0, 12, 0], east = 3;
const p = (x: number, y = 0, z = 0): CircuitPos => [x, base[1] + y, z];
const extended = (r: Rig, at = base): boolean => !!(cellMeta(r.cell(at)) & P.EXTENDED);
const power = (r: Rig, on: boolean): void => r.set(p(-1), on ? B.REDSTONE_BLOCK : B.AIR);
const make = (sticky = false): Rig => {
  const r = new Rig();
  r.set(base, sticky ? B.STICKY_PISTON : B.PISTON, east);
  return r;
};

check("công thức piston, piston dính và quan sát viên từ client.jar",
  matchGrid(["planks", "planks", "planks", "cobble", "iron_ingot", "cobble", "cobble", "redstone", "cobble"], 3)?.out.item === "piston" &&
  matchGrid(["slime_ball", null, "piston", null], 2)?.out.item === "sticky_piston" &&
  matchGrid(["cobble", "cobble", "cobble", "redstone", "redstone", "quartz", "cobble", "cobble", "cobble"], 3)?.out.item === "observer");

check("pít-tông đặt theo sáu hướng, đầu và thân có hộp theo đúng trục", SIDES.every((_, d) => {
  const yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2, 0, 0][d]!, pitch = d === 4 ? -1 : d === 5 ? 1 : 0;
  const piston = placementCells(B.PISTON, ...base, 0, 1, 0, yaw, 0, undefined, pitch)?.[0];
  const observer = placementCells(B.OBSERVER, ...base, 0, 1, 0, yaw, 0, undefined, pitch)?.[0];
  return piston?.meta === d && observer?.meta === oppositeFace(d) && pistonBoxes(B.PISTON, d | P.EXTENDED)[0]!.reduce((n, top, i, a) =>
    i < 3 ? n * (a[i + 3]! - top) : n, 1) === 3 / 4;
}));

check("đẩy 12 khối, từ chối 13 khối hoặc khối không đẩy được", [12, 13, B.OBSIDIAN, B.BEDROCK, B.CHEST].every(n => {
  const r = make(), count = n === 12 || n === 13 ? n : 1;
  for (let i = 1; i <= count; i++) r.set(p(i), count === 1 ? n : B.STONE);
  power(r, true); r.wait(5);
  return n === 12 ? extended(r) && r.id(p(13)) === B.STONE && r.id(p(1)) === B.PISTON_HEAD :
    !extended(r) && r.id(p(1)) === (count === 1 ? n : B.STONE);
}));

{
  const r = make();
  const dropped: number[] = [];
  r.engine.pistons.onMotion = (_m, _changed, d) => dropped.push(...d.map(e => e.id));
  r.set(p(1), B.STONE);
  r.set(p(2), B.TORCH); power(r, true); r.wait(6); power(r, false); r.wait(6);
  r.set(p(1), B.DANDELION); power(r, true); r.wait(8); power(r, false); r.wait(4);
  check("đuốc và hoa rơi, pít-tông thường rút đầu và để khối lại", dropped.join(",") === [B.TORCH, B.DANDELION].join(",") &&
    r.id(p(1)) === B.AIR && r.id(p(2)) === B.STONE);
}

{
  const r = make(true);
  r.set(p(1), B.SLIME_BLOCK); r.set(p(1, 0, 1), B.STONE);
  r.set(p(2, 0, 1), B.OBSIDIAN); power(r, true); r.wait(4);
  const blocked = !extended(r);
  power(r, false); r.wait(); r.set(p(2, 0, 1), B.AIR); r.set(p(1, 1), B.OBSIDIAN);
  power(r, true); r.wait(6);
  const advanced = extended(r) && r.id(p(2)) === B.SLIME_BLOCK && r.id(p(2, 0, 1)) === B.STONE && r.id(p(1, 1)) === B.OBSIDIAN;
  power(r, false); r.wait(6);
  check("khối nhầy kéo cả mảng, bỏ qua đá vỏ chai kề bên, dừng nếu đá chặn đường khối đi kèm",
    blocked && advanced && !extended(r) && r.id(p(1)) === B.SLIME_BLOCK && r.id(p(1, 0, 1)) === B.STONE && r.id(p(2)) === B.AIR);
}

{
  const r = make();
  r.set(p(1), B.REDSTONE_BLOCK); r.wait(6);
  const noFrontPower = !extended(r) && signalAt((x, y, z) => r.cell([x, y, z]), base).toDevice === 0;
  r.set(p(1), B.AIR);
  r.set(p(-1, 1), B.STONE); r.lever(p(-2, 1), false, 5); r.wait(4);
  r.lever(p(-2, 1), true, 5); r.wait(4);
  const waiting = !extended(r);
  r.set(p(0, 0, 1), B.GLASS); r.wait(4);
  check("QC cấp điện qua ô trên và BUD đợi cập nhật ô kề, nguồn đặt trước mặt không kích trực tiếp", noFrontPower && waiting && extended(r));
  const drops = breakAt({
    getCell: (x, y, z) => r.cell([x, y, z]),
    setCell: (x, y, z, id, m) => r.set([x, y, z], id, m),
  }, ...p(1), () => undefined);
  check("phá đầu pít-tông gỡ cả thân và rơi một vật phẩm thân", drops.filter(d => d.id === B.PISTON).length === 1 &&
    r.id(base) === B.AIR && r.id(p(1)) === B.AIR);
}

{
  const r = new Rig(), at: CircuitPos = [2, 127, 2];
  r.set(at, B.PISTON, 4); r.set(addSide(at, SIDES[5]), B.REDSTONE_BLOCK); r.wait(5);
  check("không mở đầu pít-tông ra ngoài độ cao xây dựng", !extended(r, at) && r.id([2, 128, 2]) === B.AIR);
}

{
  const r = new Rig(), out = p(-1);
  r.set(base, B.OBSERVER, east); r.set(out, B.STONE); r.dust(p(-2));
  r.set(p(1), B.WHEAT, 3); r.wait();
  const lag = !(cellMeta(r.cell(base)) & P.OBSERVER_ON);
  r.wait(); const on = signalAt((x, y, z) => r.cell([x, y, z]), base).strong === 15 && r.powered(p(-2)) === 15;
  r.wait(); const held = !!(cellMeta(r.cell(base)) & P.OBSERVER_ON); r.wait();
  check("quan sát viên phát mạnh sau 2 tick game, giữ xung đúng 2 tick rồi tắt", lag && on && held &&
    !(cellMeta(r.cell(base)) & P.OBSERVER_ON) && r.powered(p(-2)) === 0);
  r.set(p(1), B.WHEAT, 4); r.wait(2);
  check("cây đổi trạng thái kích xung mới của quan sát viên", !!(cellMeta(r.cell(base)) & P.OBSERVER_ON));
}
