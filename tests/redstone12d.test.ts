// (12d) Phễu, máy phân phát, máy thả, rương bẫy — theo NGHIỆM THU 12d (PLAN) và số trong client.jar.
import {
  B, CHEST_TRAPPED, DIM, MACHINE, NET, blockDrops, cellId, cellMeta, chestMeta, createItemEntity, matchGrid, mergeChest, placementCells,
  potionItemKey, signalAt, stack, switchMeta, type CircuitPos, type Slot,
} from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const game = new Game({ seed: "kiemtra-12d", world: "ram", port: 0, spawn: "fixed", admins: [], adminAll: true, debug: false, dataDir: null });
const conn = fakeConn();
game.message(conn.conn, JSON.stringify({ t: "hello", name: "Phu", password: "kiemtra1", version: NET.PROTOCOL_VERSION }));
const player = game.online()[0]!, r = game.realms[DIM.OVERWORLD]!;
const ox = 16 * ((Math.floor(game.spawn.x) >> 4) + 8), oz = 16 * ((Math.floor(game.spawn.z) >> 4) + 8), oy = 100;
const at = (x: number, y: number, z: number): CircuitPos => [ox + x, oy + y, oz + z];
const set = (p: CircuitPos, id: number, meta = 0): void => { r.w.cellLoading(...p); r.w.setCell(...p, id, meta); };
const box = (p: CircuitPos, id: number, meta = 0, slots: Slot[] = []): Slot[] => {
  set(p, id, meta);
  r.entities.placed(...p, id);
  const e = r.entities.obtain(...p, id)!;
  slots.forEach((s, i) => { e.slots[i] = s; });
  return e.slots;
};
const tick = (n = 1): void => {
  for (let i = 0; i < n; i++) { r.ticker.redstone.tick(); r.machines.hoppers.tick(); r.entities.tickFurnaces(1 / 20, () => undefined); }
};
const count = (slots: readonly Slot[], item?: string): number => slots.reduce((n, s) => n + (s && (!item || s.item === item) ? s.count : 0), 0);
const DOWN = 5, EAST = 3;

// --- công thức, đặt khối, rơi ra ---
check("công thức phễu, máy phân phát, máy thả, rương bẫy, móc bẫy dây đúng file recipe của client.jar",
  matchGrid(["iron_ingot", null, "iron_ingot", "iron_ingot", "chest", "iron_ingot", null, "iron_ingot", null], 3)?.out.item === "hopper" &&
  matchGrid(["cobble", "cobble", "cobble", "cobble", "bow", "cobble", "cobble", "redstone", "cobble"], 3)?.out.item === "dispenser" &&
  matchGrid(["cobble", "cobble", "cobble", "cobble", null, "cobble", "cobble", "redstone", "cobble"], 3)?.out.item === "dropper" &&
  matchGrid(["chest", "tripwire_hook", null, null], 2)?.out.item === "trapped_chest" &&
  matchGrid(["iron_ingot", null, null, "stick", null, null, "planks", null, null], 3)?.out.count === 2);
check("phễu đặt: bấm mặt bên thì miệng ra vào khối đó, bấm mặt trên thì ra xuống; máy phân phát quay về người đặt",
  placementCells(B.HOPPER, 0, 5, 0, 1, 0, 0, 0)?.[0]?.meta === 1 && placementCells(B.HOPPER, 0, 5, 0, 0, 1, 0, 0)?.[0]?.meta === DOWN &&
  placementCells(B.DISPENSER, 0, 5, 0, 0, 1, 0, 0, 0, undefined, -1)?.[0]?.meta === 4 &&
  placementCells(B.DROPPER, 0, 5, 0, 0, 1, 0, Math.PI / 2, 0, undefined, 0)?.[0]?.meta === EAST);
{
  const trapped = placementCells(B.CHEST, 0, 5, 0, 0, 1, 0, 0, 0, CHEST_TRAPPED)![0]!;
  const get = (x: number) => x === 1 ? B.CHEST | (chestMeta(trapped.meta & 3, 0) << 16) : x === -1 ? B.CHEST | ((chestMeta(trapped.meta & 3, 0) | CHEST_TRAPPED) << 16) : B.AIR;
  const pair = mergeChest(trapped, (x) => get(x));
  check("rương bẫy chỉ ghép với rương bẫy, giữ bit bẫy ở hai nửa; phá ra rương bẫy",
    !!(trapped.meta & CHEST_TRAPPED) && pair.length === 2 && pair.every(c => c.meta & CHEST_TRAPPED) && pair[1]!.x === -1 &&
    blockDrops(B.CHEST, trapped.meta, null, Math.random)[0]?.item === "trapped_chest" && blockDrops(B.CHEST, 0, null, Math.random)[0]?.item === "chest");
}

