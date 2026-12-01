// Đồng bộ block với server (Giai đoạn 5a): client tự sinh địa hình theo seed; khi bắt đầu sinh một
// chunk thì đăng ký với server, server gửi danh sách ô đã sửa của chunk đó và mọi thay đổi sau này.
// Ô đến trước khi chunk sinh xong được giữ chờ rồi áp vào ngay lúc chunk vào thế giới. Server luôn trả lời
// đăng ký (kể cả rỗng); chunk chỉ được dựng mesh khi nó và các chunk kề đã nhận trả lời (ready).
import { blockIndex, chunkKey, lightChanges, type BlockId, type Chunk, type World } from "../../../shared/src/index.js";
import type { Connection } from "./connection.js";

export class WorldSync {
  /** chunk chưa sinh xong → [chỉ số, cell, ...] chờ áp. */
  private readonly pending = new Map<number, number[]>();
  private readonly generating = new Set<number>();
  /** Chunk đã nhận danh sách ô đã sửa từ server (kể cả rỗng) kể từ lần sinh gần nhất. */
  private readonly synced = new Set<number>();
  private add: number[] = [];
  private remove: number[] = [];
  /** (10a) Cõi đang ở: gửi kèm đăng ký để server bỏ gói của cõi cũ. */
  dim = 0;

  constructor(
    private readonly world: World,
    private readonly conn: Connection,
    /** light = thay đổi có thể làm đổi ánh sáng xung quanh. */
    private readonly onChange: (x: number, y: number, z: number, light: boolean, before: number, after: number) => void,
    private readonly onSnapshot: (c: Chunk) => void = () => undefined,
    private readonly onConfirmed: (x: number, y: number, z: number) => void = () => undefined,
  ) {}

  /** (10a) Đổi cõi: quên mọi chunk (server đã hủy đăng ký). */
  reset(dim: number): void {
    this.dim = dim;
    for (const s of [this.pending, this.generating, this.synced]) s.clear();
    this.add = [];
    this.remove = [];
  }

  genStart(cx: number, cz: number): void {
    this.generating.add(chunkKey(cx, cz));
    this.synced.delete(chunkKey(cx, cz));
    this.add.push(cx, cz);
  }

  removed(cx: number, cz: number): void {
    const k = chunkKey(cx, cz);
    this.pending.delete(k);
    this.generating.delete(k);
    this.synced.delete(k);
    this.remove.push(cx, cz);
  }

  /** Chunk vừa sinh xong: ghi các ô đã sửa đang chờ (chưa có mesh nên không cần dựng lại). */
  added(c: Chunk): void {
    const k = chunkKey(c.cx, c.cz);
    this.generating.delete(k);
    const p = this.pending.get(k);
    if (!p) return;
    this.pending.delete(k);
    for (let i = 0; i < p.length; i += 2) {
      c.data[p[i]!] = p[i + 1]! & 0xffff;
      c.meta[p[i]!] = p[i + 1]! >> 16;
    }
    c.modified = true;
  }

  private set(cx: number, cz: number, index: number, cell: number): void {
    const x = cx * 16 + (index & 15), z = cz * 16 + ((index >> 4) & 15), y = index >> 8;
    if (this.world.getChunk(cx, cz)) {
      const old = this.world.getCell(x, y, z);
      if (old === cell) return this.onConfirmed(x, y, z);
      if (this.world.setBlock(x, y, z, (cell & 0xffff) as BlockId, cell >> 16)) this.onChange(x, y, z, lightChanges(old, cell), old, cell);
      return;
    }
    const k = chunkKey(cx, cz);
    if (!this.generating.has(k)) return;
    let p = this.pending.get(k);
    if (!p) this.pending.set(k, (p = []));
    p.push(index, cell);
  }

  /** Chunk đã nhận trả lời đăng ký: được phép dựng mesh (cùng các chunk kề). */
  ready(key: number): boolean {
    return this.synced.has(key);
  }

  /** Gói "chunk": các ô đã sửa của một chunk (trả lời đăng ký). */
  chunk(cx: number, cz: number, cells: number[]): void {
    const k = chunkKey(cx, cz);
    const c = this.world.getChunk(cx, cz);
    if (c && !this.synced.has(k)) {
      // chưa có mesh nào dùng chunk này (chờ ready): ghi thẳng, không cần dựng lại
      for (let i = 0; i + 1 < cells.length; i += 2) {
        c.data[cells[i]!] = cells[i + 1]! & 0xffff;
        c.meta[cells[i]!] = cells[i + 1]! >> 16;
      }
      if (cells.length) { c.modified = true; this.onSnapshot(c); }
    } else for (let i = 0; i + 1 < cells.length; i += 2) this.set(cx, cz, cells[i]!, cells[i + 1]!);
    if (c || this.generating.has(k)) this.synced.add(k);
  }

  /** Gói "blocks": [x, y, z, cell, ...]. */
  blocks(list: number[]): void {
    for (let i = 0; i + 3 < list.length; i += 4) {
      const x = list[i]!, y = list[i + 1]!, z = list[i + 2]!;
      this.set(x >> 4, z >> 4, blockIndex(x & 15, y, z & 15), list[i + 3]!);
    }
  }

  /** Gửi đăng ký / hủy đăng ký gom lại (gọi mỗi khung hình). */
  flush(): void {
    if (!this.add.length && !this.remove.length) return;
    this.conn.send({ t: "sub", add: this.add, remove: this.remove, d: this.dim });
    this.add = [];
    this.remove = [];
  }
}
