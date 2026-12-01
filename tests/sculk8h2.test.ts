import { B, DEEP_DARK as D, NET, SCULK, VIBRATION as V, XP, cellId, cellMeta, decodeState, encodeState } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { check } from "./harness.js";
import { fakeConn, standAt } from "./netHelpers.js";

const game = new Game({ seed: "sculk-8h2", world: "ram", dataDir: null, debug: false, spawn: "fixed", admins: [], port: 0 });
const r = game.realms[0]!, s = r.sculk, vibration = s.vibrations, y = 105;
const add = (name: string) => {
  const c = fakeConn();
  const send = (m: object) => game.message(c.conn, JSON.stringify(m));
  send({ t: "hello", name, password: "sculk123", version: NET.PROTOCOL_VERSION });
  return { ...c, send, p: game.online().find(o => o.name === name)! };
};
const a = add("An"), b = add("Ba");
const put = (x: number, z: number, id: number, meta = 0, yy = y) => r.w.setCell(x, yy, z, id, meta);
const get = (x: number, z: number, yy = y) => r.w.getCell(x, yy, z);
const advance = (n: number) => { for (let i = 0; i < n; i++) s.tick(); };

r.w.cellLoading(8, y, 8);
for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
  put(x, z, B.STONE, 0, y - 1);
  put(x, z, B.AIR);
  put(x, z, B.AIR, 0, y + 1);
}
standAt(a.p, 4.5, y, 5.5);
standAt(b.p, 12.5, y, 9.5);
put(8, 5, B.SCULK_SENSOR);

a.p.state.sneaking = true;
s.emit(a.p, V.STEP, a.p);
a.p.state.sneaking = false;
put(6, 5, B.WOOL);
s.emit(a.p, V.STEP, a.p);
put(6, 5, B.AIR);
put(4, 5, B.CARPET);
standAt(a.p, 4.5, y + 1 / 16, 5.5);
s.emit(a.p, V.STEP, a.p);
advance(8);
check("đi lẻn, len chắn tia và đi trên thảm không kích hoạt cảm biến", cellMeta(get(8, 5)) === 0 &&
  !a.msgs.some(m => m.t === "sculkFx" && m.kind === "vibration"));
put(4, 5, B.AIR);
standAt(a.p, 4.5, y, 5.5);
s.emit(a.p, V.STEP, a.p);
const signal = a.msgs.find(m => m.t === "sculkFx" && m.kind === "vibration");
check("phát hạt đi đúng từ bước chân tới cảm biến và có tần số 1", signal?.t === "sculkFx" && signal.kind === "vibration" &&
  signal.frequency === V.STEP && signal.ticks === 5 && signal.to[0] === 8.5);
advance(4);
const before = cellMeta(get(8, 5));
advance(1);
const active = cellMeta(get(8, 5));
advance(SCULK.SENSOR_TICKS);
const cooldown = cellMeta(get(8, 5));
advance(SCULK.SENSOR_COOLDOWN);
check("cảm biến có thời gian truyền, sáng 30 tick rồi hồi 10 tick", before === 0 && active === D.ACTIVATED &&
  cooldown === D.COOLDOWN && cellMeta(get(8, 5)) === 0);

put(11, 5, B.SCULK_SHRIEKER, D.CAN_SUMMON);
put(10, 5, B.WOOL);
s.emit(a.p, V.STEP, a.p);
advance(5);
check("len chặn tín hiệu từ cảm biến sang sculk gào", a.p.sculkWarning === 0);
put(10, 5, B.AIR);
advance(SCULK.SENSOR_TICKS + SCULK.SENSOR_COOLDOWN);
s.emit(a.p, V.STEP, a.p);
advance(5);
check("cảm biến nhận tín hiệu người chơi, sculk gào tăng cảnh báo cả nhóm", a.p.sculkWarning === 1 &&
  b.p.sculkWarning === 1 && !!(cellMeta(get(11, 5)) & D.SHRIEKING) && a.p.state.fxDarkS === 0);
advance(SCULK.SHRIEK_TICKS);
const decoded = decodeState(encodeState(0, a.p.state));
check("sau 90 tick gào, người chơi nhận Bóng tối 12 giây qua gói trạng thái", a.p.state.fxDarkS === 12 &&
  b.p.state.fxDarkS === 12 && decoded?.state.fxDarkS === 12 && cellMeta(get(11, 5)) === D.CAN_SUMMON);
standAt(a.p, 11.5, y + 0.5, 5.5);
s.vibrations.stepOn(a.p);
check("đang hồi 10 giây thì giẫm lại không lên mức", a.p.sculkWarning === 1);
standAt(a.p, 4.5, y, 5.5);
advance(NET.SERVER_TICK_RATE * SCULK.WARNING_COOLDOWN_S);
standAt(a.p, 11.5, y + 0.5, 5.5);
a.p.state.sneaking = true;
vibration.stepOn(a.p);
check("giẫm sculk gào khi đang lẻn vẫn tăng mức", Number(a.p.sculkWarning) === 2 && Number(b.p.sculkWarning) === 2);
standAt(a.p, 4.5, y, 5.5);
advance(NET.SERVER_TICK_RATE * SCULK.WARNING_DECAY_S);
check("sau 10 phút im lặng giảm một mức", a.p.sculkWarning === 1 && b.p.sculkWarning === 1);

b.p.state.fxDarkS = a.p.state.fxDarkS = 0;
put(13, 9, B.SCULK_SHRIEKER, 0);
standAt(b.p, 13.5, y + 0.5, 9.5);
vibration.stepOn(b.p);
check("sculk gào người chơi đặt vẫn hiện hiệu ứng gào", cellMeta(get(13, 9)) === D.SHRIEKING);
advance(SCULK.SHRIEK_TICKS);
check("sculk gào người chơi đặt không tăng cảnh báo và không gây Bóng tối", b.p.sculkWarning === 1 &&
  b.p.state.fxDarkS === 0 && cellMeta(get(13, 9)) === 0);

a.send({ t: "chat", text: "/warning 4" });
const denied = a.msgs.some(m => m.t === "chat" && m.kind === "error" && m.key === "notAdmin");
game.chat.setAdmin(a.p, true);
a.send({ t: "chat", text: "/warning Ba 4" });
check("/warning chỉ cho quản trị viên, có thể đặt mức 4 cho người chơi khác", denied && Number(b.p.sculkWarning) === 4 &&
  a.msgs.some(m => m.t === "chat" && m.kind === "info" && m.key === "sculkWarningLevel"));

put(3, 12, B.SCULK_CATALYST);
const cow = r.life.mobs.spawn("cow", 4.5, y, 12.5);
r.life.mobs.hurt(cow, 100, "player", { by: a.p });
check("giết bò cạnh xúc tác cùng mặt nền làm xúc tác nở, XP không rơi", cellMeta(get(3, 12)) === D.BLOOM &&
  !r.items.list.some(it => it.stack.item === XP.ORB_KEY));
advance(SCULK.BLOOM_TICKS);
check("xúc tác tiêu XP để đổi đá dưới chỗ chết và rải mạch sculk", cellId(get(4, 12, y - 1)) === B.SCULK &&
  cellId(get(4, 12)) !== B.AIR && cellMeta(get(3, 12)) === 0);
const farCow = r.life.mobs.spawn("cow", 15.5, y, 1.5);
r.life.mobs.hurt(farCow, 100, "player", { by: a.p });
check("sinh vật chết ngoài tầm xúc tác vẫn rơi XP", r.items.list.some(it => it.stack.item === XP.ORB_KEY));
