import { B, PISTON, cellMeta, type CircuitPos } from "../../shared/src/index.js";
import { check } from "../harness.js";
import { Rig } from "./rig.js";

const p = (x: number, z = 0, y = 0): CircuitPos => [x, 12 + y, z];
const on = (r: Rig, at: CircuitPos): boolean => !!(cellMeta(r.cell(at)) & PISTON.OBSERVER_ON);

{
  const r = new Rig();
  r.line(13, 0, -2, 5, -2);
  r.dust(p(0, -1, 1)); r.dust(p(5, -1, 1));
  for (let y = 0; y < 2; y++) {
    r.set(p(0, 0, y), B.STICKY_PISTON, 3); r.set(p(5, 0, y), B.STICKY_PISTON, 1);
    r.set(p(1, 0, y), B.STONE); r.set(p(4, 0, y), B.STONE);
  }
  // One floor button on top tier feeds the pair and the pistons directly below via QC.
  const button = p(3, -3, 1);
  r.set(button, B.STONE_BUTTON); r.controls.press(button); r.wait(7);
  const middle = [p(2), p(3), p(2, 0, 1), p(3, 0, 1)];
  const closed = middle.every(at => r.id(at) === B.STONE);
  r.wait(26);
  check("cửa pít-tông 2×2 đóng bằng một nút rồi mở sau khi nút nhả", closed && middle.every(at => r.id(at) === B.AIR));
}

{
  const r = new Rig();
  r.set(p(1), B.STICKY_PISTON, 4); r.set(p(1, 0, 1), B.STONE);
  r.set(p(1, 0, -1), B.REDSTONE_BLOCK); r.wait(8);
  const bridge = r.id(p(1, 0, 2)) === B.STONE;
  r.set(p(1, 0, -1), B.AIR); r.wait(8);
  check("cầu ẩn nâng khối lên tầm đi qua rồi kéo về", bridge && r.id(p(1, 0, 2)) === B.AIR && r.id(p(1, 0, 1)) === B.STONE);
}

{
  const r = new Rig(), left = p(0), right = p(1);
  r.set(left, B.OBSERVER, 3); r.set(right, B.OBSERVER, 1);
  const a: number[] = [], b: number[] = [];
  for (let tick = 0; tick < 60; tick++) {
    const first = on(r, left), second = on(r, right);
    r.wait();
    if (!first && on(r, left)) a.push(tick);
    if (!second && on(r, right)) b.push(tick);
  }
  check("hai quan sát viên nhìn nhau chạy đồng hồ đều, hai đầu lệch 2 tick", a.length > 10 &&
    a.every((v, i) => i === 0 || v - a[i - 1]! === 4) && b.every((v, i) => v - a[i]! === 2),
    `${a.slice(0, 4)} / ${b.slice(0, 4)}`);
}

{
  const r = new Rig();
  r.set(p(0), B.STICKY_PISTON, 3);
  r.set(p(-1), B.OBSERVER, 1);
  r.set(p(1), B.STONE);
  const trigger = (id: number): void => { r.set(p(-2), id); r.wait(12); };
  trigger(B.GLASS); const far = r.id(p(2)) === B.STONE && r.id(p(1)) === B.AIR;
  trigger(B.AIR); const back = r.id(p(2)) === B.AIR && r.id(p(1)) === B.STONE;
  check("T flip-flop pít-tông dính nhả khối ở xung ngắn đầu và kéo về ở xung kế", far && back);
}

{
  const r = new Rig();
  r.set(p(0), B.OBSERVER, 1); r.set(p(1), B.PISTON, 3);
  r.set(p(0, 1), B.SLIME_BLOCK); r.set(p(1, 1), B.SLIME_BLOCK); r.set(p(2), B.SLIME_BLOCK);
  r.set(p(2, 1), B.STICKY_PISTON, 1); r.set(p(3, 1), B.OBSERVER, 3);
  r.set(p(12), B.OBSIDIAN); r.set(p(-1), B.STONE);
  r.wait(180);
  check("máy bay nhầy hai mô-tơ tiến chín ô nhờ xung khi quan sát viên được đẩy, rồi dừng trước đá vỏ chai",
    r.id(p(10)) === B.PISTON && r.id(p(11)) === B.SLIME_BLOCK && r.id(p(12)) === B.OBSIDIAN &&
    r.id(p(9)) === B.OBSERVER && r.id(p(11, 1)) === B.STICKY_PISTON && r.id(p(12, 1)) === B.OBSERVER);
}

{
  const r = new Rig(), at = p(0), observer = p(1);
  r.set(at, B.PISTON, 3); r.set(observer, B.OBSERVER, 2);
  r.set(p(-1), B.REDSTONE_BLOCK);
  r.wait(4); const notEarly = !on(r, p(2));
  r.wait(); const arrived = on(r, p(2));
  r.wait(3);
  check("quan sát viên đang tắt phát xung sau khi đến ô mới", notEarly && arrived && !on(r, p(2)));
}

{
  const r = new Rig();
  r.set(p(0, 0, -1), B.SAND); r.set(p(1, 0, -1), B.WATER);
  r.set(p(0), B.SUGAR_CANE); r.set(p(-1, 0, 1), B.PISTON, 3);
  r.set(p(0, 1, 1), B.OBSERVER, 2);
  r.set(p(0, 2, 1), B.STONE);
  r.line(13, -3, 2, -1, 2); r.line(13, -3, 0, -3, 2); r.dust(p(-2, 0, 1));
  const harvested: number[] = [];
  r.engine.pistons.onMotion = (_m, _changed, drops) => harvested.push(...drops.map(d => d.id));
  r.wait(6); r.set(p(0, 0, 1), B.SUGAR_CANE); r.wait(16);
  check("quan sát viên thấy mía mọc và pít-tông cắt đốt trên, giữ gốc mía", harvested.includes(B.SUGAR_CANE) &&
    r.id(p(0)) === B.SUGAR_CANE && r.id(p(0, 0, 1)) === B.AIR);
}
