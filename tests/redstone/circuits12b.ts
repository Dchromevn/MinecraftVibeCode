import { B, COMPARATOR_SUBTRACT, cellMeta, diodeLevel, torchMeta, type CircuitPos } from "../../shared/src/index.js";
import { check } from "../harness.js";
import { Rig } from "./rig.js";

const at: CircuitPos = [0, 1, 0];
const level = (r: Rig, p: CircuitPos = at): number => diodeLevel(r.id(p), cellMeta(r.cell(p)));
function trace(r: Rig, n: number, peak = () => level(r)): number[] {
  const values = [];
  for (let i = 0; i < n; i++) { r.wait(); values.push(peak()); }
  return values;
}

{
  const r = new Rig();
  r.line(1, 0, 0, 4, 0); r.line(1, 0, 4, 4, 4); r.line(1, 0, 0, 0, 4); r.line(1, 4, 0, 4, 4);
  r.set([0, 1, 2], B.REPEATER, 0); r.set([2, 1, 4], B.REPEATER, 3);
  r.set([4, 1, 2], B.REPEATER, 2); r.set([2, 1, 0], B.REPEATER, 1);
  r.set([-1, 1, 0], B.REDSTONE_BLOCK); r.wait(); r.set([-1, 1, 0], B.AIR);
  const t = trace(r, 120, () => level(r, [0, 1, 2]));
  const times = t.flatMap((v, i) => v && !t[i - 1] ? [i] : []);
  check("đồng hồ 4 bộ lặp lặp xung với chu kỳ đều 8 tick game", times.length > 10 &&
    times.slice(1).every((time, i) => time - times[i]! === 8), times.slice(0, 8).join(", "));
}

{
  const r = new Rig();
  r.set(at, B.COMPARATOR, 3 | COMPARATOR_SUBTRACT); r.set([-1, 1, 0], B.REDSTONE_BLOCK);
  r.line(1, 1, 0, 2, 0); r.line(1, 2, 0, 2, 2); r.line(1, 0, 2, 2, 2); r.dust([0, 1, 1]);
  const t = trace(r, 50).slice(6);
  check("đồng hồ bộ so sánh dùng vòng trừ và xen kẽ mức 6/15 mỗi 2 tick game",
    new Set(t).size === 2 && Math.min(...t) === 6 && Math.max(...t) === 15 &&
    t.slice(2).every((v, i) => v !== t[i]), t.slice(0, 10).join(", "));
}

function edgeBranch(r: Rig, z: number, falling: boolean): void {
  r.set([0, 1, z], B.COMPARATOR, 3 | COMPARATOR_SUBTRACT);
  r.set([-1, 1, z], B.REPEATER, 3 | (falling ? 12 : 0));
  r.set([0, 1, z + 1], B.REPEATER, 2 | (falling ? 0 : 12));
  r.line(1, -3, z, -3, z + 2); r.line(1, -3, z + 2, 0, z + 2);
}
{
  const r = new Rig(), output: CircuitPos = [4, 1, 4], falling: CircuitPos = [0, 1, 8];
  edgeBranch(r, 0, false); edgeBranch(r, 8, true);
  r.line(1, 1, 0, 3, 0); r.line(1, 1, 8, 3, 8); r.line(1, 3, 0, 3, 8); r.dust(output);
  const toggle = (on: boolean) => { r.lever([-2, 1, 0], on); r.lever([-2, 1, 8], on); };
  const read = (): [number[], number[], number[]] => {
    const samples = [[], [], []] as [number[], number[], number[]];
    for (let i = 0; i < 30; i++) {
      r.wait();
      samples[0].push(level(r)); samples[1].push(level(r, falling)); samples[2].push(r.powered(output));
    }
    return samples;
  };
  toggle(true); const [riseA, riseB, up] = read();
  toggle(false); const [fallA, fallB, down] = read();
  check("rút xung giữ lâu thành xung ngắn chỉ ở cạnh lên", riseA.filter(Boolean).length === 6 && !fallA.some(Boolean), riseA.join(" "));
  check("bắt cạnh xuống chỉ phát một xung khi ngắt", !riseB.some(Boolean) && fallB.filter(Boolean).length === 6, fallB.join(" "));
  const joined = [...up, ...down];
  check("hai đầu ra cạnh lên/xuống qua OR cho đúng hai xung", joined.filter((v, i) => v && !joined[i - 1]).length === 2);
}

