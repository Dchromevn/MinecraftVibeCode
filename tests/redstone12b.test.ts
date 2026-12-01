import {
  B, Chunk, REDSTONE_CIRCUIT as R, World, cellMeta, canPlace, conductorPower, diodeLevel, dustSides, makeCell, matchGrid, placementCells,
  type CircuitPos,
} from "../shared/src/index.js";
import { check } from "./harness.js";
import { WorldSync } from "../client/src/net/worldSync.js";
import type { Connection } from "../client/src/net/connection.js";
import { Rig } from "./redstone/rig.js";
import "./redstone/circuits12b.js";
import "./redstone/analog12b.js";

const at = (r: Rig) => (x: number, y: number, z: number): number => r.cell([x, y, z]);
const level = (r: Rig, p: CircuitPos): number => diodeLevel(r.id(p), cellMeta(r.cell(p)));
const rPos: CircuitPos = [0, 1, 0];
const torch = "redstone_torch";
{
  const world = new World(1);
  world.addChunk(new Chunk(0, 0));
  world.setBlock(1, 20, 1, B.ITEM_FRAME, 32);
  let confirmed: CircuitPos | undefined;
  const conn = { send: () => undefined } as unknown as Connection;
  const sync = new WorldSync(world, conn, () => undefined, undefined, (x, y, z) => { confirmed = [x, y, z]; });
  world.setBlock(1, 20, 1, B.AIR, 0);
  sync.blocks([1, 20, 1, B.AIR]);
  check("khung bị đào theo dự đoán client vẫn nhận xác nhận để gỡ hình vật phẩm", confirmed?.join(",") === "1,20,1");
}
check("công thức bộ lặp, bộ so sánh và thùng ủ phân từ jar",
  matchGrid([null, null, null, torch, "redstone", torch, "stone", "stone", "stone"], 3)?.out.item === "repeater" &&
  matchGrid([null, torch, null, torch, "quartz", torch, "stone", "stone", "stone"], 3)?.out.item === "comparator" &&
  matchGrid(["oak_slab", null, "birch_slab", "oak_slab", null, "oak_slab", "oak_slab", "oak_slab", "oak_slab"], 3)?.out.item === "composter");

check("đặt bộ lặp theo hướng nhìn, có đỡ thì đặt được trên đá, kính, lò, tấm trên và bậc úp", (() => {
  const cells = placementCells(B.REPEATER, 0, 1, 0, 0, 1, 0, -Math.PI / 2)!;
  const supports = (base: number, m = 0): boolean => canPlace(cells, (_, y) => y ? B.AIR : makeCell(base, m), null);
  return cells[0]?.meta === 3 && !placementCells(B.REPEATER, 0, 1, 0, 1, 0, 0, 0) &&
    [B.STONE, B.GLASS, B.FURNACE].every(id => supports(id)) && supports(B.STONE_SLAB, 1) && supports(B.STONE_STAIRS, 4) &&
    !supports(B.STONE_SLAB) && !supports(B.STONE_STAIRS);
})());

check("trễ chính xác 2/4/6/8 tick game, phát mạnh phía trước và cách ly hai cạnh", (() => {
  return [0, 1, 2, 3].every(i => {
    const r = new Rig();
    r.set(rPos, B.REPEATER, 3 | (i << 2));
    r.set([1, 1, 0], B.STONE); r.set([0, 1, 1], B.REDSTONE_LAMP);
    r.set([-1, 1, 0], B.STONE_BUTTON); r.controls.press([-1, 1, 0]);
    r.wait(2 * (i + 1)); const off = level(r, rPos) === 0;
    r.wait();
    return off && level(r, rPos) === 15 && conductorPower(at(r), [1, 1, 0], true) === 15 && r.id([0, 1, 1]) === B.REDSTONE_LAMP;
  });
})());

{
  const r = new Rig();
  r.set(rPos, B.REPEATER, 3 | 12);
  const input = (on: boolean) => r.set([-1, 1, 0], on ? B.REDSTONE_BLOCK : B.AIR);
  input(true); r.wait(); input(false); r.wait(8);
  const rising = level(r, rPos) === 15;
  r.wait(7); const extendsOn = level(r, rPos) === 15;
  r.wait(); const ended = level(r, rPos) === 0;
  input(true); r.wait(10);
  input(false); r.wait(2); input(true); r.wait(10);
  check("bộ lặp 4 vạch kéo xung bật 1 tick lên 8 tick và bỏ xung tắt ngắn", rising && extendsOn && ended && level(r, rPos) === 15);
}

