// Sổ công thức kiểu Minecraft (bên phải giao diện túi đồ / bàn chế tạo): ô tìm kiếm, nút lọc "chỉ món chế được", 5 tab theo mục
// của client.jar, lưới 5 × 4 có lật trang, ảnh nền ô / tab / nút lấy từ gui/sprites/recipe_book của jar. Viền trắng = chế được,
// viền đỏ = thiếu nguyên liệu. Bấm món chế được thì xếp nguyên liệu vào lưới (Shift: nhiều bộ); bấm món còn thiếu thì hiện gợi ý
// xếp trên lưới chế tạo (ô có đồ nền trắng, ô thiếu nền đỏ). Nút có nhiều biến thể (16 màu, loài gỗ) mở bảng chọn.
import { canFill, ghostLayout, type GhostCell, type InvAction, type Inventory, type Recipe } from "../../../shared/src/index.js";
import { STR_BOOK } from "../stringsBook.js";
import { iconUrl, itemName } from "./itemIcons.js";
import { BOOK_TABS, TAB_ICONS, visibleGroups, type BookGroup, type BookTab } from "./recipeBookData.js";

const PAGE = 20, SPRITES = "/ui/recipe_book/";
const STORE = "recipeBook";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
};
function load(): { open: boolean; filter: boolean } {
  try { return { open: false, filter: false, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") }; } catch { return { open: false, filter: false }; }
}

export interface Ghost { recipe: Recipe; cells: GhostCell[] }

export class RecipeBook {
  readonly el = el("div", "book");
  private readonly input = el("input", "bsearch");
  private readonly filterBtn = el("button", "bfilter");
  private readonly grid = el("div", "bgrid");
  private readonly pageLabel = el("span", "bpage");
  private readonly back = el("button", "bnav back");
  private readonly next = el("button", "bnav next");
  private readonly tabsEl = el("div", "btabs");
  private readonly pop = el("div", "bpop");
  private tab: BookTab = "all";
  private page = 0;
  private filter: boolean;
  private key = "";
  ghost: Ghost | null = null;
  visible: boolean;

  constructor(private readonly inv: Inventory, private readonly act: (a: InvAction) => void, private readonly changed: () => void) {
    const saved = load();
    this.visible = saved.open;
    this.filter = saved.filter;
    const head = el("div", "bhead"), icon = el("img", "bicon");
    icon.src = "/ui/search.png";
    this.input.placeholder = STR_BOOK.search;
    this.input.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });
    this.input.addEventListener("input", () => { this.page = 0; this.key = ""; this.refresh(); });
    this.filterBtn.addEventListener("mousedown", (e) => { e.stopPropagation(); this.filter = !this.filter; this.page = 0; this.save(); this.refresh(true); });
    head.append(icon, this.input, this.filterBtn);
    const nav = el("div", "bnavrow");
    this.back.addEventListener("mousedown", (e) => { e.stopPropagation(); this.page--; this.refresh(true); });
    this.next.addEventListener("mousedown", (e) => { e.stopPropagation(); this.page++; this.refresh(true); });
    nav.append(this.back, this.pageLabel, this.next);
    for (const t of BOOK_TABS) {
      const b = el("button", "btab");
      b.dataset.tab = t;
      b.title = STR_BOOK.tabs[t] ?? t;
      for (const item of TAB_ICONS[t]) { const img = el("img"); if (iconUrl(item)) img.src = iconUrl(item); b.appendChild(img); }
      b.addEventListener("mousedown", (e) => { e.stopPropagation(); this.tab = t; this.page = 0; this.refresh(true); });
      this.tabsEl.appendChild(b);
    }
    this.pop.addEventListener("mousedown", (e) => e.stopPropagation());
    this.el.append(head, this.grid, nav, this.tabsEl, this.pop);
    this.el.addEventListener("mousedown", () => this.closePop());
    this.el.style.display = this.visible ? "" : "none";
  }

  private save(): void {
    try { localStorage.setItem(STORE, JSON.stringify({ open: this.visible, filter: this.filter })); } catch { /* không lưu được: bỏ qua */ }
  }

  /** Hiện / ẩn (nút sách); remember = ghi nhớ cho lần mở túi đồ sau. */
  show(on: boolean, remember = true): void {
    this.visible = on;
    this.el.style.display = on ? "" : "none";
    if (!on) { this.clearGhost(); this.closePop(); }
    if (remember) this.save();
    this.refresh(true);
  }

  toggle(): void { this.show(!this.visible); }

  /** Trạng thái mở / đóng đã ghi nhớ (dùng khi mở túi đồ). */
  remembered(): boolean { return load().open; }

  clearGhost(): void {
    if (!this.ghost) return;
    this.ghost = null;
    this.changed();
  }

  private closePop(): void { this.pop.style.display = "none"; }

  /** Bấm một công thức: đủ thì xếp vào lưới, thiếu thì hiện gợi ý trên lưới. */
  private choose(r: Recipe, shift: boolean): void {
    this.closePop();
    if (canFill(this.inv, r)) {
      this.ghost = null;
      this.act({ t: "book", recipe: r.id, all: shift });
    } else {
      if (this.inv.craft.some(Boolean)) this.act({ t: "craftSize", n: this.inv.craftSize }); // trả đồ trong lưới về túi như bản gốc
      this.ghost = { recipe: r, cells: ghostLayout(this.inv, r) };
    }
    this.changed();
  }

  private button(r: Recipe, ok: boolean, many: boolean): HTMLButtonElement {
    const b = el("button", `brec ${ok ? "ok" : "no"}`);
    b.style.backgroundImage = `url(${SPRITES}slot_${many ? "many_" : ""}${ok ? "craftable" : "uncraftable"}.png)`;
    b.appendChild(Object.assign(el("img"), { src: iconUrl(r.out.item) }));
    if (r.out.count > 1) b.appendChild(Object.assign(el("span", "cnt"), { textContent: String(r.out.count) }));
    b.title = `${itemName(r.out.item)}\n${ok ? STR_BOOK.craftable : STR_BOOK.missing}`;
    return b;
  }

  private openPop(anchor: HTMLElement, g: BookGroup, ok: boolean[]): void {
    this.pop.innerHTML = "";
    g.recipes.forEach((r, i) => {
      const b = this.button(r, ok[i]!, false);
      b.addEventListener("mousedown", (e) => { e.stopPropagation(); this.choose(r, e.shiftKey); });
      this.pop.appendChild(b);
    });
    this.pop.style.display = "grid";
    this.pop.style.left = `${anchor.offsetLeft - 4}px`;
    this.pop.style.top = `${anchor.offsetTop + anchor.offsetHeight}px`;
  }

  /** Gọi mỗi khung khi giao diện mở: chỉ dựng lại khi túi / lưới / bộ lọc đổi. */
  refresh(force = false): void {
    if (!this.visible) return;
    if (this.ghost && this.inv.craft.some(Boolean)) this.ghost = null; // đã đặt đồ vào lưới: bỏ gợi ý
    const bag = [...this.inv.main, ...this.inv.craft].map((s) => (s ? `${s.item}:${s.count}` : "")).join(",");
    const key = `${this.inv.craftSize}|${this.tab}|${this.filter}|${this.page}|${this.input.value}|${bag}`;
    if (!force && key === this.key) return;
    this.key = key;
    const list = visibleGroups(this.inv, this.tab, this.input.value, this.filter);
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.grid.innerHTML = "";
    for (const { group, ok } of list.slice(this.page * PAGE, this.page * PAGE + PAGE)) {
      const first = Math.max(0, ok.indexOf(true)), many = group.recipes.length > 1;
      const b = this.button(group.recipes[first]!, ok[first]!, many);
      if (many) b.title = `${itemName(group.recipes[first]!.out.item)}\n${STR_BOOK.variants(group.recipes.length)}`;
      b.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        if (many) this.openPop(b, group, ok);
        else this.choose(group.recipes[0]!, e.shiftKey);
      });
      this.grid.appendChild(b);
    }
    if (!list.length) this.grid.appendChild(Object.assign(el("div", "bempty"), { textContent: STR_BOOK.empty }));
    this.pageLabel.textContent = pages > 1 ? `${this.page + 1}/${pages}` : "";
    this.back.style.visibility = this.page > 0 ? "" : "hidden";
    this.next.style.visibility = this.page < pages - 1 ? "" : "hidden";
    this.filterBtn.style.backgroundImage = `url(${SPRITES}filter_${this.filter ? "enabled" : "disabled"}.png)`;
    this.filterBtn.title = this.filter ? STR_BOOK.filterOn : STR_BOOK.filterOff;
    for (const t of this.tabsEl.children as HTMLCollectionOf<HTMLElement>) {
      t.classList.toggle("on", t.dataset.tab === this.tab);
      t.querySelectorAll("img").forEach((img, i) => { if (!img.getAttribute("src")) img.src = iconUrl(TAB_ICONS[t.dataset.tab as BookTab][i]!); });
    }
  }
}
