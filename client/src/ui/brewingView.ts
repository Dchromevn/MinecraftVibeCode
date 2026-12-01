// (11p) Giao diện giá ủ thuốc (như Minecraft): ô nguyên liệu ở giữa trên, ô bột quỷ lửa bên trái + thanh nhiên liệu, mũi tên tiến độ
// chạy xuống, ba ô chai bên dưới. Ô thuộc vùng "ext" (0–2 chai, 3 nguyên liệu, 4 nhiên liệu — BREW trong shared/brewing.ts).
import { BREW } from "../../../shared/src/index.js";
import type { ContainerView } from "./containerViews.js";

const CSS = `
#inv .brewing { display: grid; grid-template-columns: 40px 40px 40px 40px 40px; grid-template-rows: 40px 40px 40px; gap: 4px 10px;
  justify-content: center; padding: 6px 0; }
#inv .brewing .bfuel { grid-column: 1; grid-row: 1; }
#inv .brewing .bfuelbar { grid-column: 1; grid-row: 2; align-self: start; height: 8px; background: #3b3b3b; border: 1px solid #222; }
#inv .brewing .bfuelbar .fill { height: 100%; width: 0; background: #e0a300; }
#inv .brewing .bing { grid-column: 3; grid-row: 1; }
#inv .brewing .barrow { grid-column: 3; grid-row: 2; justify-self: center; width: 12px; height: 34px; background: #8b8b8b; position: relative; }
#inv .brewing .barrow .fill { position: absolute; left: 0; top: 0; width: 100%; height: 0; background: #fff; }
#inv .brewing .b0 { grid-column: 2; grid-row: 3; }
#inv .brewing .b1 { grid-column: 3; grid-row: 3; }
#inv .brewing .b2 { grid-column: 4; grid-row: 3; }
#inv .brewing .b0, #inv .brewing .b1, #inv .brewing .b2 { background-image: url(/icons/glass_bottle.png); background-size: 28px;
  background-position: center; background-repeat: no-repeat; }
`;
let styled = false;

const div = (cls: string): HTMLDivElement => {
  const d = document.createElement("div");
  d.className = cls;
  return d;
};

export function brewingView(title: string, e: { fuel: number; brew: number }, slot: (i: number) => HTMLDivElement): ContainerView {
  if (!styled) {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    styled = true;
  }
  const el = div("container"), body = div("brewing");
  const fuelBar = div("bfuelbar"), fuelFill = div("fill"), arrow = div("barrow"), arrowFill = div("fill");
  fuelBar.appendChild(fuelFill);
  arrow.appendChild(arrowFill);
  const place = (i: number, cls: string): HTMLDivElement => {
    const s = slot(i);
    s.classList.add(cls);
    return s;
  };
  body.append(place(BREW.FUEL_SLOT, "bfuel"), fuelBar, place(BREW.INGREDIENT, "bing"), arrow, place(0, "b0"), place(1, "b1"), place(2, "b2"));
  const label = div("label");
  label.textContent = title;
  el.append(label, body);
  return {
    el,
    update: () => {
      fuelFill.style.width = `${Math.min(1, e.fuel / BREW.FUEL_BREWS) * 100}%`;
      arrowFill.style.height = `${Math.min(1, e.brew / BREW.TIME_S) * 100}%`;
    },
  };
}
