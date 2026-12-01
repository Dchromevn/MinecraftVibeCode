// Bản đồ quản trị viên (2026-11-24): ô bản đồ khớp địa hình thật (thế giới chính, Vực Lửa, Cõi Hư Không), ghi chú công trình đúng chỗ,
// gói "mapPlayers" chỉ trả cho quản trị viên.
import { B, BIOME, DIM, EndCities, EndTerrain, MAP, NET, NetherBiomes, TerrainSampler, WorldMapper, naturalGateway, netherSeed, seedFromString, villagesIn, type ServerMsg } from "../shared/src/index.js";
import { Game } from "../server/src/game.js";
import { loadStructures } from "../server/src/structFile.js";
import { check } from "./harness.js";
import { fakeConn } from "./netHelpers.js";

loadStructures();
const SEED = seedFromString("kiemtra-bando"), m = new WorldMapper(SEED), N = MAP.TILE;
const at = (tx: number, sc: number, i: number): number => tx * N * sc + i * sc + (sc >> 1);
{
  const s = new TerrainSampler(SEED), sc = 4, t = m.tile(0, sc, 1, -1);
  let bad = 0, water = 0;
  for (let j = 0; j < N; j += 3) for (let i = 0; i < N; i += 3) {
    const c = s.column(at(1, sc, i), at(-1, sc, j)), k = t.kind[j * N + i]!, wet = c.waterTop > c.height;
    if (wet) water++;
    if (wet ? !(k === MAP.OCEAN || k === MAP.RIVER || k === MAP.LAKE) || t.h[j * N + i] !== c.waterTop - c.height : k !== c.biome || t.h[j * N + i] !== c.height) bad++;
  }
  check("thế giới chính: biome / nước / độ cao từng điểm khớp bộ sinh", bad === 0 && t.kind.length === N * N, `sai ${bad}, nước ${water}`);
  const big = m.tile(0, 32, 0, 0), want = villagesIn(s, 0, 0, N * 32 - 1, N * 32 - 1).filter((v) => v.x < N * 32 && v.z < N * 32);
  const got = big.marks.filter((k) => k.k === "village");
  check("ghi chú làng khớp villagesIn (cả loại làng)", got.length === want.length && want.every((v) => got.some((g) => g.x === v.x && g.z === v.z && g.t === v.type)), `${got.length}/${want.length}`);
  check("ghi chú chỉ nằm trong ô của mình", big.marks.every((k) => k.x >= 0 && k.x < N * 32 && k.z >= 0 && k.z < N * 32));
  check("có đủ loại biome đất liền + biển khi thu nhỏ", new Set(big.kind).has(MAP.OCEAN) && [BIOME.PLAINS, BIOME.FOREST].every((b) => new Set(big.kind).has(b)));
}
{
  const nb = new NetherBiomes(netherSeed(SEED)), t = m.tile(1, 8, 0, 0);
  let bad = 0;
  for (let j = 0; j < N; j += 5) for (let i = 0; i < N; i += 5) if (t.kind[j * N + i] !== MAP.NETHER + nb.at(at(0, 8, i), at(0, 8, j))) bad++;
  check("Vực Lửa: biome khớp, có pháo đài / tàn tích trong vùng 1024 block", bad === 0 && t.marks.every((k) => k.k === "fortress" || k.k === "bastion"), `sai ${bad}, ${t.marks.length} ghi chú`);
}
{
  const e = new EndTerrain(SEED);
  const rate = (sc: number, tx: number, tz: number): number => {
    const t = m.tile(2, sc, tx, tz);
    let ok = 0, n = 0;
    for (let j = 0; j < N; j += 4) for (let i = 0; i < N; i += 4, n++) {
      const x = at(tx, sc, i), z = at(tz, sc, j), land = e.surfaceY(x, z, 80) >= 0, k = t.kind[j * N + i]!;
      if ((k === MAP.VOID) === !land && (!land || k - MAP.END === e.biomeAt(x, z))) ok++;
    }
    return ok / n;
  };
  const near = Math.min(rate(2, 0, 0), rate(2, -1, -1)), far = rate(16, 1, 0);
  check("Cõi Hư Không phóng gần: khớp đúng từng cột (đảo chính)", near === 1, near.toFixed(3));
  check("Cõi Hư Không thu nhỏ (ước lượng 2D): khớp ≥ 85% (quần đảo ngoài 1000 block)", far >= 0.85, far.toFixed(3));
  const marks = m.tile(2, 2, -1, -1).marks.concat(m.tile(2, 2, 0, 0).marks, m.tile(2, 2, 0, -1).marks, m.tile(2, 2, -1, 0).marks);
  check("Cõi Hư Không: bệ cổng thoát, bệ tới nơi, 10 cột obsidian", marks.filter((k) => k.k === "spike").length === 10 && marks.some((k) => k.k === "podium") && marks.some((k) => k.k === "platform"));
  const city = new EndCities(e).near(-3000, -3000, 3000, 3000).find(p => p.hasShip)!;
  const [x, , z] = city.shipEntry ?? city.fixtures.find(f => f[3] === B.WING_DISPLAY)!;
  const marksAt = (x: number, z: number) => m.tile(DIM.END, 1, x >> 7, z >> 7).marks;
  check("bản đồ đặt tên thành phố và tàu theo đúng tọa độ mỗi ô", marksAt(city.entry[0], city.entry[2])
    .some(k => k.k === "end_city" && k.x === city.entry[0] && k.y === city.entry[1] && k.z === city.entry[2]) &&
    marksAt(x, z).some(k => k.k === "end_ship" && k.x === x && k.z === z));
  const atGate = m.tile(DIM.END, 32, 0, 0).marks.find(k => k.k === "end_return");
  const gate = atGate && naturalGateway(e, atGate.x >> 4, atGate.z >> 4);
  check("bản đồ đặt cổng trở về tự nhiên đúng vị trí", !!gate && atGate?.x === gate.x && atGate.y === gate.y + 3 && atGate.z === gate.z);
}
{
  const game = new Game({ seed: "kiemtra-bando", port: 0, spawn: "fixed", debug: true, world: "e", admins: [], adminAll: false, dataDir: null });
  for (const r of game.realms) r.life.spawning = false;
  const a = fakeConn();
  game.message(a.conn, JSON.stringify({ t: "hello", name: "Ba", password: "matkhau", version: NET.PROTOCOL_VERSION }));
  game.message(a.conn, JSON.stringify({ t: "mapPlayers" }));
  const reply = (): ServerMsg | undefined => a.msgs.find((x) => x.t === "mapPlayers");
  check("người thường xin vị trí: server không trả", !reply());
  [...game.online()][0]!.admin = true;
  const gates = game.realms[DIM.END]!.fight!.gateways;
  gates.open();
  game.message(a.conn, JSON.stringify({ t: "mapPlayers" }));
  const r = reply();
  check("quản trị viên: nhận vị trí mọi người chơi", r?.t === "mapPlayers" && r.list.length === 1 && r.list[0]!.name === "Ba" && r.list[0]!.dim === 0);
  check("quản trị viên: nhận đúng cổng End đã mở", r?.t === "mapPlayers" && r.gates?.length === 1 &&
    r.gates[0]?.x === gates.ring[0]!.x && r.gates[0]?.z === gates.ring[0]!.z);
}
