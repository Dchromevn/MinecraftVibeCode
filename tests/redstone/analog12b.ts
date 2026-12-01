import { B, NET, cellMeta, chestMeta, diodeLevel, circuitId, stack, type CircuitPos } from "../../shared/src/index.js";
import { Game } from "../../server/src/game.js";
import { check } from "../harness.js";
import { fakeConn, standAt } from "../netHelpers.js";

const game = new Game({ seed: "redstone12b", world: "ram", port: 0, spawn: "fixed", admins: [], adminAll: true, debug: true, dataDir: null });
const conn = fakeConn(), viewer = fakeConn();
game.message(conn.conn, JSON.stringify({ t: "hello", name: "Binh", password: "pass1234", version: NET.PROTOCOL_VERSION }));
game.message(viewer.conn, JSON.stringify({ t: "hello", name: "Lan", password: "pass5678", version: NET.PROTOCOL_VERSION }));
const [p, q] = game.online(), r = game.realmOf(p!);
const x = ((Math.floor(game.spawn.x) >> 4) + 6) * 16 + 15, y = 116, z = (Math.floor(game.spawn.z) >> 4) * 16 + 5;
const pos = (dx: number, dz = 0, dy = 0): CircuitPos => [x + dx, y + dy, z + dz];
const set = (at: CircuitPos, id: number, meta = 0): void => {
  r.w.cellLoading(...at);
  r.w.setCell(...at, id, meta);
};
const place = (at: CircuitPos, id: number, meta = 0): void => {
  set(at, id, meta);
  r.entities.placed(...at, id);
};
const read = (at: CircuitPos): number => r.w.getCell(...at);
const sig = (at: CircuitPos): number => diodeLevel(circuitId(read(at)), cellMeta(read(at)));
const run = (n = 5, simulate = false): void => {
  for (let i = 0; i < n; i++) {
    if (simulate) r.ticker.tick([]);
    r.ticker.redstone.tick();
  }
};
const use = ([x, y, z]: CircuitPos, sneak = false): void => {
  standAt(p!, x + 0.5, y, z + 2.5);
  game.message(conn.conn, JSON.stringify({ t: "use", hit: { x, y, z, nx: 0, ny: 1, nz: 0 }, sneaking: sneak, src: null, yaw: 0 }));
};
const hold = (item?: string, count = 1): void => { p!.inv.main[p!.inv.selected] = item ? stack(item, count) : null; };
const dirs = { east: 3, north: 2, west: 1 };

{
  const chest = pos(0), partner = pos(1), left = pos(-1), right = pos(2);
  place(chest, B.CHEST); set(left, B.COMPARATOR, dirs.west);
  run(); const empty = sig(left) === 0;
  use(chest);
  p!.inv.ext[0] = stack("stone");
  r.containers.changed(p!); run(); const one = sig(left) === 1;
  p!.inv.ext.fill(stack("stone", 64));
  r.containers.changed(p!); run(); const full = sig(left) === 15;
  r.containers.close(p!);
  check("rương đơn 0/1/15 khi trống, 1 món hoặc đủ 27 chồng", empty && one && full);

  set(chest, B.CHEST, chestMeta(2, 1)); place(partner, B.CHEST, chestMeta(2, 2));
  set(right, B.COMPARATOR, dirs.east); run();
  const paired = sig(left) === 8 && sig(right) === 8;
  use(chest);
  standAt(q!, x + 1.5, y, z + 2.5); r.containers.open(q!, ...partner);
  for (let i = 27; i < 54; i++) p!.inv.ext[i] = stack("stone", 64);
  r.containers.changed(p!); run();
  const openPaired = p!.inv.ext === q!.inv.ext && p!.inv.ext.length === 54 && sig(left) === 15 && sig(right) === 15;
  set(pos(1, 0, 1), B.STONE); run(); const blocked = sig(left) === 0 && sig(right) === 0;
  set(pos(1, 0, 1), B.AIR); run();
  check("rương đôi qua biên chunk đọc cả 54 ô và cập nhật khi hai người đang mở", paired && openPaired && blocked && sig(left) === 15 && sig(right) === 15);
  r.containers.close(q!); r.containers.close(p!);
}

