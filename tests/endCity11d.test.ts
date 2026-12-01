import { B, DIM, EndCities, EndGenerator, EndTerrain, NET, SHELL, SHELL_FACES, WINGS, anvilResult, blockIndex, createPlayer, endCityPieces, mulberry32, rotateMC,
  cellId, cellMeta, isFullSolid, matchGrid, potionItemKey, seedFromString, stack, stepPlayer, takeResult, template } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { dropLoot } from "../server/src/mobs/mobDrops.js";
import { loadStructures } from "../server/src/structFile.js";
import { check } from "./harness.js";
import { fakeConn, frame, inputPacket, standAt } from "./netHelpers.js";

const seedText = "thanh-pho-end", seed = seedFromString(seedText);
loadStructures();
const terrain = new EndTerrain(seed), cities = new EndCities(terrain);
const all = cities.near(-4000, -4000, 4000, 4000);
const withShip = all.find(p => p.hasShip)!;
const generator = new EndGenerator(seed);
const fixture = (id: number) => withShip.fixtures.find(c => c[3] === id)!;
const generated = (x: number, y: number, z: number, g = generator) =>
  g.generate(x >> 4, z >> 4).data[blockIndex(x & 15, y, z & 15)];
// Bố cục ghép theo EndCityPieces của client.jar (javap 2026-11-27).
const nameOf = (t: unknown): string => ["base_floor", "base_roof", "second_floor_1", "second_floor_2", "second_roof", "third_floor_1",
  "third_floor_2", "third_roof", "tower_base", "tower_piece", "tower_top", "fat_tower_base", "fat_tower_middle", "fat_tower_top", "bridge_end",
  "bridge_piece", "bridge_steep_stairs", "bridge_gentle_stairs", "ship"].find(n => template("end_city/" + n) === t) ?? "?";
const used = new Set(all.flatMap(c => c.parts.map(p => nameOf(p.t))));
check("nhà đầu ghép base_floor → second_floor_1 → third_floor_1 → third_roof rồi mọc tháp như jar", all.length > 20 &&
  all.every(c => c.parts.slice(0, 5).map(p => nameOf(p.t)).join() === "base_floor,second_floor_1,third_floor_1,third_roof,tower_base"));
check("dùng đủ 19 mẫu jar mà EndCityPieces gọi (cầu bậc, nhà phụ, tháp lớn, tàu)", used.size === 19 && !used.has("?"), [...used].join(" "));
check("mỗi thành phố tối đa một tàu, nền ≥ y 36, không mảnh nào vượt y 125 hay ra ngoài 8 chunk", all.every(c =>
  c.parts.filter(p => nameOf(p.t) === "ship").length <= 1 && c.y >= 36 && c.box.y1 <= 125 &&
  Math.max(c.x - c.box.x0, c.box.x1 - c.x, c.z - c.box.z0, c.box.z1 - c.z) <= 128));
check("có thành phố nhiều tầng nhánh (≥ 40 mảnh) và thành phố có tàu", all.some(c => c.parts.length >= 40) && all.filter(c => c.hasShip).length >= 3);
{ // xoay cả thành phố 90° quanh gốc thì mọi mảnh xoay theo (cùng chuỗi số ngẫu nhiên) — kiểm phép xoay giống Rotation của jar
  const a = endCityPieces([0, 60, 0], 0, mulberry32(7))!, b = endCityPieces([0, 60, 0], 1, mulberry32(7))!;
  check("xoay gốc 90° cho cùng bố cục xoay theo (độ dời mảnh theo Rotation của jar)", a.length === b.length && a.length > 4 && a.every((p, i) => {
    const q = b[i]!, [rx, rz] = rotateMC(p.P[0], p.P[2], 1);
    return q.name === p.name && q.rot === ((p.rot + 1) & 3) && q.P[0] === rx && q.P[1] === p.P[1] && q.P[2] === rz;
  }));
}
check("tàu có các điểm đặt kho báu từ mẫu jar", withShip.fixtures.filter(c => c[3] === B.CHEST).length >= 2 &&
  withShip.fixtures.filter(c => c[3] === B.CHEST).length >= 3 &&
  [B.WING_DISPLAY, B.BREWING_STAND, B.DRAGON_MASK].every(id => {
    const [x,y,z] = fixture(id);
    return generated(x,y,z) === id && generated(x,y,z,new EndGenerator(seed)) === id;
  }));
