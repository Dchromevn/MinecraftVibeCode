import { B, torchMeta, type CircuitPos } from "../../shared/src/index.js";
import { check } from "../harness.js";
import { Rig } from "./rig.js";

const cases = [[false, false], [true, false], [false, true], [true, true]] as const;
const truth = (test: (a: boolean, b: boolean) => boolean, expected: string): boolean => cases.map(([a, b]) => +(test(a, b))).join("") === expected;

check("NOT: đuốc đảo điện và đổi đúng sau hai tick game", (() => {
  const r = new Rig(), torch: CircuitPos = [0, 2, 0];
  r.set([0, 1, 0], B.STONE); r.set(torch, B.REDSTONE_TORCH);
  r.lever([-1, 1, 0], true, 5);
  r.wait(2);
  if (r.id(torch) !== B.REDSTONE_TORCH) return false;
  r.wait();
  return r.id(torch) === B.REDSTONE_TORCH_OFF;
})());

function orNor(a: boolean, b: boolean): [boolean, boolean] {
  const r = new Rig();
  r.set([0, 1, 0], B.STONE);
  r.lever([-1, 1, 0], a, 5); r.lever([1, 1, 0], b, 3);
  r.set([0, 2, 0], B.REDSTONE_TORCH);
  r.set([0, 1, 1], B.REDSTONE_LAMP);
  r.wait(10);
  return [r.id([0, 1, 1]) === B.REDSTONE_LAMP_ON, r.id([0, 2, 0]) === B.REDSTONE_TORCH];
}
check("OR: 0, 1, 1, 1", truth((a, b) => orNor(a, b)[0], "0111"));
check("NOR: 1, 0, 0, 0", truth((a, b) => orNor(a, b)[1], "1000"));

function andNand(a: boolean, b: boolean): [boolean, boolean] {
  const r = new Rig();
  for (const [x, on] of [[-4, a], [4, b]] as const) {
    r.set([x, 1, 0], B.STONE); r.set([x, 2, 0], B.REDSTONE_TORCH);
    r.lever([x * 1.25, 1, 0], on, x < 0 ? 5 : 3);
  }
  r.line(2, -3, 0, 3, 0);
  r.set([0, 1, 1], B.REDSTONE_TORCH, torchMeta(2));
  // NAND (wiki): chính đường dây nối hai đuốc đảo = OR của hai đầu vào đã đảo. Đuốc chỉ cấp mạnh khối ngay trên nó (Java),
  // không cấp sang khối bên cạnh, nên không đảo đầu ra AND bằng một khối kề đuốc.
  r.wait(20);
  return [r.id([0, 1, 1]) === B.REDSTONE_TORCH, r.powered([0, 2, 0]) > 0];
}
check("AND: hai bộ đảo vào NOR cho 0, 0, 0, 1", truth((a, b) => andNand(a, b)[0], "0001"));
check("NAND: đảo đầu ra AND cho 1, 1, 1, 0", truth((a, b) => andNand(a, b)[1], "1110"));

/** XOR bằng hai nhánh NOR nhận A/¬A và B/¬B. Hai đầu vào là hai cần gạt thật. */
function xorXnor(a: boolean, b: boolean): [boolean, boolean] {
  const r = new Rig(), second = 14, middle = second / 2;
  for (const [z, on] of [[0, a], [second, b]] as const) {
    r.set([-1, 0, z], B.STONE); r.lever([0, 0, z], on, 3); // cần gạt gắn vào mặt Đông của khối x = −1: cấp mạnh khối đó + dây kề
    r.line(0, 1, z, 7, z);
    for (const x of [-1, 8]) {
      r.set([x, 0, z], B.STONE); r.set([x, 1, z], B.REDSTONE_TORCH); r.set([x, 2, z], B.STONE);
      if ((z === 0) === (x === 8)) {
        r.set([x, 3, z], B.REDSTONE_TORCH); r.set([x, 4, z], B.STONE);
        r.line(4, x === -1 ? -2 : 9, z, x === -1 ? -4 : 11, z);
      } else {
        const dir = x === -1 ? -1 : 1;
        for (let i = 1; i <= 3; i++) r.dust([x + i * dir, i + 1, z]);
      }
    }
  }
  r.line(4, -4, 0, -4, second); r.line(4, 11, 0, 11, second);
  r.set([-3, 3, middle], B.REDSTONE_TORCH, torchMeta(1));
  r.set([10, 3, middle], B.REDSTONE_TORCH, torchMeta(3));
  r.line(3, -2, middle, 9, middle);
  r.set([3, 2, middle], B.REDSTONE_LAMP);
  r.set([4, 2, middle + 1], B.REDSTONE_TORCH, torchMeta(2));
  r.wait(32);
  return [r.id([3, 2, middle]) === B.REDSTONE_LAMP_ON, r.id([4, 2, middle + 1]) === B.REDSTONE_TORCH];
}
check("XOR: hai công tắc qua dây, đuốc, cổng NAND/NOR cho 0, 1, 1, 0", truth((a, b) => xorXnor(a, b)[0], "0110"));
check("XNOR: đảo đầu ra XOR cho 1, 0, 0, 1", truth((a, b) => xorXnor(a, b)[1], "1001"));