// --- phễu: rương trên → phễu → rương dưới, 8 tick game / món ---
{
  const top = box(at(0, 2, 0), B.CHEST, 0, [stack("cobble", 64)]);
  box(at(0, 1, 0), B.HOPPER, DOWN);
  const bottom = box(at(0, 0, 0), B.CHEST);
  tick(80);
  const moved = count(bottom);
  check("phễu dưới rương chuyển sang rương dưới 2,5 món / giây (8 tick game / món)", moved >= 9 && moved <= 11 && count(top) + moved + count(r.entities.obtain(...at(0, 1, 0), B.HOPPER)!.slots) === 64, `${moved} món / 4 giây`);
  set(at(1, 1, 0), B.LEVER, switchMeta(0, true)); // cần gạt đứng cạnh phễu (gắn trên nền)
  set(at(1, 0, 0), B.STONE);
  set(at(1, 1, 0), B.LEVER, switchMeta(0, true));
  tick(2);
  const locked = !!(cellMeta(r.w.getCell(...at(0, 1, 0))) & MACHINE.HOPPER_LOCKED), before = count(bottom);
  tick(40);
  check("cấp điện thì phễu khóa, không chuyển; tắt điện thì chạy lại", locked && count(bottom) === before &&
    (set(at(1, 1, 0), B.LEVER, switchMeta(0, false)), tick(40), count(bottom) > before));
}

// --- phễu hút vật phẩm rơi phía trên ---
{
  const slots = box(at(4, 0, 0), B.HOPPER, DOWN);
  set(at(4, -1, 0), B.STONE);
  r.items.list.push(createItemEntity(stack("dirt", 7), ox + 4.5, oy + 1.1, oz + 0.5, 0, 0, 0, 0));
  tick(1);
  check("phễu hút vật phẩm rơi ngay trên miệng", count(slots, "dirt") === 7 && !r.items.list.some(e => e.stack.item === "dirt"));
}

// --- lò tự động: phễu trên → nguyên liệu, phễu cạnh → nhiên liệu, phễu dưới lấy thành phẩm ---
{
  box(at(8, 2, 0), B.HOPPER, DOWN, [stack("cobble", 3)]);
  box(at(9, 1, 0), B.HOPPER, 1, [stack("coal", 2)]); // miệng ra hướng Tây vào lò
  const furnace = box(at(8, 1, 0), B.FURNACE);
  box(at(8, 0, 0), B.HOPPER, EAST);
  const out = box(at(9, 0, 0), B.CHEST);
  tick(20);
  const fed = furnace[0]?.item === "cobble" && (furnace[1]?.item === "coal" || r.entities.obtain(...at(8, 1, 0), B.FURNACE)!.kind === "furnace");
  tick(20 * 11);
  check("phễu nạp lò từ trên (nguyên liệu) và từ cạnh (nhiên liệu), phễu dưới lò lấy thành phẩm sang rương", fed && count(out, "stone") >= 1,
    `đá trong rương: ${count(out, "stone")}`);
}