const [ex0, ey0, ez0] = withShip.entry;
check("tìm chính xác thành phố này từ chỗ đứng, chỗ đứng có nền và hai ô trống", cities.nearest(ex0, ez0)?.entry.join() === withShip.entry.join() &&
  generated(ex0, ey0, ez0) === B.AIR && generated(ex0, ey0 + 1, ez0) === B.AIR && isFullSolid(generated(ex0, ey0 - 1, ez0)!));
if (template("end_city/ship")) {
  const [sx, sy, sz] = withShip.shipEntry!;
  check("tàu dùng mẫu jar và điểm đến đứng được trên boong", withShip.parts?.some(p => p.t === template("end_city/ship")) === true &&
    generated(sx, sy, sz) === B.AIR && generated(sx, sy + 1, sz) === B.AIR && generated(sx, sy - 1, sz) !== B.AIR);
  check("sò từ mẫu có chỗ bám và mở vỏ", withShip.guards.length >= 4 && withShip.guards.every(([x, y, z, face]) => {
    const [dx, dy, dz] = SHELL_FACES[face]!;
    return generated(x, y, z) === B.AIR && isFullSolid(generated(x + dx, y + dy, z + dz)!) && generated(x - dx, y - dy, z - dz) === B.AIR;
  }));
}
check("purpur, que End và pháo hoa đều chế tạo được", matchGrid(new Array(4).fill("popped_chorus_fruit"), 2)?.out.item === "purpur_block" &&
  matchGrid(["blaze_rod",null,"popped_chorus_fruit",null], 2)?.out.item === "end_rod" &&
  matchGrid(["paper","gunpowder","gunpowder","gunpowder"], 2)?.out.item === "firework_rocket_3");

const game = new Game({ seed: seedText, world: "ram", port: 0, spawn: "fixed", admins: [], debug: false, dataDir: null });
const connection = fakeConn();
game.message(connection.conn, JSON.stringify({ t:"hello", name:"Nga", password:"pass1234", version:NET.PROTOCOL_VERSION }));
const p = game.online()[0]!, end = game.realms[DIM.END]!;
p.dim = DIM.END;
standAt(p, ex0 + 0.5, ey0, ez0 + 0.5);
game.message(connection.conn, JSON.stringify({ t: "chat", text: "/locate end_city" }));
check("lệnh /locate end_city báo tọa độ trong cõi", connection.msgs.some(m => m.t === "chat" && m.kind === "info" && m.key === "locateFound" && m.args.slice(1, 4).join() === withShip.entry.join()));
const [x,y,z] = fixture(B.WING_DISPLAY);
end.w.cellLoading(x,y,z);
standAt(p,x+.5,y,z+2);
const hit = { x, y, z, nx:0, ny:0, nz:1 };
end.actions.use(p,hit,null,false,0);
p.inv.selected = 1;
end.actions.use(p,hit,null,false,0);
p.inv.selected = 0;
check("nhặt cánh bay đúng một lần và giữ hướng khung", p.inv.count("elytra") === 1 &&
  cellId(end.w.getCell(x,y,z)) === B.ITEM_FRAME && cellMeta(end.w.getCell(x,y,z)) === (fixture(B.WING_DISPLAY)[4] ?? 0));
const brew = fixture(B.BREWING_STAND);
const potions = end.entities.obtain(brew[0],brew[1],brew[2],brew[3])!.slots.filter(Boolean);
check("giá ủ tàu có hai bình Hồi máu II riêng", potions.length === 2 && potions[0] !== potions[1] && potions.every(s => s!.item === potionItemKey("strong_healing", "drink")));
const chest = fixture(B.CHEST);
check("rương tạo đồ theo bảng End", end.entities.obtain(chest[0],chest[1],chest[2],B.CHEST)!.slots.filter(Boolean).length >= 2);

const box = { ...stack("shulker_box"), contents: [stack("diamond", 4)] };
p.inv.craft[0] = box;
p.inv.craft[1] = stack("red_dye");
takeResult(p.inv,false);
const dyed = p.inv.cursor!;
check("nhuộm hộp giữ đồ bên trong", dyed.item === "red_shulker_box" && dyed.contents?.[0]?.count === 4);
const id = B.SHULKER_BOX + 15;
end.entities.placed(0,60,0,id,dyed.contents);
const packed = end.entities.remove(0,60,0,id);
check("phá hộp chỉ rơi hộp, giữ màu và đồ bên trong", packed.length === 1 && packed[0]?.contents?.[0]?.count === 4 && packed[0]?.item === dyed.item);
check("sửa cánh bằng màng ma đêm phục hồi 108 độ bền", anvilResult(stack("elytra",1,240),stack("phantom_membrane"),"").out?.damage === 132);

