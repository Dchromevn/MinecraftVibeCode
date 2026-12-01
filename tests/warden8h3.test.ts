import { B, DEEP_DARK as D, NET, SCULK, VIBRATION as V, WARDEN as W, WARDEN_POSE as P, XP,
  decodeMobs, mobRay, stack } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import type { Mob } from "../server/src/mobs/mob.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const g = new Game({ seed: "warden-8h3", world: "ram", dataDir: null, debug: false, spawn: "fixed", admins: [], port: 0 });
const f = fakeConn(), send = (msg: object) => g.message(f.conn, JSON.stringify(msg));
send({ t: "hello", name: "An", password: "sculk123", version: NET.PROTOCOL_VERSION });
const p = g.online()[0]!, r = g.realms[0]!, mobs = r.life.mobs, sculk = r.sculk, y = 105;
const set = (x: number, z: number, id: number, py = y, meta = 0) => r.w.setCell(x, py, z, id, meta);
const waitShriek = (ticks: number) => { for (let i = 0; i < ticks; i++) sculk.tick(); };
const tick = (ticks: number) => { for (let i = 0; i < ticks; i++) mobs.tick(15); };
const wardens = () => mobs.list.filter(m => m.def.key === "warden" && !m.dead);
const away = () => standAt(p, 31.5, y, 31.5);
const birth = (x: number, z: number): Mob => mobs.spawn("warden", x + 0.5, y, z + 0.5, { emerge: false });
r.w.cellLoading(8, y, 8);
for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
  set(x, z, B.STONE, y - 1);
  for (let dy = 0; dy < 5; dy++) set(x, z, B.AIR, y + dy);
}

set(8, 8, B.SCULK_SHRIEKER, y, D.CAN_SUMMON);
const step = () => { standAt(p, 8.5, y + 0.5, 8.5); sculk.vibrations.stepOn(p); };
for (let i = 0; i < 3; i++) {
  step();
  away();
  waitShriek(SCULK.WARNING_COOLDOWN_S * NET.SERVER_TICK_RATE);
}
check("ba lần cảnh báo đầu không sinh Warden", p.sculkWarning === 3 && !wardens().length);
step();
waitShriek(SCULK.SHRIEK_TICKS - 1);
const before = wardens().length;
waitShriek(1);
const first = wardens()[0]!;
check("cảnh báo mức 4 sinh sau 90 tick tại chỗ có sàn và cao 3 block", !before && wardens().length === 1 &&
  p.sculkWarning === 4 && first.warden?.pose === P.EMERGE && first.health === W.HEALTH &&
  mobs.paths.standable(Math.floor(first.x), Math.floor(first.y), Math.floor(first.z), W.CLEARANCE));
check("khi trồi bất tử và có hộp va chạm thấp một block", first.height === W.LOW_HEIGHT &&
  !mobs.hurt(first, 15, "player", { by: p }) &&
  mobRay(first.def, first.x, first.y, first.z, 1, 0, 0, 0, [first.x - 2, first.y + 2, first.z], [1, 0, 0], P.EMERGE) === null);
mobs.sync(p);
const spawnWire = f.bins.map(b => decodeMobs(b)).flatMap(d => d?.up ?? []).find(n => n.id === first.id);
check("gói MOBS mang hoạt ảnh và thời gian còn lại lúc trồi lên", spawnWire?.extra === P.EMERGE &&
  spawnWire.variant >>> 8 === W.EMERGE_TICKS && spawnWire.hp === W.HEALTH && f.msgs.some(m => m.t === "wardenFx" && m.kind === "emerge"));
p.state.fxDarkS = 0;
tick(W.DARK_PULSE_TICKS);
check("Bóng tối bắt đầu ở giây thứ sáu khi Warden vẫn đang trồi", p.state.fxDarkS === W.DARK_S && first.warden?.pose === P.EMERGE);
away();
waitShriek(SCULK.WARNING_COOLDOWN_S * NET.SERVER_TICK_RATE);
step();
waitShriek(SCULK.SHRIEK_TICKS);
check("trong 48 block có Warden thì không kích thêm sculk gào", wardens().length === 1 && p.sculkCooldownS === 0);
tick(W.EMERGE_TICKS - W.DARK_PULSE_TICKS);
mobs.hurt(first, W.HEALTH, "player", { by: p });
away(); waitShriek(1); step();
waitShriek(SCULK.SHRIEK_TICKS - 1);
const noEarlyRespawn = !wardens().length;
waitShriek(1);
check("Warden đã chết, cảnh báo vẫn mức 4 và lần gào kế tiếp có thể gọi con mới sau 90 tick", first.dead &&
  p.sculkWarning === 4 && noEarlyRespawn && wardens().length === 1);