// --- bộ so sánh đọc phễu: ngưỡng của máy phân loại (41 + 4 món = 2, thêm 1 món lọc = 3) ---
{
  const filter = box(at(12, 1, 0), B.HOPPER, DOWN, [stack("cobble", 41), stack("dirt"), stack("sand"), stack("gravel"), stack("planks")]);
  set(at(12, 0, 0), B.STONE);
  set(at(13, 0, 0), B.STONE);
  set(at(13, 1, 0), B.COMPARATOR, EAST); // mặt sau quay về phễu
  tick(4);
  const two = cellMeta(r.w.getCell(...at(13, 1, 0))) >> 4;
  filter[0]!.count = 42;
  r.containers.touched([at(12, 1, 0)]);
  tick(4);
  check("bộ so sánh đọc phễu lọc 41 + 4 món = 2, thêm một món lọc = 3", two === 2 && cellMeta(r.w.getCell(...at(13, 1, 0))) >> 4 === 3);
  const line = box(at(12, 2, 0), B.HOPPER, EAST, [stack("stone", 5), stack("cobble", 2)]);
  set(at(13, 2, 0), B.STONE); // miệng ra của phễu trên bị chặn (không phải khối chứa); phễu lọc ra xuống khối đá nên chỉ hút
  tick(24);
  check("phễu lọc đầy 5 ô chỉ hút thêm đúng loại đang có chỗ gộp: nhận đá cuội, để lại đá",
    count(filter, "cobble") === 44 && count(line, "stone") === 5 && count(line, "cobble") === 0,
    JSON.stringify({ filter: filter.map(s => s && `${s.item}:${s.count}`), line: line.map(s => s && `${s.item}:${s.count}`) }));
}

// --- hai phễu quay vào nhau: chuyển qua lại, khóa thì dừng ---
{
  const a = box(at(16, 1, 0), B.HOPPER, EAST, [stack("cobble", 4)]);
  const b = box(at(17, 1, 0), B.HOPPER, 1);
  set(at(16, 0, 0), B.STONE); set(at(17, 0, 0), B.STONE);
  let most = 0;
  for (let i = 0; i < 24; i++) { tick(1); most = Math.max(most, count(b)); }
  const moving = most > 0 && count(a) + count(b) === 4;
  set(at(17, 0, 0), B.REDSTONE_BLOCK); // khóa phễu b
  tick(2);
  const held = count(b);
  tick(40);
  check("hai phễu quay vào nhau chuyển đồ qua lại, tổng giữ nguyên; khóa phễu b thì nó giữ hết đồ a đẩy sang", moving && count(b) === 4 && count(a) === 0,
    `a ${count(a)} b ${count(b)} moving ${moving} held ${held}`);
}

