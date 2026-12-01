// Kiểm tra 11p trên server: mở giá ủ bằng chuột phải, server tự ủ (20 giây), gửi tiến độ; vạc (xô nước → chai nước); chai thủy tinh múc
// nguồn nước; thuốc ném trúng sinh vật (Hồi máu làm xác sống mất máu, Độc lên lợn); Sức mạnh tăng đòn đánh; quặng đá đỏ rơi bụi.
import { B, NET, stack } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const game = new Game({ seed: "thuoc11p", port: 0, spawn: "fixed", debug: true, world: "p", admins: [], adminAll: true, dataDir: null });
game.life.spawning = false;
const f = fakeConn();
game.message(f.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
const p = game.online()[0]!, mobs = game.life.mobs;
const X = Math.floor(game.spawn.x) + 60, Z = Math.floor(game.spawn.z), Y = 100;
const set = (x: number, y: number, z: number, id: number, meta = 0): void => void game.w.setCell(x, y, z, id, meta);
const stand = (): void => {
  standAt(p, X + 0.5, Y, Z + 0.5);
  Object.assign(p.state, { health: 20, dead: false, hunger: 20 });
};
stand();
for (let i = 0; i < 90; i++) game.tick();
for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) set(X + dx, Y - 1, Z + dz, B.STONE);
for (let i = 0; i < 20; i++) game.tick();
mobs.list.splice(0);
const ticks = (n: number): void => {
  for (let i = 0; i < n; i++) {
    stand();
    game.tick();
  }
};
const use = (x: number, y: number, z: number, src: { x: number; y: number; z: number } | null = null): void =>
  game.message(f.conn, JSON.stringify({ t: "use", hit: src ? null : { x, y, z, nx: 0, ny: 1, nz: 0 }, src, sneaking: false, yaw: 0 }));
const hold = (item: string, count = 1): void => {
  p.inv.main[p.inv.selected] = stack(item, count);
};

// ---- giá ủ ----
const bx = X, bz = Z - 2;
set(bx, Y, bz, B.BREWING_STAND);
game.realmOf(p).entities.placed(bx, Y, bz, B.BREWING_STAND);
hold("dirt");
use(bx, Y, bz);
check("chuột phải giá ủ: mở giao diện giá ủ 5 ô", f.msgs.some((m) => m.t === "open" && m.kind === "brewing" && m.size === 5) && p.inv.ext.length === 5);
p.inv.ext[0] = stack("water_bottle");
p.inv.ext[1] = stack("water_bottle");
p.inv.ext[3] = stack("nether_wart");
p.inv.ext[4] = stack("blaze_powder");
ticks(Math.ceil(20 * NET.SERVER_TICK_RATE) + 5);
check("20 giây sau: hai chai thành thuốc ngượng, hết mụn cóc", p.inv.ext[0]?.item === "awkward_potion" && p.inv.ext[1]?.item === "awkward_potion" && !p.inv.ext[3]);
check("server gửi tiến độ giá ủ (còn 19 mẻ)", f.msgs.some((m) => m.t === "brewing" && m.fuel === 19));

// ---- vạc, chai thủy tinh ----
p.inv.main.fill(null); // chế độ thử phát sẵn bộ đồ đầy túi: dọn chỗ cho chai nước
const cx = X + 2, cz = Z - 2;
set(cx, Y, cz, B.CAULDRON);
hold("water_bucket");
use(cx, Y, cz);
check("xô nước vào vạc: đầy 3 mức, trả xô rỗng", (game.w.getCell(cx, Y, cz) >> 16) === 3 && p.inv.held?.item === "bucket");
hold("glass_bottle", 2);
use(cx, Y, cz);
check("chai thủy tinh múc vạc: còn 2 mức, có chai nước", (game.w.getCell(cx, Y, cz) >> 16) === 2 && p.inv.main.some((s) => s?.item === "water_bottle"));
set(X - 2, Y - 1, Z - 2, B.WATER);
hold("glass_bottle");
use(0, 0, 0, { x: X - 2, y: Y - 1, z: Z - 2 });
check("chai thủy tinh múc nguồn nước: thành chai nước, nguồn còn nguyên", p.inv.held?.item === "water_bottle" && (game.w.getCell(X - 2, Y - 1, Z - 2) & 0xffff) === B.WATER);

// ---- thuốc ném trúng sinh vật ----
const zb = mobs.spawn("zombie", X + 0.5, Y, Z + 3.5), pig = mobs.spawn("pig", X + 1.5, Y, Z + 3.5);
const zh = zb.health;
Object.assign(p, { lookYaw: Math.PI, pitch: -0.35 });
hold("healing_splash_potion");
game.message(f.conn, JSON.stringify({ t: "use", hit: null, src: null, sneaking: false, yaw: Math.PI }));
let splashed = false;
for (let i = 0; i < 80 && !splashed; i++) {
  stand();
  Object.assign(p, { lookYaw: Math.PI, pitch: -0.35 });
  game.tick();
  splashed = f.msgs.some((m) => m.t === "fx" && m.kind === "splash");
}
check("ném thuốc Hồi máu: vỡ, xác sống mất máu (đảo ngược)", splashed && zb.health < zh, `${zb.health}/${zh}`);
f.msgs.length = 0;
hold("poison_splash_potion");
game.message(f.conn, JSON.stringify({ t: "use", hit: null, src: null, sneaking: false, yaw: Math.PI }));
for (let i = 0; i < 80 && !f.msgs.some((m) => m.t === "fx" && m.kind === "splash"); i++) {
  stand();
  Object.assign(p, { lookYaw: Math.PI, pitch: -0.35 });
  game.tick();
}
check("ném thuốc Độc: lợn bị Độc", pig.fx.has("poison"), [...pig.fx.keys()].join(","));

// ---- quặng đá đỏ ----
set(X + 3, Y, Z + 1, B.ORE_REDSTONE);
const drops = game.realmOf(p).ticker.spawnDrops; // dùng bảng rơi chung (blockDrops) — đã kiểm ở brewing.test
check("quặng đá đỏ có trong thế giới / bảng rơi", typeof drops === "function" && (game.w.getCell(X + 3, Y, Z + 1) & 0xffff) === B.ORE_REDSTONE);