const ex = 6, ey = 110, ez = 6;
end.w.cellLoading(ex,ey,ez);
end.w.setCell(ex,ey,ez,B.ENDER_CHEST,0);
standAt(p,ex+.5,ey,ez+2.5);
end.actions.use(p,{x:ex,y:ey,z:ez,nx:0,ny:0,nz:1},null,false,0);
p.inv.ext[0] = stack("emerald",2);
end.containers.close(p);
check("rương Ender dùng túi riêng theo người chơi", p.toSave().enderChest?.[0]?.count === 2);

const air = () => B.AIR;
const input = { forward:0,strafe:0,jump:true,sneak:false,sprint:false,yaw:0,canGlide:true };
const fly = (pitch: number) => {
  const s = createPlayer(0,80,0);
  for (let i=0;i<120;i++) stepPlayer(s,{...input,pitch},air);
  return s;
};
const horizontal = fly(0), dive = fly(-0.65);
check("Space mở cánh với đồ trang bị, chúc xuống để tăng tốc", horizontal.gliding && Math.hypot(dive.vx,dive.vy,dive.vz) > Math.hypot(horizontal.vx,horizontal.vy,horizontal.vz));
const crash = createPlayer(0.5,65,0.5);
crash.vz = -WINGS.BOOST;
for (let i=0;i<12;i++) stepPlayer(crash,input,(_x,_y,z) => z < -1 ? B.STONE : B.AIR);
check("đâm tường ở tốc độ cao bị sát thương", crash.health < 20);

p.inv.armor[1] = stack("elytra", 1, WINGS.DURABILITY - 2);
end.w.cellLoading(0,115,0);
standAt(p,0.5,115,0.5);
p.state.onGround = p.state.jumpHeld = false;
let now = 0;
end.movement.clock = () => now;
for (let seq = 1; seq <= 61; seq++) {
  now += 1000 / 60;
  game.message(connection.conn, inputPacket(seq,[frame({jump:true})]));
}
check("server mòn tới 1, ngừng lượn và giữ cánh trong ô áo", p.inv.armor[1]?.damage === WINGS.DURABILITY - 1 && !p.state.gliding);
p.inv.armor[1] = stack("elytra");
p.state.gliding = true;
p.inv.main[p.inv.selected] = stack("firework_rocket_2",2);
end.actions.use(p,null,null,false,0);
check("pháo hoa tiêu một quả và đẩy cánh trong hai giây", p.state.rocketS === 2 && p.inv.held?.count === 1);
p.state.gliding = false;
p.state.rocketS = 0;

const sx = 0, sy = 105, sz = 0;
end.w.cellLoading(sx,sy,sz);
end.w.setCell(sx,sy-1,sz,B.STONE,0);
const shell = end.life.mobs.spawn("shulker", sx+.5,sy,sz+.5);
check("tên bật khi sò đóng vỏ", !end.life.mobs.hurt(shell,10,"arrow") && shell.health === SHELL.HEALTH);
standAt(p,sx+.5,sy,sz+5.5);
end.life.mobs.special!.tick(shell);
for (let i=0;i<28;i++) end.archery.tick();
check("sò mở vỏ, đạn bám theo và gây Bay lên", shell.spec === 2 && p.state.fxLevitS === SHELL.LEVITATION && p.health < 20);