// --- máy thả và máy phân phát: cạnh lên, trễ 4 tick, một món mỗi lần ---
const pulse = (lever: CircuitPos, times: number): void => {
  for (let i = 0; i < times; i++) { set(lever, B.LEVER, switchMeta(0, true)); tick(6); set(lever, B.LEVER, switchMeta(0, false)); tick(4); }
};
{
  const slots = box(at(20, 1, 0), B.DROPPER, EAST, [stack("cobble", 5)]);
  const into = box(at(21, 1, 0), B.CHEST);
  set(at(20, 0, 0), B.STONE); set(at(19, 0, 0), B.STONE);
  pulse(at(19, 1, 0), 2);
  set(at(19, 1, 0), B.LEVER, switchMeta(0, true));
  tick(4); // tick 1: máy nhận điện, hẹn sau TRIGGER_DURATION = 4 tick game
  const early = count(into);
  tick(1);
  check("máy thả: mỗi lần bật đẩy đúng 1 món vào rương trước mặt, 4 tick sau khi nhận điện; giữ điện không bắn tiếp",
    early === 2 && count(into) === 3 && count(slots) === 2 && (tick(20), count(into) === 3), `early ${early} into ${count(into)} slots ${count(slots)}`);
  set(at(21, 1, 0), B.AIR);
  set(at(19, 1, 0), B.LEVER, switchMeta(0, false)); tick(4);
  pulse(at(19, 1, 0), 1);
  check("máy thả không có khối chứa phía trước thì nhả món ra", r.items.list.some(e => e.stack.item === "cobble" && e.vx > 0));
}
{
  const fire = (item: Slot, front?: [number, number]): Slot[] => {
    const slots = box(at(24, 1, 0), B.DISPENSER, EAST, [item]);
    set(at(24, 0, 0), B.STONE); set(at(23, 0, 0), B.STONE);
    if (front) set(at(25, 1, 0), front[0], front[1]);
    pulse(at(23, 1, 0), 1);
    return slots;
  };
  const arrows = r.archery.list.length;
  fire(stack("arrow", 3));
  const arrow = r.archery.list[r.archery.list.length - 1];
  check("máy phân phát bắn tên theo mặt trước", r.archery.list.length === arrows + 1 && arrow?.kind === "arrow" && arrow.vx > 15 && arrow.pickup);
  fire(stack(potionItemKey("healing", "splash"), 1));
  check("máy phân phát ném thuốc ném", r.archery.list.some(a => a.kind === "potion" && a.vx > 0));
  const water = fire(stack("water_bucket"), [B.AIR, 0]);
  const poured = cellId(r.w.getCell(...at(25, 1, 0))) === B.WATER && water[0]?.item === "bucket";
  pulse(at(23, 1, 0), 1);
  check("máy phân phát đổ xô nước rồi lần sau múc lại", poured && water[0]?.item === "water_bucket" && cellId(r.w.getCell(...at(25, 1, 0))) !== B.WATER);
  const primed = r.explosions.primed.length;
  fire(stack("tnt", 2), [B.AIR, 0]);
  check("máy phân phát đặt TNT cháy ngòi", r.explosions.primed.length === primed + 1);
  r.explosions.primed.length = 0;
  set(at(25, 0, 0), B.FARMLAND, 1);
  const seeded = fire(stack("bone_meal", 4), [B.WHEAT, 0]);
  check("máy phân phát bón bột xương cho cây trước mặt", (cellMeta(r.w.getCell(...at(25, 1, 0))) & 7) > 0 && count(seeded) === 3);
  set(at(25, 1, 0), B.AIR);
  set(at(25, 0, 0), B.STONE);
  standAt(player, ox + 25.5, oy + 1, oz + 0.5);
  player.inv.armor[0] = null;
  fire(stack("iron_helmet"));
  check("máy phân phát mặc giáp cho người đứng trước", (player.inv.armor[0] as Slot)?.item === "iron_helmet");
  standAt(player, ox + 40.5, oy + 1, oz + 0.5);
  fire(stack("cobble", 2), [B.AIR, 0]);
  check("món không có hành vi riêng thì nhả ra như máy thả", r.items.list.some(e => e.stack.item === "cobble" && Math.abs(e.x - (ox + 25.2)) < 1));
}

// --- rương bẫy: mở thì phát điện = số người mở, cấp mạnh xuống khối dưới ---
{
  const chest = at(30, 2, 0);
  box(chest, B.CHEST, chestMeta(0, 0) | CHEST_TRAPPED);
  set(at(30, 1, 0), B.STONE); // khối dưới được cấp mạnh
  set(at(30, 0, 0), B.REDSTONE_LAMP); // đèn dưới khối: sáng nhờ cấp mạnh đi qua khối
  set(at(31, 2, 0), B.REDSTONE_LAMP); // đèn cạnh rương: cấp yếu
  set(at(31, 1, 0), B.STONE);
  tick(2);
  const dark = cellId(r.w.getCell(...at(30, 0, 0))) === B.REDSTONE_LAMP;
  standAt(player, ox + 30.5, oy + 3, oz + 1.5);
  r.containers.open(player, ...chest);
  tick(2);
  const level = signalAt((x, y, z) => r.w.getCell(x, y, z), chest).level;
  const lit = cellId(r.w.getCell(...at(30, 0, 0))) === B.REDSTONE_LAMP_ON && cellId(r.w.getCell(...at(31, 2, 0))) === B.REDSTONE_LAMP_ON;
  r.containers.close(player);
  tick(8);
  check("mở rương bẫy: phát mức 1 (một người), đèn dưới khối và đèn cạnh sáng; đóng thì tắt", dark && level === 1 && lit &&
    cellId(r.w.getCell(...at(30, 0, 0))) === B.REDSTONE_LAMP && cellMeta(r.w.getCell(...chest)) >> MACHINE.VIEWERS_SHIFT === 0);
}