{
  const comparator = pos(0, 3), through = pos(-1, 3), pot = pos(-2, 3);
  set(comparator, B.COMPARATOR, dirs.east); set(through, B.STONE); set(pot, B.CAULDRON, 2); run();
  const v = sig(comparator);
  set(pos(-1, 4), B.REPEATER, dirs.north); set(pos(-1, 5), B.REDSTONE_BLOCK); run(10);
  const overridden = sig(comparator) === 15;
  set(pos(-1, 5), B.AIR); run(10);
  const resumed = sig(comparator) === 2;
  set(through, B.GLASS); run();
  check("đọc qua một khối đặc, điện tới khối đó mức 15 ưu tiên, kính chặn đọc", v === 2 && overridden && resumed && sig(comparator) === 0);
  set(through, B.CAULDRON); hold("water_bucket"); use(through); run();
  const water = sig(comparator) === 3;
  hold("glass_bottle"); use(through); run();
  check("vạc đổi mức 3 → 2 khi múc chai", water && sig(comparator) === 2);

  const base = pos(-1, 6), frame = pos(-2, 6), output = pos(0, 6);
  set(output, B.COMPARATOR, dirs.east); set(base, B.STONE); set(frame, B.ITEM_FRAME, dirs.west); run();
  const empty = sig(output) === 0;
  hold("diamond", 2); use(frame); run();
  const one = sig(output) === 1 && p!.inv.held?.count === 1;
  for (let i = 0; i < 7; i++) use(frame);
  run();
  game.message(viewer.conn, JSON.stringify({ t: "sub", add: [frame[0] >> 4, frame[2] >> 4], remove: [] }));
  const remote = viewer.msgs.some(m => m.t === "chunk" && m.frames?.some(f => f[0] === frame[0] && f[3] === "diamond"));
  const eight = sig(output) === 8;
  hold(); use(frame, true); run();
  check("khung có vật phẩm báo 1–8 theo góc và gửi vật phẩm cho client đăng ký chunk", empty && one && eight && remote &&
    sig(output) === 0 && p!.inv.count("diamond") >= 1);
  set(frame, B.WING_DISPLAY, dirs.east); run(); const opposite = sig(output) === 0;
  set(frame, B.WING_DISPLAY, dirs.west); run();
  check("chỉ đọc khung gắn đúng phía đối diện, tương thích khung cánh bay sẵn có", opposite && sig(output) === 1);
}

{
  const furnace = pos(-1, 9), comparator = pos(0, 9);
  place(furnace, B.FURNACE); set(comparator, B.COMPARATOR, dirs.east); use(furnace);
  p!.inv.ext[2] = stack("iron_ingot", 64);
  r.containers.changed(p!); run(); const smelted = sig(comparator) === 5;
  p!.inv.ext[2] = null;
  p!.inv.ext[0] = stack("cobble"); p!.inv.ext[1] = stack("coal", 64);
  r.containers.changed(p!); run(220, true);
  check("đọc độ đầy lò và giữ cập nhật khi tự nung", smelted && sig(comparator) === 5 && r.entities.get(...furnace)?.slots[2]?.item === "stone");
  r.containers.close(p!);

  const brew = pos(-1, 10), analogBrew = pos(0, 10);
  place(brew, B.BREWING_STAND); set(analogBrew, B.COMPARATOR, dirs.east); use(brew);
  p!.inv.ext[0] = stack("water_bottle");
  r.containers.changed(p!); run(); const brewing = sig(analogBrew) === 3;
  r.containers.close(p!);
  const box = pos(-1, 11), analogBox = pos(0, 11);
  place(box, B.SHULKER_BOX); set(analogBox, B.COMPARATOR, dirs.east); use(box);
  p!.inv.ext[0] = stack("diamond_sword");
  r.containers.changed(p!); run(); const shulker = sig(analogBox) === 1;
  r.containers.close(p!);
  check("giá ủ và hộp sò dùng số ô thật và chồng tối đa của từng món", brewing && shulker);

  const anchor = pos(-1, 12), anchorRead = pos(0, 12);
  set(anchorRead, B.COMPARATOR, dirs.east);
  const charges = [0, 3, 7, 11, 15].map((_, n) => { set(anchor, B.RESPAWN_ANCHOR, n); run(); return sig(anchorRead); });
  check("mỏ neo có dãy mức 0, 3, 7, 11, 15", charges.join(",") === "0,3,7,11,15");
}

{
  const composter = pos(-1, 14), out = pos(0, 14);
  set(composter, B.COMPOSTER); set(out, B.COMPARATOR, dirs.east); run(2, true);
  hold("seeds", 3); use(composter); run();
  const filled = sig(out) === 1 && p!.inv.held?.count === 2;
  set(composter, B.COMPOSTER, 7); run(19, true); const wait = sig(out) === 7;
  run(4, true); const ready = sig(out) === 8;
  hold(); use(composter); run();
  check("thùng ủ nhận hạt, chờ đúng 20 tick trước mức 8, lấy bột xương về mức 0", filled && wait && ready && sig(out) === 0 &&
    r.items.list.some(i => i.stack.item === "bone_meal"));
}