mobs.remove(wardens()[0]!);
r.items.list.length = 0;
away(); waitShriek(SCULK.WARNING_COOLDOWN_S * NET.SERVER_TICK_RATE);
away(); waitShriek(1); step();
set(8, 8, B.AIR);
check("phá sculk gào đang ở mức 4 thì gọi ngay", wardens().length === 1);
mobs.remove(wardens()[0]!);
set(8, 8, B.SCULK_SHRIEKER);
away(); waitShriek(1); step(); waitShriek(SCULK.SHRIEK_TICKS);
check("sculk gào do người chơi đặt không gọi Warden dù cảnh báo đang 4", !wardens().length);
set(8, 8, B.AIR);

const calm = birth(3, 7), s = calm.warden!;
standAt(p, 12.5, y, 7.5);
p.state.sneaking = true;
sculk.emit(p, V.CONSUME, p);
check("đang lẻn không bị Warden nghe rung động thường", s.sound === null);
p.state.sneaking = false;
for (let py = y; py < y + 3; py++) set(8, 7, B.WOOL, py);
sculk.emit(p, V.STEP, p);
check("len chặn rung động truyền tới Warden", s.sound === null);
for (let py = y; py < y + 3; py++) set(8, 7, B.AIR, py);
const impact = { x: 8.5, y, z: 8.5 };
const launch = { x: p.x, y: p.y, z: p.z };
sculk.emit(impact, V.LAND, p, undefined, { projectileOrigin: launch });
const delayed = s.sound !== null && s.anger.size === 0;
tick(9);
const start = calm.x;
check("Warden nhận tiếng đạn sau thời gian bay, thêm 10 giận và tìm tới chỗ va", delayed && s.anger.get(p) === W.ANGER_PROJECTILE && s.investigate?.x === impact.x);
tick(12);
check("Warden mù di chuyển theo nguồn tiếng động", calm.x > start);
tick(W.HEARING_COOLDOWN_TICKS);
sculk.emit(impact, V.LAND, p, undefined, { projectileOrigin: launch });
tick(12);
check("đạn thứ hai cùng nguồn trong 5 giây tính +35", (s.anger.get(p) ?? 0) >= 40);
tick(W.HEARING_COOLDOWN_TICKS);
sculk.emit(impact, V.LAND, p, undefined, { projectileOrigin: { x: -60, y, z: 8 } });
const beforeFar = s.anger.get(p)!;
tick(12);
check("đạn xuất phát ngoài 30 block vẫn gây tiếng nhưng không thêm giận", s.anger.get(p)! <= beforeFar);

standAt(p, calm.x, y, calm.z);
s.nextTouch = s.age + 1000;
s.nextSniff = s.age;
tick(1);
const sniffing = s.pose === P.SNIFF;
tick(W.SNIFF_TICKS);
check("Warden có hoạt ảnh ngửi rồi cộng giận người gần nhất", sniffing && (s.anger.get(p) ?? 0) >= 65);
mobs.remove(calm);

const melee = birth(5, 8), mind = melee.warden!;
standAt(p, 7, y, 8.5);
p.lookYaw = Math.PI / 2;
p.blocking = true;
p.blockSince = 0;
p.inv.offhand[0] = stack("shield");
r.combat.clock = () => 10000;
const prevHealth = p.health;
mobs.hurt(melee, 1, "player", { by: p, from: p, kb: 1 });
check("đánh Warden trong 5 block bỏ gầm, cộng 100 giận và không đẩy lùi", mind.target === p && mind.pose === P.IDLE &&
  mind.anger.get(p) === W.ANGER_HURT && melee.body.vx === 0 && melee.body.vy === 0);
tick(W.MELEE_TICKS);
check("trúng khiên làm vô hiệu hóa 5 giây", p.shieldOffUntil === 15000 && p.health === prevHealth &&
  f.msgs.some(m => m.t === "shieldOff" && m.s === 5));
tick(W.MELEE_TICKS);
check("đòn cận chiến không bị chặn gây 30 sát thương trước giáp", p.dead && p.state.lastHurt === W.MELEE_DAMAGE);
check("nhịp đánh theo client.jar: cận chiến hồi 18 tick, sóng âm hồi 40 tick sau 60 tick hành động",
  W.MELEE_TICKS === 18 && W.SONIC_COOLDOWN_TICKS === 40 && W.SONIC_DURATION_TICKS === 60 && W.CHARGE_TICKS === 34);
p.reset(p.x, y, p.z);
mobs.remove(melee);