{
  const r = new Rig(), a: CircuitPos = [0, 1, 1], b: CircuitPos = [3, 1, -1];
  r.set([0, 1, 0], B.STONE); r.set(a, B.REDSTONE_TORCH, torchMeta(2));
  r.set([3, 1, 0], B.STONE); r.set(b, B.REDSTONE_TORCH_OFF, torchMeta(0));
  r.line(1, 0, 2, 0, 3); r.line(1, 0, 3, 5, 3); r.line(1, 5, 3, 5, 0); r.line(1, 5, 0, 4, 0);
  r.line(1, 3, -2, 3, -3); r.line(1, 3, -3, -2, -3); r.line(1, -2, -3, -2, 0); r.line(1, -2, 0, -1, 0);
  const s: CircuitPos = [0, 1, -1], reset: CircuitPos = [3, 1, 1];
  const q = (): boolean => r.id(b) === B.REDSTONE_TORCH;
  r.lever(s, false, 2); r.lever(reset, false, 4); r.wait(10);
  const before = q();
  r.lever(s, true, 2); r.wait(10); r.lever(s, false, 2); r.wait(10);
  const saved = q();
  r.lever(reset, true, 4); r.wait(10); r.lever(reset, false, 4); r.wait(10);
  check("chốt RS giữ đầu ra sau khi nhả S rồi xóa sau khi nhả R", !before && saved && !q());
}

{
  const r = new Rig(), t: CircuitPos[] = [[1, 1, 0], [8, 1, 1], [7, 1, 8]];
  for (const p of [[0, 1, 0], [8, 1, 0], [8, 1, 8]] as const) r.set(p, B.STONE);
  t.forEach((p, i) => r.set(p, B.REDSTONE_TORCH, torchMeta([1, 2, 3][i]!)));
  r.line(1, 2, 0, 7, 0); r.line(1, 8, 2, 8, 7);
  r.line(1, 6, 8, 0, 8); r.line(1, 0, 8, 0, 1);
  let smoke = 0, swaps = 0, was = r.id(t[0]!);
  r.engine.smoke = () => { smoke++; };
  for (let i = 0; i < 60; i++) { r.wait(); const id = r.id(t[0]!); if (id !== was) swaps++; was = id; }
  check("đồng hồ 3 đuốc nhấp nháy rồi cháy hỏng và phát khói", swaps >= 8 && smoke > 0, `${swaps} lần đổi, ${smoke} lần khói`);
}

{
  const r = new Rig();
  for (let y = 1; y <= 8; y++) r.set([0, y, 0], y % 2 ? B.STONE : B.REDSTONE_TORCH);
  const top: CircuitPos = [0, 8, 0];
  r.lever([-1, 1, 0], false, 5); r.wait(18); const initial = r.id(top);
  r.lever([-1, 1, 0], true, 5); r.wait(18);
  check("tháp 4 đuốc truyền điện dọc và giữ cùng cực đầu vào", initial === B.REDSTONE_TORCH_OFF && r.id(top) === B.REDSTONE_TORCH);
}

// (sửa 2026-11-28) Khối dẫn điện chỉ nhận tín hiệu trực tiếp như Level.getDirectSignalTo của jar.
check("khối kề khối đá đỏ, kề mặt bên đuốc, kề cần gạt không gắn vào nó thì không bật đèn bên kia; cần gạt gắn vào khối thì bật", (() => {
  const r = new Rig(), lamp = (z: number) => r.id([1, 1, z]) === B.REDSTONE_LAMP_ON;
  for (const z of [0, 4, 8, 12]) { r.set([0, 1, z], B.STONE); r.set([1, 1, z], B.REDSTONE_LAMP); }
  r.set([-1, 1, 0], B.REDSTONE_BLOCK);
  r.set([-1, 0, 4], B.STONE); r.set([-1, 1, 4], B.REDSTONE_TORCH);
  r.set([-1, 0, 8], B.STONE); r.lever([-1, 1, 8], true, 0);
  r.lever([-1, 1, 12], true, 5);
  r.wait(10);
  return !lamp(0) && !lamp(4) && !lamp(8) && lamp(12);
})());