// (bổ sung 2026-11-27) Sò: dịch chuyển khi dưới nửa máu, nhân bản khi trúng đạn sò lúc mở vỏ, rơi vỏ 50% (+6,25% mỗi cấp Cướp đoạt),
// đạn bị đánh thì vỡ; cánh ngóc quá cao thì mất tốc rồi rơi.
{
  const mobs = end.life.mobs;
  mobs.remove(shell);
  for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) {
    end.w.cellLoading(sx + dx, sy - 1, sz + dz);
    end.w.setCell(sx + dx, sy - 1, sz + dz, B.STONE, 0);
  }
  const shells = () => mobs.list.filter(m => m.def.key === "shulker" && !m.dead);
  const hit = (m: typeof shell, health: number, times: number): boolean => {
    const at = [m.x, m.y, m.z].join();
    for (let i = 0; i < times; i++) {
      m.health = health; m.invulnS = 0;
      mobs.special!.hurt(m, 0.5, "player", {});
      if ([m.x, m.y, m.z].join() !== at) return true;
    }
    return false;
  };
  const strong = mobs.spawn("shulker", sx + 0.5, sy, sz + 0.5);
  const stayed = !hit(strong, 25, 60);
  mobs.remove(strong);
  const weak = mobs.spawn("shulker", sx + 0.5, sy, sz + 0.5);
  check("sò dưới nửa máu bị đánh thì dịch chuyển tới chỗ bám mới, trên nửa máu thì không", stayed && hit(weak, 10, 80) &&
    (() => { const [dx, dy, dz] = SHELL_FACES[weak.variant]!; return isFullSolid(end.w.getCell(Math.floor(weak.x) + dx, weak.y + dy, Math.floor(weak.z) + dz) & 0xffff); })());
  mobs.remove(weak);

  const target = mobs.spawn("shulker", sx + 0.5, sy, sz + 0.5);
  let cloned = false;
  for (let i = 0; i < 40 && !cloned; i++) {
    target.health = SHELL.HEALTH; target.spec = 2; target.invulnS = 0;
    const before = shells().length;
    end.archery.onLand({ kind: "shell_bolt", x: target.x, y: target.y, z: target.z, vx: 0, vy: 0, vz: 0, shooter: "mob:shulker", owner: 0,
      crit: false, pickup: false, mobOwner: 0, dmg: SHELL.DAMAGE, noGravity: true } as never, target.x, target.y, target.z, null, target);
    cloned = shells().length === before + 1;
  }
  check("đạn sò trúng sò đang mở vỏ (trên nửa máu): sò dịch đi và để lại sò mới", cloned);
  for (const m of shells()) mobs.remove(m);

  const dropped = (r: number, looting: number): number => {
    const m = mobs.spawn("shulker", sx + 0.5, sy, sz + 0.5), out: string[] = [];
    m.looting = looting;
    dropLoot(m, () => r, s => out.push(s.item), () => undefined);
    mobs.remove(m);
    return out.filter(i => i === "shulker_shell").length;
  };
  check("sò rơi vỏ 50%, Cướp đoạt III nâng lên 68,75%", dropped(0.49, 0) === 1 && dropped(0.51, 0) === 0 &&
    dropped(0.68, 3) === 1 && dropped(0.69, 3) === 0);

  standAt(p, sx + 0.5, sy, sz + 0.5);
  p.lookYaw = 0; p.pitch = 0;
  const eye = p.eye(), look = p.lookDir();
  const bolt = { kind: "shell_bolt", x: eye[0] + look.x * 1.5, y: eye[1] + look.y * 1.5, z: eye[2] + look.z * 1.5, vx: 0, vy: 0, vz: 0,
    shooter: "mob:shulker", owner: 0, crit: false, pickup: false, mobOwner: 0, dmg: SHELL.DAMAGE, noGravity: true } as never;
  end.archery.add(bolt);
  end.archery.deflect(p);
  end.archery.tick();
  check("vung tay trúng đạn sò thì đạn vỡ", !end.archery.list.includes(bolt));

  const climb = createPlayer(0, 120, 0);
  for (let i = 0; i < 180; i++) stepPlayer(climb, { ...input, pitch: -0.6 }, air); // lao xuống lấy tốc
  const fast = Math.hypot(climb.vx, climb.vz);
  let top = climb.y, slowest = fast, rose = false;
  for (let i = 0; i < 240; i++) {
    stepPlayer(climb, { ...input, pitch: 1.05 }, air);
    top = Math.max(top, climb.y);
    rose ||= climb.vy > 0;
    slowest = Math.min(slowest, Math.hypot(climb.vx, climb.vz));
  }
  check("cánh ngóc 60°: đổi tốc thành độ cao, tốc ngang tụt mạnh rồi thất tốc rơi xuống", climb.gliding && rose && slowest < fast * 0.4 &&
    climb.y < top - 10 && climb.vy < 0,
    `ngang ${fast.toFixed(1)} → ${slowest.toFixed(1)}, đỉnh ${top.toFixed(1)}, cuối ${climb.y.toFixed(1)}`);
}
