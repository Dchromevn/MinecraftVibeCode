// CSS cho giao diện vật phẩm (hotbar, thanh sinh tồn, túi đồ, màn hình chết).
import { MENU_CSS } from "./menuStyles.js";

const CSS = `
.slot { width: 40px; height: 40px; position: relative; box-sizing: border-box; background: url(/ui/slot.png) center / 100% 100%;
  image-rendering: pixelated; border: 1px solid #00000055; }
.slot img { position: absolute; left: 4px; top: 4px; width: 32px; height: 32px; image-rendering: pixelated; pointer-events: none; }
.slot .cnt { position: absolute; right: 2px; bottom: 0; color: #fff; font: bold 13px monospace; text-shadow: 1px 1px 0 #000; pointer-events: none; }
.slot .dur { position: absolute; left: 4px; right: 4px; bottom: 3px; height: 3px; background: #000; pointer-events: none; }
.slot .dur i { display: block; height: 100%; }
#hotbar { position: fixed; left: 50%; bottom: 6px; transform: translateX(-50%); display: flex; gap: 2px; pointer-events: none; }
#xpbar { position: fixed; left: 50%; bottom: 50px; width: 364px; height: 10px; margin-left: -182px; pointer-events: none;
  background: url(/ui/xp_bar_bg.png) 0 0 / 100% 100%; image-rendering: pixelated; }
#xpbar .fill { height: 100%; width: 0; background: url(/ui/xp_bar_fill.png) 0 0 / 364px 100%; image-rendering: pixelated; }
#xpbar span { position: absolute; left: 0; right: 0; top: -14px; text-align: center; color: #80ff20; font: bold 15px monospace;
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000; }
.slot.glint img { filter: drop-shadow(0 0 2px #c070ff) drop-shadow(0 0 1px #a040ff); animation: glint 2.5s ease-in-out infinite; }
@keyframes glint { 50% { filter: drop-shadow(0 0 4px #e0a0ff) drop-shadow(0 0 2px #b060ff) brightness(1.25); } }
#hotbar .slot.sel { outline: 3px solid #fff; outline-offset: -1px; }
#hotbar .slot.off { margin-right: 14px; } /* tay trái (6a), chỉ hiện khi có đồ */
#bars { position: fixed; left: 50%; bottom: 62px; transform: translateX(-50%); width: 370px; pointer-events: none; }
#bars .row { display: flex; height: 18px; gap: 0; }
#bars .row.right { flex-direction: row-reverse; float: right; }
#bars .row.left { float: left; clear: left; }
#bars .ic { width: 18px; height: 18px; position: relative; image-rendering: pixelated; }
#bars .ic img { position: absolute; inset: 0; width: 18px; height: 18px; image-rendering: pixelated; }
#inv { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; background: #0009; z-index: 5;
  font: 14px monospace; color: #404040; }
#inv .wrap { display: flex; gap: 6px; align-items: flex-start; }
#inv .panel, #inv .book { background: #c6c6c6; padding: 10px 12px; border: 3px solid; border-color: #fff #555 #555 #fff;
  border-radius: 4px; box-shadow: 0 0 0 2px #000; }
#inv .slot { background: #8b8b8b center / 32px 32px no-repeat; border: 2px solid; border-color: #373737 #fff #fff #373737; }
#inv .slot.drag { background-color: #a8a8a8; }
#inv .label { margin: 2px 0 4px; }
#inv .top { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 8px; min-height: 172px; }
#inv .grid { display: grid; gap: 0; }
#inv .grid.g2 { grid-template-columns: repeat(2, 40px); }
#inv .grid.g3 { grid-template-columns: repeat(3, 40px); }
#inv .grid.g9 { grid-template-columns: repeat(9, 40px); }
#inv .grid.g5 { grid-template-columns: repeat(5, 40px); }
#inv .grid.mid { justify-content: center; }
#inv .grid.hot { margin-top: 10px; }
#inv .armor { display: grid; grid-template-columns: 40px; }
#inv .armor .offhand { margin-top: 6px; } /* ô tay trái (6a) dưới 4 ô giáp */
#inv .preview { width: 104px; height: 150px; background: #000; border: 2px solid; border-color: #373737 #fff #fff #373737; }
#inv .craftbox { margin-left: 8px; }
#inv.workbench .craftbox { margin-left: 30px; }
#inv .craftrow { display: flex; align-items: center; gap: 14px; }
#inv .arrow { font-size: 30px; color: #8b8b8b; }
#inv .slot.result { width: 52px; height: 52px; }
#inv .slot.result img { left: 8px; top: 8px; }
#inv .side { display: flex; flex-direction: column; justify-content: flex-end; height: 150px; }
#inv .bookbtn { width: 44px; height: 44px; padding: 4px; cursor: pointer; background: #c6c6c6; border: 2px solid;
  border-color: #fff #555 #555 #fff; align-self: center; }
#inv .bookbtn img { width: 32px; height: 32px; image-rendering: pixelated; }
#inv.workbench .bookbtn { margin-top: 48px; }
#inv .container { min-width: 378px; }
#inv .furnace { display: flex; align-items: center; gap: 22px; margin-left: 70px; }
#inv .fcol { display: flex; flex-direction: column; align-items: center; gap: 4px; }
#inv .fire { position: relative; width: 28px; height: 28px; }
#inv .fire img { position: absolute; inset: 0; width: 28px; height: 28px; image-rendering: pixelated; }
#inv .progress { width: 48px; height: 16px; background: #8b8b8b; border: 2px solid; border-color: #373737 #fff #fff #373737; }
#inv .progress .fill { height: 100%; width: 0; background: #e8e8e8; }
#inv h3 { margin: 0 0 6px; font-size: 14px; }
/* sổ công thức (kiểu sách công thức Minecraft, ảnh gui/sprites/recipe_book của jar) */
#inv .book { position: relative; width: 266px; color: #303030; padding: 10px 10px 8px; margin-right: 40px; }
#inv .bhead { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
#inv .bicon { width: 18px; height: 18px; image-rendering: pixelated; }
#inv .bsearch { flex: 1; min-width: 0; height: 22px; background: #000; color: #fff; border: 2px solid; border-color: #373737 #fff #fff #373737;
  font: 14px monospace; padding: 0 4px; outline: none; }
#inv .bsearch::placeholder { color: #8b8b8b; font-style: italic; }
#inv .bfilter { width: 52px; height: 32px; border: none; cursor: pointer; background: center / 100% 100% no-repeat; image-rendering: pixelated; }
#inv .bgrid { display: grid; grid-template-columns: repeat(5, 50px); grid-auto-rows: 50px; gap: 2px; min-height: 208px; align-content: start; }
#inv .brec, #inv .bpop .brec { position: relative; width: 50px; height: 50px; border: none; padding: 0; cursor: pointer;
  background: center / 100% 100% no-repeat; image-rendering: pixelated; }
#inv .brec img { position: absolute; left: 9px; top: 9px; width: 32px; height: 32px; image-rendering: pixelated; }
#inv .brec .cnt { position: absolute; right: 5px; bottom: 3px; color: #fff; text-shadow: 2px 2px 0 #3f3f3f; font: 14px monospace; }
#inv .brec:hover { filter: brightness(1.15); }
#inv .bempty { grid-column: 1 / -1; color: #555; padding: 20px 0; text-align: center; }
#inv .bnavrow { display: flex; align-items: center; justify-content: center; gap: 14px; height: 34px; }
#inv .bnav { width: 24px; height: 34px; border: none; cursor: pointer; background: center / 100% 100% no-repeat; image-rendering: pixelated; }
#inv .bnav.back { background-image: url(/ui/recipe_book/page_backward.png); }
#inv .bnav.next { background-image: url(/ui/recipe_book/page_forward.png); }
#inv .bnav.back:hover { background-image: url(/ui/recipe_book/page_backward_highlighted.png); }
#inv .bnav.next:hover { background-image: url(/ui/recipe_book/page_forward_highlighted.png); }
#inv .bpage { color: #fff; text-shadow: 2px 2px 0 #3f3f3f; min-width: 40px; text-align: center; }
#inv .btabs { position: absolute; left: 100%; top: 8px; display: flex; flex-direction: column; gap: 2px; }
#inv .btab { width: 62px; height: 54px; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 0;
  padding: 0 0 0 4px; background: url(/ui/recipe_book/tab.png) left / 70px 54px no-repeat; image-rendering: pixelated; margin-left: -6px; }
#inv .btab.on { background-image: url(/ui/recipe_book/tab_selected.png); width: 70px; margin-left: -6px; }
#inv .btab img { width: 26px; height: 26px; image-rendering: pixelated; margin-left: -6px; }
#inv .btab img:first-child { margin-left: 0; }
#inv .bpop { display: none; position: absolute; z-index: 2; grid-template-columns: repeat(4, 50px); gap: 2px; padding: 4px;
  background: #c6c6c6; border: 3px solid; border-color: #fff #555 #555 #fff; box-shadow: 0 0 0 2px #000; }
#inv .slot.gok { background-color: #c6c6c6; }
#inv .slot.gno { background-color: #ff2020a0; }
#inv .slot img.ghost { opacity: 0.55; pointer-events: none; }
#cursor { position: fixed; pointer-events: none; z-index: 6; width: 40px; height: 40px; background: none; border: none; }
`;

export function injectStyles(): void {
  const el = document.createElement("style");
  el.textContent = CSS + MENU_CSS; // menu: menuStyles.ts
  document.head.appendChild(el);
}
