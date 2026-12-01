// npm test — chạy mọi bộ kiểm tra logic trong /shared (không cần trình duyệt).
//   npm test -- -v        in cả mục đạt
//   npm test -- vật lý    chỉ chạy bộ có tên chứa chuỗi này
import { report, setSuite } from "./harness.js";

const SUITES: [string, () => Promise<unknown>][] = [
  ["vật lý (3a)", () => import("./physics.test.js")],
  ["chỗ bám, đặt, phá (3b)", () => import("./rules.test.js")],
  ["vật phẩm, chế tạo, sinh tồn (4a)", () => import("./items.test.js")],
  ["sổ công thức kiểu Minecraft", () => import("./recipeBook.test.js")],
  ["rương, lò, random tick (4b)", () => import("./containers.test.js")],
  ["cây trồng (4b)", () => import("./crops.test.js")],
  ["chất lỏng (4c)", () => import("./liquids.test.js")],
  ["server (5a)", () => import("./server.test.js")],
  ["sinh thế giới", () => import("./worldgen.test.js")],
  ["loài cây, hoa, xương rồng (4d)", () => import("./flora.test.js")],
  ["bậc, tấm, tường, gỗ theo loài (4e)", () => import("./building.test.js")],
  ["16 màu, đồ sắt (4f)", () => import("./decor.test.js")],
  ["lưu thế giới, đăng nhập (5b)", () => import("./storage.test.js")],
  ["mạng, chống gian lận (5c)", () => import("./net.test.js")],
  ["đánh nhau, chat (6a)", () => import("./combat.test.js")],
  ["khiên, quét kiếm, tay trái (6a)", () => import("./shield.test.js")],
  ["cung tên (6b)", () => import("./archery.test.js")],
  ["sinh vật, ngày đêm, giường (7a)", () => import("./mobs.test.js")],
  ["quái thêm, hiệu ứng, vụ nổ (7b)", () => import("./mobs7b.test.js")],
  ["đầm lầy, nhà phù thủy (7b)", () => import("./swamp.test.js")],
  ["động vật, sinh vật nước (7c)", () => import("./mobs7c.test.js")],
  ["công trình (7e–7f)", () => import("./structures.test.js")],
  ["cưỡi thú, dây dắt (7d)", () => import("./riding.test.js")],
  ["làng (8a)", () => import("./village.test.js")],
  ["dân làng, người sắt, mèo (8a)", () => import("./villagers.test.js")],
  ["kẻ cướp, tiền đồn, tiểu linh, nỏ (8b)", () => import("./illagers.test.js")],
  ["kinh nghiệm, phù phép (8b2)", () => import("./enchant.test.js")],
  ["đe, đá mài, sách phù phép (8b3)", () => import("./anvil.test.js")],
  ["rừng sồi tối, dinh thự, pháp sư, vật tổ (8c)", () => import("./mansion.test.js")],
  ["Vực Lửa: cõi thứ hai, cổng (10a)", () => import("./nether.test.js")],
  ["Vực Lửa: 4 biome, sinh vật (10b)", () => import("./nether10b.test.js")],
  ["Vực Lửa: pháo đài, quỷ lửa, bộ xương héo (10c)", () => import("./fortress10c.test.js")],
  ["Vực Lửa: người lợn, đổi vàng, lợn rừng xác sống (10d1)", () => import("./piglin10d.test.js")],
  ["Vực Lửa: tàn tích pháo đài lợn, netherite, mỏ neo (10d2)", () => import("./bastion10d.test.js")],
  ["pha chế thuốc, hiệu ứng, nguyên liệu (11p)", () => import("./brewing.test.js")],
  ["giá ủ, vạc, thuốc ném trên server (11p)", () => import("./brewingServer.test.js")],
  ["pháo đài, mắt ender, cổng End (11a)", () => import("./stronghold11a.test.js")],
  ["id block 2 byte, đổi dữ liệu cũ", () => import("./blockIds16.test.js")],
  ["Cõi Hư Không: địa hình, cây chorus, luật cõi (11b)", () => import("./end11b.test.js")],
  ["rồng hư không, tinh thể ender (11c1)", () => import("./dragon11c.test.js")],
  ["cổng dịch chuyển, gọi lại rồng (11c2)", () => import("./gateways11c2.test.js")],
  ["thành phố End, sò và cánh bay (11d)", () => import("./endCity11d.test.js")],
  ["chuyển bản lưu Thành phố End sang bố cục jar (11d)", () => import("./endCityRegen11d.test.js")],
  ["bản đồ quản trị viên", () => import("./worldMap.test.js")],
  ["Vùng Tối Sâu, sculk, giữ đồ khi chết (8h1)", () => import("./deepDark8h1.test.js")],
  ["Rung động, Bóng tối và xúc tác sculk (8h2)", () => import("./sculk8h2.test.js")],
  ["Kẻ Canh Giữ và sóng âm (8h3)", () => import("./warden8h3.test.js")],
  ["Thành phố cổ, kho báu và la bàn hồi tưởng (8h4)", () => import("./ancientCity8h4.test.js")],
  ["Dây, đuốc, nguồn và mạch đá đỏ (12a)", () => import("./redstone12a.test.js")],
  ["Bộ lặp, bộ so sánh và mạch xung (12b)", () => import("./redstone12b.test.js")],
  ["Pít-tông, khối nhầy và quan sát viên (12c)", () => import("./redstone12c.test.js")],
  ["Phễu, máy phân phát, máy thả, rương bẫy (12d)", () => import("./redstone12d.test.js")],
];

const args = process.argv.slice(2);
const verbose = args.includes("-v");
const filter = args.find((a) => !a.startsWith("-"));
for (const [name, load] of SUITES) {
  if (filter && !name.includes(filter)) continue;
  setSuite(name);
  await load();
}
process.exitCode = report(verbose) > 0 ? 1 : 0;
