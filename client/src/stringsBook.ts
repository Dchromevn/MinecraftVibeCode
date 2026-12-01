// Chữ của sổ công thức (kiểu sách công thức Minecraft).
export const STR_BOOK = {
  search: "Tìm kiếm...",
  tabs: { all: "Tất cả", equipment: "Trang bị", building: "Khối xây dựng", misc: "Linh tinh", redstone: "Đá đỏ" } as Record<string, string>,
  filterOn: "Đang hiện món chế được",
  filterOff: "Đang hiện tất cả",
  variants: (n: number) => `${n} loại — bấm để chọn`,
  missing: "Thiếu nguyên liệu (ô đỏ trên lưới)",
  craftable: "Bấm để xếp nguyên liệu, Shift + bấm xếp nhiều bộ",
  empty: "Không có công thức",
};