{
  const r = new Rig();
  r.set(rPos, B.REPEATER, 3); r.set([1, 1, 0], B.REDSTONE_BLOCK);
  r.wait(12);
  const noReverse = level(r, rPos) === 0;
  r.set([1, 1, 0], B.AIR);
  r.dust([0, 1, 1]); r.dust([1, 1, 1]); r.set([2, 1, 1], B.REDSTONE_BLOCK);
  r.wait();
  check("dây vuông góc không nối vào sườn bộ lặp, điện từ đầu ra không truyền ngược", noReverse && dustSides(at(r), [0, 1, 1]) === 10);
}

{
  const r = new Rig();
  r.set(rPos, B.REPEATER, 3);
  const data = (on: boolean) => r.set([-1, 1, 0], on ? B.REDSTONE_BLOCK : B.AIR);
  r.set([0, 1, 1], B.REPEATER, 2);
  const lock = (on: boolean) => r.set([0, 1, 2], on ? B.REDSTONE_BLOCK : B.AIR);
  lock(true); r.wait(8); data(true); r.wait(12);
  const latchedOff = !!(cellMeta(r.cell(rPos)) & R.REPEATER_LOCKED) && level(r, rPos) === 0;
  lock(false); r.wait(8); const open = level(r, rPos) === 15;
  lock(true); r.wait(8); data(false); r.wait(12);
  const latchedOn = !!(cellMeta(r.cell(rPos)) & R.REPEATER_LOCKED) && level(r, rPos) === 15;
  lock(false); r.wait(8);
  check("chốt D giữ 0 và 15 khi khóa, theo đầu vào trở lại khi mở khóa", latchedOff && open && latchedOn && level(r, rPos) === 0);
}

{
  const r = new Rig();
  r.set(rPos, B.REPEATER, 3);
  r.line(1, 1, 0, 15, 0); r.set([16, 1, 0], B.REPEATER, 3);
  r.line(1, 17, 0, 31, 0); r.set([32, 1, 0], B.REPEATER, 3);
  r.line(1, 33, 0, 43, 0); r.set([44, 1, 0], B.REDSTONE_LAMP);
  r.set([-1, 1, 0], B.REDSTONE_BLOCK); r.wait(25);
  check("đèn ở cuối tuyến hơn 40 ô sáng nhờ bộ lặp qua ranh giới chunk", r.powered([31, 1, 0]) === 1 &&
    r.powered([33, 1, 0]) === 15 && r.id([44, 1, 0]) === B.REDSTONE_LAMP_ON);
}

{
  const r = new Rig();
  r.set(rPos, B.COMPARATOR, 3);
  r.set([-1, 1, 0], B.CAULDRON, 3);
  r.engine.readAnalog = p => r.id(p) === B.CAULDRON ? cellMeta(r.cell(p)) : undefined;
  r.set([1, 1, 0], B.STONE); r.lever([0, 1, -1], true);
  r.wait(2); const delayed = level(r, rPos) === 0;
  r.wait(); const analog = level(r, rPos) === 3 && conductorPower(at(r), [1, 1, 0], true) === 3;
  r.set([0, 1, 1], B.REDSTONE_BLOCK); r.wait(3);
  check("bộ so sánh giữ mức sau 2 tick, nhận khối đá đỏ ở cạnh và bỏ qua cần gạt ở cạnh", delayed && analog && level(r, rPos) === 0);
  r.set([0, 1, 1], B.COMPARATOR, 2); r.set([0, 1, 2], B.CAULDRON, 2);
  r.wait(9); const compare = level(r, rPos) === 3;
  r.set(rPos, B.COMPARATOR, cellMeta(r.cell(rPos)) ^ R.COMPARATOR_SUBTRACT); r.wait(3);
  check("trừ cạnh đúng mức đi tới, so sánh giữ mức sau", compare && level(r, rPos) === 1);
  r.set([0, 1, 2], B.CAULDRON, 3); r.wait(8);
  check("hai mức bằng nhau cho 0 khi trừ, cho đủ mức khi so sánh", level(r, rPos) === 0 &&
    (() => { r.set(rPos, B.COMPARATOR, 3); r.wait(4); return level(r, rPos) === 3; })());
}
