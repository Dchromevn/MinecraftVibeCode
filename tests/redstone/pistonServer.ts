import {
  B, NET, PISTON, blockIndex, boxBlocked, createItemEntity, decodeState, playerBox, stack, type CircuitPos,
} from "../../shared/src/index.js";
import { Prediction } from "../../client/src/player/prediction.js";
import { Game } from "../../server/src/game.js";
import { sendTick } from "../../server/src/sync.js";
import { check } from "../harness.js";
import { fakeConn, standAt } from "../netHelpers.js";

const game = new Game({ seed: "kiemtra-12c", world: "ram", port: 0, spawn: "fixed", admins: [], adminAll: true, debug: false, dataDir: null });
const playerConn = fakeConn(), observerConn = fakeConn();
game.message(playerConn.conn, JSON.stringify({ t: "hello", name: "Minh", password: "kiemtra1", version: NET.PROTOCOL_VERSION }));
game.message(observerConn.conn, JSON.stringify({ t: "hello", name: "Lan", password: "kiemtra2", version: NET.PROTOCOL_VERSION }));
const [player, viewer] = game.online(), r = game.realmOf(player!);
const x = 16 * ((Math.floor(game.spawn.x) >> 4) + 6) + 14, y = 110, z = Math.floor(game.spawn.z);
const set = (at: CircuitPos, id: number, meta = 0): void => {
  r.w.cellLoading(...at);
  r.w.setCell(...at, id, meta);
};
const p = (dx: number, dy = 0, dz = 0): CircuitPos => [x + dx, y + dy, z + dz];
for (let dz = -1; dz <= 5; dz++) for (let dx = -1; dx <= 5; dx++) set(p(dx, -1, dz), B.STONE);
const read = (a: number, b: number, c: number): number => r.w.getCell(a, b, c);
const send = (): void => sendTick([player!, viewer!], r.w.takeChanges(), r.movement, r.items, undefined, r.entities, r.pistonMotions.splice(0));
const emitted: number[] = [];
r.sculk.block = (_at, frequency): void => { emitted.push(frequency); };
const sub = [x >> 4, z >> 4, (x + 2) >> 4, z >> 4];
game.message(playerConn.conn, JSON.stringify({ t: "sub", add: sub, remove: [] }));
game.message(observerConn.conn, JSON.stringify({ t: "sub", add: sub, remove: [] }));

set(p(0), B.PISTON, 3); set(p(1), B.STONE);
standAt(player!, x + 2.35, y, z + 0.5); standAt(viewer!, x + 0.5, y, z - 3);
const old = { ...player!.state };
const mob = r.life.mobs.spawn("pig", x + 2.6, y, z + 0.5);
const item = createItemEntity(stack("cobble"), x + 2.55, y, z + 0.5);
r.items.list.push(item);
player!.lastSeq = 6;
set(p(-1), B.REDSTONE_BLOCK);
r.ticker.redstone.tick(); send();
check("server đẩy người chơi, sinh vật, đồ rơi sang ô trống xuyên biên chunk",
  player!.x > x + 3 && mob.x > x + 3 && item.x > x + 3 && !boxBlocked(read, playerBox(player!.state)));
const bodyState = playerConn.bins.map(decodeState).find(s => s?.external);
const pred = new Prediction(read);
pred.lastAck = 6;
check("client nhận hiệu chỉnh cưỡng bức ở cùng số xác nhận phím", !!bodyState &&
  pred.reconcile(bodyState.seq, bodyState.state, bodyState.external)?.x === player!.x && player!.x > old.x);
const slides = observerConn.msgs.flatMap(m => m.t === "blocks" ? m.pistons ?? [] : []);
check("người chơi thứ hai nhận tọa độ gốc, khối và trạng thái đích để nội suy", slides.length === 1 &&
  slides[0]?.extending === true && slides[0]?.base[0] === x && slides[0]?.blocks[0]?.[0] === x + 1);
const saved = r.w.takeSaves();
const dest = saved.find(c => c.cx === (x + 2) >> 4 && c.cz === z >> 4);
check("lưu giữa hoạt ảnh giữ kết quả cuối ở định dạng chunk hiện có",
  dest?.data[blockIndex((x + 2) & 15, y, z & 15)] === B.STONE);
set(p(-1), B.AIR);
for (let i = 0; i < 5; i++) r.ticker.redstone.tick();
send();
// Số lấy từ client.jar (VibrationSystem): block_activate 10 khi đẩy, block_deactivate 9 khi rút — không so hằng số với chính nó.
check("đẩy lan rung động sculk mức 10, rút lan mức 9 (client.jar)", PISTON.VIBRATION_EXTEND === 10 && PISTON.VIBRATION_RETRACT === 9 &&
  emitted.indexOf(10) >= 0 && emitted.indexOf(9) > emitted.indexOf(10) && !emitted.includes(11));

set(p(0, 0, 4), B.PISTON, 4); set(p(0, 1, 4), B.SLIME_BLOCK);
standAt(player!, x + 0.5, y + 2, z + 4.5);
set(p(0, -1, 4), B.REDSTONE_BLOCK);
r.ticker.redstone.tick(); send();
check("pít-tông đẩy khối nhầy lên, người đứng trên được hất cao", player!.y >= y + 3 && player!.state.vy === PISTON.LAUNCH_SPEED);