const sonic = birth(4, 8), aim = sonic.warden!;
standAt(p, 12.5, y, 8.5);
for (let z = 0; z < 16; z++) for (let py = y; py < y + 4; py++) set(8, z, B.STONE, py);
p.state.health = 20;
p.state.fxDarkS = 0;
p.state.armorPoints = 20;
p.state.encPrt = 20;
p.inv.offhand[0] = stack("shield");
p.blocking = true;
aim.add(p, W.ANGRY);
tick(1);
const roar = aim.pose === P.ROAR;
tick(W.SONIC_MIN_TARGET_TICKS - 1);
const noEarly = aim.pose !== P.SONIC && p.health === 20;
tick(1);
const charging = aim.pose === P.SONIC;
tick(W.CHARGE_TICKS - 1);
const noChargeHit = p.health === 20;
tick(1);
check("đủ giận thì gầm, rồi nạp sóng âm sau 10 giây và đủ 34 tick", roar && noEarly && charging && noChargeHit &&
  f.msgs.some(m => m.t === "wardenFx" && m.kind === "charge"));
check("sóng âm xuyên đá, bỏ qua khiên và Bảo vệ, gây đúng 10 máu", p.health === 10 && p.blocking &&
  f.msgs.some(m => m.t === "wardenFx" && m.kind === "sonic"));
check("Warden gây Bóng tối 13 giây theo chu kỳ", p.state.fxDarkS === W.DARK_S);
p.state.fxNightS = 7;
p.stateDirty = false;
send({ t: "chat", text: "/admin on" });
check("bật quản trị xóa ngay Bóng tối và đồng bộ, giữ hiệu ứng khác", p.admin && Number(p.state.fxDarkS) === 0 && p.stateDirty && p.state.fxNightS === 7);
tick(1);
check("bật quản trị xóa nghi phạm và cơn giận", aim.target === null && !aim.anger.has(p));
tick(W.DARK_PULSE_TICKS);
check("quản trị viên trong tầm Warden miễn đợt Bóng tối mới", Number(p.state.fxDarkS) === 0);
send({ t: "chat", text: "/admin off" });
const staysClear = !p.admin && Number(p.state.fxDarkS) === 0;
tick(W.DARK_PULSE_TICKS);
check("về sinh tồn không mang Bóng tối cũ và nhận lại từ đợt kế tiếp", staysClear && p.state.fxDarkS === W.DARK_S);
away();
check("lửa và dung nham không làm Warden mất máu", !mobs.hurt(sonic, 100, "fire") && !mobs.hurt(sonic, 100, "lava") && sonic.health === 500);
sonic.looting = 3;
mobs.hurt(sonic, W.HEALTH, "player", { by: p });
check("Warden chết rơi đúng một xúc tác và 5 XP", r.items.list.filter(e => e.stack.item === "sculk_catalyst").reduce((n, e) => n + e.stack.count, 0) === 1 &&
  r.items.list.filter(e => e.stack.item === XP.ORB_KEY).reduce((n, e) => n + e.stack.count, 0) === W.XP);

set(9, 4, B.WATER);
mobs.spawn("warden", 9.5, y, 4.5);
check("Warden sinh trong chất lỏng biến mất ngay", wardens().length === 0);
const quiet = birth(10, 6);
tick(W.DESPAWN_TICKS - 1);
const stillHere = wardens().includes(quiet) && quiet.warden!.pose !== P.DIG;
tick(1);
const digging = quiet.warden!.pose === P.DIG && !mobs.hurt(quiet, 15, "player", { by: p });
tick(W.DIG_TICKS);
check("sau 60 giây yên lặng Warden đào xuống rồi biến mất", stillHere && digging && !wardens().includes(quiet));

set(12, 5, B.STONE, y + 2);
check("tìm đường từ chối lối hai block và chấp nhận lối ba block", !mobs.paths.standable(12, y, 5, W.CLEARANCE) &&
  mobs.paths.standable(13, y, 5, W.CLEARANCE));

const boss = birth(4, 5), cow = mobs.spawn("cow", 4.5, y, 2.5);
standAt(p, 6.5, y, 5.5);
mobs.sync(p);
const fullHp = decodeMobs(f.bins.at(-1)!)?.up;
check("gói chung giữ máu 500 của Warden và vị trí sinh vật thường", fullHp?.some(m => m.id === boss.id && m.hp === W.HEALTH) === true &&
  fullHp.some(m => m.id === cow.id && m.hp === undefined && m.z === cow.z));
mobs.hurt(boss, 25, "other");
mobs.sync(p);
const lostHp = decodeMobs(f.bins.at(-1)!)?.up.find(m => m.id === boss.id)?.hp;
check("đổi máu vẫn gửi cập nhật dù Warden đứng yên", lostHp === 475);
mobs.remove(boss);
mobs.remove(cow);

standAt(p, 12.5, y, 12.5);
send({ t: "chat", text: "/admin on" });
send({ t: "chat", text: "/summon warden" });
check("quản trị viên gọi Warden qua lệnh /summon", wardens().length === 1 && wardens()[0]?.warden?.pose === P.EMERGE);