{
  // Each comparator drives the next one's rear block strongly without attenuating the signal.
  const r = new Rig(), side: CircuitPos = [0, 1, -1], source: CircuitPos = [-1, 1, -1];
  r.set(at, B.COMPARATOR, 3 | COMPARATOR_SUBTRACT);
  r.set([1, 1, 1], B.COMPARATOR, 0);
  r.set([0, 1, 2], B.COMPARATOR, 1);
  r.set([-1, 1, 1], B.COMPARATOR, 2);
  for (const p of [[1, 1, 0], [1, 1, 2], [-1, 1, 0], [-1, 1, 2]] as const) r.set(p, B.STONE);
  r.set(source, B.REPEATER, 0); r.set([-1, 1, -2], B.REDSTONE_BLOCK);
  r.set(side, B.COMPARATOR, 0);
  r.engine.readAnalog = p => r.id(p) === B.CAULDRON ? cellMeta(r.cell(p)) : undefined;
  r.wait(20);
  r.set([-1, 1, -2], B.AIR); r.wait(20);
  const readings = [level(r)];
  for (let i = 0; i < 4; i++) {
    r.set([0, 1, -2], B.CAULDRON, 1); r.wait(8);
    r.set([0, 1, -2], B.AIR); r.wait(24);
    readings.push(level(r));
  }
  check("bộ đếm analog trong vòng so sánh giữ mức và giảm 1 mỗi xung trừ", readings.join(",") === "15,14,13,12,11", readings.join(","));
}

{
  // Delay the data branch and compare it against an inverted copy of the current input.
  const r = new Rig();
  r.set(at, B.COMPARATOR, 3 | COMPARATOR_SUBTRACT); r.set([-1, 1, 0], B.REPEATER, 3 | 12);
  r.set([0, 1, 1], B.REPEATER, 2); r.set([0, 1, 2], B.REDSTONE_TORCH, torchMeta(1));
  r.set([-1, 1, 2], B.STONE); r.line(1, -3, 0, -3, 2); r.dust([-2, 1, 2]);
  const toggle = (on: boolean) => r.lever([-2, 1, 0], on);
  toggle(false); r.wait(20);
  toggle(true); const short = trace(r, 2); toggle(false); short.push(...trace(r, 20));
  toggle(true); const long = trace(r, 20); toggle(false); long.push(...trace(r, 20));
  check("dò xung dài: xung 2 tick bị lọc, xung 20 tick đi qua", !short.some(Boolean) && long.some(Boolean));
}

{
  // The comparator inverts the held repeater; the long feedback path settles after the lock closes.
  const r = new Rig(), button: CircuitPos = [-1, 0, 2];
  r.set(at, B.REPEATER, 3);
  r.set([1, 1, 0], B.COMPARATOR, COMPARATOR_SUBTRACT);
  r.set([1, 1, -1], B.REDSTONE_BLOCK);
  for (let z = 1; z <= 3; z++) r.set([1, 1, z], B.REPEATER, 12);
  r.line(1, 1, 4, 1, 5); r.line(1, -2, 5, 1, 5); r.line(1, -2, 0, -2, 5); r.dust([-1, 1, 0]);
  r.set([0, 1, 1], B.REPEATER, 2); r.set([0, 0, 2], B.STONE);
  r.set([0, 1, 2], B.REDSTONE_TORCH); r.set(button, B.STONE_BUTTON, 5);
  const lamp: CircuitPos = [-2, 0, 1];
  r.set(lamp, B.REDSTONE_LAMP);
  r.wait(80);
  const t: number[] = [Number(r.id(lamp) === B.REDSTONE_LAMP_ON)], locks: number[] = [level(r)];
  for (let i = 0; i < 4; i++) {
    r.controls.press(button);
    r.wait(80);
    t.push(Number(r.id(lamp) === B.REDSTONE_LAMP_ON)); locks.push(level(r));
  }
  check("T flip-flop dùng bộ so sánh và chốt khóa đảo đèn mỗi lần bấm, chia hai nhịp", t.join("") === "10101" && locks.join(",") === "0,15,0,15,0",
    `${t.join("")} / ${locks.join(",")}`);
}
