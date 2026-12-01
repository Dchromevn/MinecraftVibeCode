# PLAN.md — Đặc tả và kế hoạch dự án Voxel Survival

Tài liệu này là đặc tả đầy đủ. Quy tắc làm việc nằm trong `AGENTS.md`.
Làm lần lượt từng giai đoạn, mỗi lần một giai đoạn, dừng lại sau mỗi giai đoạn
để người dùng chơi thử.

> GHI CHÚ CHUYỂN HƯỚNG: phiên bản trước của file này mô tả game PvP theo trận
> (bản đồ 256x256 cố định, vòng bo). Dự án đã chuyển sang SINH TỒN THẾ GIỚI MỞ.
> Giai đoạn 0 và 1 đã làm xong theo bản cũ và được giữ lại; Giai đoạn 2a sẽ
> chuyển thế giới cố định thành thế giới vô hạn. Mọi thứ về trận đấu, vòng bo,
> sảnh chờ, phòng chơi, thùng tiếp tế đã bị BỎ.
>
> GHI CHÚ 2026-11-12: thêm quặng vàng (có bản đá sâu) và quặng ngọc lục bảo,
> cấp đồ vàng, giáp vàng, táo vàng; than/sắt dày gấp đôi; hầm mỏ dày hơn
> (vùng 160x160, tối đa 70 đoạn, thử lại vị trí tâm). Phần sinh thế giới làm
> trong 2b; vật phẩm, chế tạo, nung, ăn làm ở Giai đoạn 4 như các món khác.
>
> GHI CHÚ 2026-11-13: thêm Giai đoạn 4d (cây thông / bạch dương / keo, hoa, xương rồng) và
> 4e (bậc / tấm / tường, thuốc nhuộm 16 màu, đồ sắt, cửa sắt + nút / cần gạt, lửa không lan),
> làm sau khi 5a test xong và trước 5b. Thông số ở mục 2.13.
>
> GHI CHÚ 2026-11-14: rà danh sách sinh vật theo client.jar (bản 26.3) — mục 2.7 nay liệt kê đủ
> mọi sinh vật có skin: quái thù địch, động vật, dưới nước, làng, Vực Lửa, Cõi Hư Không, và danh
> sách chờ (sinh vật cần biome / công trình chưa có). Giai đoạn 7 chia 7a–7d, Giai đoạn 8 chia
> 8a–8b. Chỉ số chi tiết ở MECHANICS.md mục 8 (viết lại), 15 (hiệu ứng), 16 (vụ nổ).
>
> GHI CHÚ 2026-11-14 (sau 7b): thêm 7b2 — biome đầm lầy (biome thứ 7; ban đầu chỉ ở xa gốc ≥ 1600 block, đã bỏ khi
> làm lại thế giới); nhà phù thủy (phù thủy chỉ sinh ở đây) chuyển vào đầm lầy, có rương.
> Thông số ở DESIGN.md mục "Đầm lầy, nhà phù thủy (7b2)".
>
> GHI CHÚ 2026-11-16 (người dùng chọn): Giai đoạn 10 coi như xong sau 10d2, BỎ 10e (Quỷ héo, Ma bay hiền).
> Giai đoạn 9 chia 9a–9e (xem dưới); KHÔNG làm âm thanh / nhạc; CÓ làm bản đồ nhỏ. Thêm 9a (menu chính + danh sách server, menu
> Esc, ẩn bảng thông số, lệnh /admin cho mọi người); trước mắt chạy server trên máy nhà + Cloudflare tunnel.

---

## 1. Tổng quan

Game voxel sinh tồn thế giới mở nhiều người chơi, góc nhìn thứ nhất, chạy trên
trình duyệt. Người chơi cùng sống trong một thế giới vô hạn được lưu lại lâu
dài: khai thác, chế tạo, xây nhà, trồng trọt, khám phá hang động và hầm mỏ bỏ
hoang, chống lại quái vật ban đêm, giao dịch với dân làng, và có thể đánh nhau
(PvP bật/tắt được).

Lối chơi lấy cảm hứng từ thể loại sandbox khối vuông, nhưng tên, texture, model
và âm thanh phải là nguyên bản hoặc có giấy phép mở.

### Công nghệ

- Client: TypeScript + Three.js + Vite
- Server: Node.js + WebSocket (thư viện `ws`), server-authoritative
- Code dùng chung đặt trong `/shared`
- Lưu thế giới: file trên đĩa của server (thư mục `/server/data`)
- Quản lý bằng npm workspaces

### Cấu trúc thư mục

```
/client          Vite + Three.js
  /public/textures   texture block (16x16)
  /public/icons      icon vật phẩm (16x16)
  /public/entities   skin sinh vật
  /src
/server          Node.js + ws
  /src
  /data          thế giới đã lưu, KHÔNG commit
/shared          kiểu dữ liệu, hằng số, bảng dữ liệu, sinh địa hình, vật lý
  /src
/scripts         script tiện ích (import-textures, ...)
/assets-src      tài nguyên gốc tải về, KHÔNG commit
AGENTS.md  PLAN.md  DESIGN.md  PROGRESS.md  CREDITS.md
```

### Danh sách giai đoạn

| GĐ | Nội dung | Trạng thái |
|---|---|---|
| 0 | Dựng khung | đã xong |
| 1 | Thế giới voxel cơ bản (bản cố định) | đã xong |
| 2a | Thế giới vô hạn và biome | đã xong |
| 2b | Hang động, hầm mỏ, ánh sáng, block mới | đã xong |
| 3a | Dữ liệu phụ của block, vật lý người chơi, hình dạng block | đã xong |
| 3b | Đào, đặt, chỗ bám, cát rơi | đã xong |
| 4a | Vật phẩm, túi đồ, chế tạo, sinh tồn | đã xong |
| 4b | Rương, lò nung, cửa, trồng trọt | đã xong |
| 4c | Chất lỏng, xô | đã xong |
| 5a | Server làm chủ thế giới, chơi chung qua link | đã xong |
| 4d | Loài cây mới, hoa, xương rồng (sau 5a, trước 5b) | đã xong |
| 4e | Bậc, tấm, tường, gỗ theo loài (trước 5b) | đã xong |
| 4f | 16 màu, đồ sắt (trước 5b) | đã xong |
| 5b | Lưu thế giới, đăng nhập | đã xong |
| 5c | Server tính di chuyển, chống gian lận, mạng trễ | đã xong |
| 6a | Cận chiến, khiên, quét kiếm, tay trái, chat, vùng an toàn, lệnh quản trị | đã xong |
| 6b | Cung tên, hạt chí mạng (không âm thanh) | đã xong |
| 7a | Ngày đêm, hệ thống thực thể, giường, 7 sinh vật cơ bản | |
| 7b | Quái thêm (quái nổ, kẻ hư không, khối nhầy, biến thể xác sống / bộ xương, nhện hang, bóng ma đêm, phù thủy, mọt đá), hiệu ứng, vụ nổ | đã xong |
| 7b2 | Biome đầm lầy, nhà phù thủy có rương (người dùng chọn 2026-11-14) | |
| 7c | Động vật thêm (thỏ, sói, cáo, dê, gấu trắng, lạc đà không bướu, tatu, dơi), sinh vật dưới nước | |
| 7d | Cưỡi thú: ngựa, lừa, la, yên, dây dắt | |
| 7e | Công cụ nhập mẫu công trình (.nbt) từ client.jar; lều tuyết, cổng đổ nát, kim tự tháp sa mạc, trại bỏ hoang (người dùng chọn 2026-11-14; làm trước 7d — người dùng chọn 2026-11-15) | |
| 7f | Công trình dưới nước: tàu đắm, tàn tích đại dương (người dùng chọn 2026-11-15: bỏ kho báu chôn, mỗi loại 1–2 cái cả thế giới) | |
| 8a | Làng, dân làng, người sắt, mèo, dân làng xác sống, thương nhân lang thang | |
| 8b | Kẻ cướp, tiền đồn, cuộc cướp làng | |
| 8c–8h | (Tùy chọn, hỏi người dùng sau 8b) Công trình lớn: dinh thự rừng, đền rừng rậm, đền đại dương, khảo cổ + tàn tích đường mòn, phòng thử thách, thành phố cổ | |
| 9a | Menu chính (danh sách server), menu Esc (thoát), ẩn bảng thông số, lệnh /admin | xong (2026-11-23) |
| 9b | Độ bền: tự kết nối lại, giới hạn gói tin, sao lưu, log lỗi | người dùng coi như xong (2026-11-23) |
| 9c | Tối ưu: greedy meshing, tick server, lưu file vùng, băng thông | người dùng coi như xong (2026-11-23) |
| 9d | Cảm giác game + cài đặt: hạt, mây, tọa độ, bản đồ nhỏ, cài đặt trong menu Esc, đổi phím (không âm thanh) | người dùng coi như xong (2026-11-23) |
| 9e | Phát hành: Dockerfile, DEPLOY.md, README, CREDITS, chạy thử công khai | người dùng coi như xong (2026-11-23) |
| 10 | (Tùy chọn) Vực Lửa — thế giới thứ hai (10a–10d2; bỏ 10e — người dùng chọn 2026-11-16) | đã xong |
| 11 | (Tùy chọn) Pha chế thuốc (11p) + Cõi Hư Không — thế giới cuối và trùm (11a–11e); kế hoạch + LỰA CHỌN chốt 2026-11-23 | 11p xong; 11a chờ người dùng test |
| 12 | Mạch đá đỏ (redstone): 12a dây / đuốc / đèn + nguồn, cơ cấu thật · 12b bộ lặp, bộ so sánh · 12c pít-tông, quan sát viên · 12d phễu, máy phân phát / thả · 12e cảm biến · 12f (tùy chọn) xe goòng | xem từng phần trong PROGRESS.md |

Giai đoạn 10 và 11 chỉ làm khi người dùng yêu cầu. Các giai đoạn công trình lớn 8c–8h cũng chỉ làm khi người dùng yêu cầu (thứ tự đã chọn 2026-11-14, xem dưới Giai đoạn 8b).

---

## 2. Thông số game

`DESIGN.md` là bản sao của mục này và là nguồn sự thật. Khi file này đổi,
cập nhật `DESIGN.md` theo, giữ lại các chỉnh sửa người dùng đã làm.

### 2.1 Thế giới

- Vô hạn theo chiều ngang (giới hạn mềm ±100.000 block để tránh sai số số thực),
  cao 128 (y = 0 đến 127).
- Chunk 16x16, cao 128, lưu bằng `Uint8Array` (hoặc `Uint16Array` nếu cần hơn
  256 loại block). Chunk được nhận diện bằng tọa độ (cx, cz).
- Mực nước biển y = 62. Mặt đất từ khoảng y = 55 (đáy biển) đến y = 110 (núi).
- y = 0 là đá nền, không phá được.
- Cùng seed phải sinh ra cùng thế giới, trên cả client và server.

Biome (chọn theo hai trường noise nhiệt độ và độ ẩm, chuyển tiếp mượt):

| Biome | Mặt đất | Cây và trang trí |
|---|---|---|
| Đồng cỏ | cỏ, đất | cây thưa (sồi, ít bạch dương; phần nóng khô có keo — 4d), cỏ cao dày, hoa theo đám (4d) |
| Rừng | cỏ, đất | cây dày (sồi + khoảng 30% bạch dương — 4d), cỏ cao, hoa theo đám (4d) |
| Sa mạc | cát, sa thạch bên dưới | xương rồng (4d), không cây |
| Đồng tuyết | tuyết phủ trên cỏ | cây thông thưa (4d) |
| Núi | đá lộ ra trên cao, tuyết trên đỉnh | cây thông thưa ở chân núi (4d) |
| Đại dương | nước, đáy cát và sỏi | không |

Nước tự nhiên trên mặt đất (sinh theo seed + tọa độ, liền mạch qua chunk):
- Sông: trường noise riêng, nơi giá trị gần 0 thì khoét lòng sông rộng 5–12
  block, sâu 3–5 block, mặt nước y = 62, uốn lượn và đổ ra biển; bờ thoải, đáy
  cát và sỏi; không cắt qua núi cao hơn y = 85.
- Hồ: đường kính 8–20 block ở vùng đất bằng, khoảng 1 hồ mỗi vùng 128x128;
  mặt nước bằng điểm thấp nhất của bờ, có thể cao hơn mực biển.
- Mạch nước trên núi: thỉnh thoảng một nguồn nước gắn trên vách núi (chỉ biome
  núi, vách cao ≥ 4 block, có đá phía trên), để chảy thành thác khi có nước chảy
  (Giai đoạn 4). Không đặt trên đồi cỏ thường.
- Núi phủ tuyết đều mọi mặt trên (cả đá và cỏ) từ đường tuyết y ≈ 90 trở lên;
  đá chỉ lộ ở mặt vách dựng đứng.
- Hiển thị nước: mặt nước bán trong suốt, có gợn sóng nhẹ và texture trôi chậm;
  đáy và vách dưới nước tối dần, ám xanh theo độ sâu (không nhìn rõ đáy hồ sâu).
  Dòng chảy có hướng làm ở Giai đoạn 4.
- Nước sinh sẵn (biển, sông, hồ, hồ ngầm) phải "tĩnh": không ô nước nào có
  không khí bên cạnh hoặc bên dưới. Chỉ các mạch nước/dung nham là ô "hở".

Dưới lòng đất:
- Lớp: mặt biome → 3 lớp đất (hoặc cát/sa thạch) → đá → đá sâu (y < 8) → đá nền.
  Quặng chỉ thay ô đá thường (riêng quặng vàng có thêm bản trong đá sâu), nên
  kim cương nằm ở y = 8–15.
- Quặng theo cụm, kèm số lần thử mỗi chunk: than (y < 100, cụm 13, 20 lần),
  sắt (y < 64, cụm 9, 15 lần), vàng (y < 32, cụm 4–8, 2 lần),
  kim cương (y < 16, cụm 3, 3 lần). Mục tiêu: đi trong hang, mỗi chunk thấy
  khoảng 4–5 khối than và 4 khối sắt lộ trên vách.
- Quặng ngọc lục bảo: chỉ trong biome núi, y < 100, từng khối lẻ (không theo
  cụm), 3–8 lần thử mỗi chunk núi.
- Hang dạng "sợi mì": noise 3D, đục rỗng nơi hai trường noise cùng gần 0.
- Hang lớn dạng "phô mai": noise 3D tần số thấp, hiếm hơn.
- Hang không đục đá nền; có cửa hang lộ ra mặt đất.
- Dưới y = 12: đáy hang là hồ dung nham.
- Hồ ngầm: trong hang lớn, phần đáy hang dưới một mực nước ngẫu nhiên của
  từng vùng (tính bằng noise, trong khoảng y = 20–50) được lấp đầy nước. Dưới
  y = 12 vẫn là dung nham, không trộn lẫn.
- Mạch nước trong hang: khoảng 1 nguồn mỗi chunk có hang (ngẫu nhiên), đặt trên
  trần hoặc vách hang để chảy thành dòng/thác nhỏ. Mạch dung nham tương tự nhưng
  hiếm hơn, chỉ dưới y = 30.
- Hang không đục vào ngay dưới đáy biển, sông, hồ (tránh nước tràn ngập hang).
- Hầm mỏ bỏ hoang: xem 2.9.

### 2.2 Block

Các block id 0–15 đã có từ Giai đoạn 1 được giữ nguyên id. Block mới thêm từ 16.

| id | Tên | Độ cứng (giây, tay không) | Công cụ | Rơi ra | Ghi chú |
|---|---|---|---|---|---|
| 0 | không khí | – | – | – | |
| 1 | cỏ | 0.9 | xẻng | đất | |
| 2 | đất | 0.75 | xẻng | đất | |
| 3 | đá | 7.5 | cuốc (bắt buộc) | đá cuội | |
| 4 | đá cuội | 10 | cuốc (bắt buộc) | đá cuội | |
| 5 | cát | 0.75 | xẻng | cát | rơi xuống khi bên dưới trống |
| 6 | thân gỗ | 3 | rìu | thân gỗ | |
| 7 | lá | 0.3 | – | 5% táo, 5% cây non | |
| 8 | ván gỗ | 3 | rìu | ván gỗ | |
| 9 | quặng than | 15 | cuốc gỗ+ | than | |
| 10 | quặng sắt | 15 | cuốc đá+ | sắt thô | ĐỔI: không rơi thẳng thỏi nữa, phải nung |
| 11 | quặng kim cương | 15 | cuốc sắt+ | kim cương | |
| 12 | bàn chế tạo | 3.75 | rìu | bàn chế tạo | |
| 13 | rương | 3.75 | rìu | rương + đồ bên trong | |
| 14 | đá nền | không phá được | – | – | |
| 15 | cỏ cao | 0 | – | 10% hạt | không va chạm |
| 16 | sỏi | 0.9 | xẻng | sỏi (10% đá lửa) | rơi xuống khi bên dưới trống |
| 17 | nước | – | – | – | chất lỏng, xem 2.10 |
| 18 | dung nham | – | – | – | chất lỏng, phát sáng 15, gây cháy |
| 19 | đá cuội rêu | 10 | cuốc (bắt buộc) | đá cuội rêu | |
| 20 | sa thạch | 4 | cuốc (bắt buộc) | sa thạch | |
| 21 | tuyết phủ | 0.5 | xẻng | không | lớp mỏng trên cỏ ở biome tuyết |
| 22 | hàng rào gỗ | 3 | rìu | hàng rào | hộp va chạm cao 1.5 |
| 23 | đường ray | 1 | cuốc | đường ray | không va chạm, nằm sát sàn |
| 24 | mạng nhện | 6 | kiếm | sợi tơ | đi qua bị chậm 75% |
| 25 | đuốc | 0 | – | đuốc | phát sáng 14, không va chạm |
| 26 | lò nung | 5 | cuốc (bắt buộc) | lò nung | phát sáng 13 khi đang cháy |
| 27 | kính | 0.45 | – | không | trong suốt |
| 28 | thang | 0.6 | rìu | thang | gắn vào tường, leo được |
| 29 | cửa gỗ | 4.5 | rìu | cửa | cao 2 block, mở/đóng bằng chuột phải |
| 30 | đất cày | 0.9 | xẻng | đất | thấp hơn 1/16, ẩm khi gần nước trong 4 block |
| 31 | lúa mì | 0 | – | hạt (non) / lúa + hạt (chín) | 8 giai đoạn lớn |
| 32 | cây non | 0 | – | cây non | lớn thành cây sau 5–10 phút |
| 33 | giường | 0.3 | – | giường | dài 2 block, xem 2.7 |
| 34 | đá sâu | 12 | cuốc (bắt buộc) | đá sâu | thay đá ở y < 8 |
| 35 | quặng vàng | 15 | cuốc sắt+ | vàng thô | nung thành thỏi vàng |
| 36 | quặng vàng đá sâu | 20 | cuốc sắt+ | vàng thô | bản trong đá sâu (y < 8) |
| 37 | quặng ngọc lục bảo | 15 | cuốc sắt+ | ngọc lục bảo | chỉ ở núi, từng khối lẻ |
| 38 | cà rốt (cây) | 0 | – | chín: 2–5 cà rốt; non: 1 | trồng bằng cà rốt trên đất cày, 8 giai đoạn |
| 39 | khoai tây (cây) | 0 | – | chín: 2–5 khoai tây; non: 1 | trồng bằng khoai tây trên đất cày, 8 giai đoạn |
| 40 | củ cải đường (cây) | 0 | – | chín: 1 củ cải + 1–4 hạt; non: 1 hạt | 4 giai đoạn |
| 41 | dưa hấu | 1 | rìu | 3–7 lát dưa | quả, mọc cạnh thân dưa |
| 42 | bí ngô | 1 | rìu | bí ngô | quả, mọc cạnh thân bí; sinh rải rác trên cỏ |
| 43 | thân dưa | 0 | – | 1 hạt dưa | 8 giai đoạn, lớn hết thì mọc quả ra ô bên cạnh |
| 44 | thân bí | 0 | – | 1 hạt bí | như thân dưa |
| 45 | đá vỏ chai | 50 | cuốc kim cương | đá vỏ chai | nước chảy vào nguồn dung nham (Giai đoạn 4c) |

"Bắt buộc" nghĩa là đào bằng tay vẫn phá được nhưng không rơi gì.
Đào sai cấp công cụ với quặng: không rơi gì.

#### Dữ liệu phụ của block

Mỗi chunk có thêm một mảng 1 byte/block song song với mảng id block. Ý nghĩa
của byte do từng loại block quy định, khai báo trong `/shared/src/blocks.ts`;
block không dùng thì luôn là 0. Hàm đọc/ghi block nhận và trả cả id lẫn dữ liệu
phụ. Sinh thế giới ghi dữ liệu phụ ngay khi sinh (ray, đuốc trong hầm mỏ); mesh,
ánh sáng, va chạm và raycast đọc dữ liệu phụ để biết hình dạng, không đoán lại
theo ô kề lúc vẽ.

Hướng ngang: 0 = Nam (+Z), 1 = Tây (−X), 2 = Bắc (−Z), 3 = Đông (+X).

| Block | Ý nghĩa byte dữ liệu phụ |
|---|---|
| đuốc | 0 = cắm trên sàn; 1–4 = gắn tường ở hướng (giá trị − 1), nghiêng ra ngoài |
| thang | 0–3 = hướng bức tường mà thang bám vào |
| cửa | bit 0–1 hướng (tấm cửa nằm sát cạnh đó khi đóng), bit 2 đang mở, bit 3 nửa trên, bit 4 bản lề trái (cửa đôi: đặt hai cửa cùng hướng cạnh nhau thì tự ghép, cánh trái mở về bên trái, cánh phải mở về bên phải) |
| lúa mì | 0–7 = giai đoạn lớn |
| cà rốt, khoai tây | 0–7 = giai đoạn lớn; củ cải đường: 0–3 |
| thân dưa, thân bí | 0–7 = tuổi; 8–11 = đã ra quả, quả ở hướng (giá trị − 8) |
| nước, dung nham | bit 0–2 mức 0–7 (0 = nguồn), bit 3 đang rơi |
| lò nung | bit 0–1 hướng mặt trước, bit 2 đang cháy (sáng 13) |
| rương | bit 0–1 hướng mặt trước; bit 2–3: 0 rương đơn, 1 nửa trái, 2 nửa phải của rương đôi (trái/phải nhìn từ phía trước) |
| đường ray | bit 0–1 góc xoay, bit 2–3 dạng (0 thẳng, 1 cong, 2 ngã ba, 3 ngã tư) |
| giường | bit 0–1 hướng từ chân tới đầu, bit 2 = ô đầu giường |
| đất cày | bit 0 = ẩm (có nước trong 4 block ngang) |
| cây non | bit 0 = giai đoạn ẩn (0–1), qua giai đoạn cuối thì mọc thành cây |
| lá | bit 0 = lá do người chơi đặt (không bao giờ rụng); khoảng cách tới thân gỗ tính khi cần |

Từ Giai đoạn 5, server lưu dữ liệu phụ cùng với id block trong file lưu và gửi
kèm trong gói tin (chunk và thay đổi block).

#### Rương đôi (người dùng đồng ý 2026-11-12)

- Đặt một rương đơn sát cạnh một rương đơn khác, cùng hướng mặt trước, nằm cạnh nhau theo
  chiều ngang (vuông góc với hướng mặt trước) thì hai rương tự ghép thành rương đôi. Giữ
  Shift (ngồi) khi đặt thì không ghép. Tối đa 2 rương: rương thứ ba cạnh rương đôi là rương đơn.
- Rương đôi chứa 54 ô (6 hàng); mở bên nào cũng ra cùng giao diện: 27 ô của nửa trái ở
  trên, 27 ô của nửa phải ở dưới. Mỗi nửa vẫn lưu 27 ô của riêng nó.
- Phá một nửa: đồ trong nửa đó rơi ra (kèm 1 rương), nửa kia trở lại rương đơn, giữ đồ.
- Vẽ liền thành một khối dài 2 ô bằng ảnh rương đôi gốc (client.jar).
- Rương sinh sẵn trong hầm mỏ là rương đơn.

#### Chỗ bám của block

- Block cần chỗ bám: đuốc (sàn hoặc tường), thang (tường), đường ray (sàn), cửa
  và giường (sàn dưới ô thấp nhất): chỗ bám phải là khối đầy, không trong suốt
  (không tính lá, kính); riêng đuốc trên sàn được cắm trên đầu cột rào (như đuốc
  trong hầm mỏ). Cỏ cao, cây non: cỏ/đất/đất cày bên dưới. Lúa mì, cà rốt,
  khoai tây, củ cải đường, thân dưa, thân bí: đất cày bên dưới. Tuyết phủ: khối đầy bên dưới.
- Đặt block cũng phải kiểm tra chỗ bám: không đặt đuốc lên không khí, lá, kính;
  không đặt lúa lên block khác đất cày.
- Block mất chỗ bám thì rơi ra thành vật phẩm của nó (đường ray, đuốc, thang,
  cây non...); riêng cỏ cao rơi theo tỉ lệ như khi phá; tuyết phủ không rơi gì.
- Kiểm tra dây chuyền: block mất chỗ bám làm block khác mất chỗ bám thì xử lý
  tiếp. Cát/sỏi rơi xuống đè lên đuốc (hoặc block không va chạm khác) thì block
  đó rơi ra, cát/sỏi nằm vào chỗ đó.
- Cửa và giường chiếm 2 ô: phá một nửa thì nửa kia cũng mất, chỉ rơi 1 vật phẩm.

### 2.3 Công cụ, vũ khí, giáp

| Cấp | Độ bền | Hệ số tốc độ đào | Sát thương kiếm |
|---|---|---|---|
| gỗ | 60 | x2 | 4 |
| đá | 130 | x4 | 5 |
| sắt | 250 | x6 | 6 |
| kim cương | 1500 | x8 | 7 |
| vàng | 32 | x12 | 4 |

- Cấp vàng đào rất nhanh nhưng mau hỏng, và chỉ đào được những gì cuốc gỗ đào
  được: quặng sắt, vàng, kim cương, ngọc lục bảo đào bằng cuốc vàng không rơi gì.

- Loại công cụ: cuốc (đá, quặng), rìu (gỗ), xẻng (đất, cát, sỏi), kiếm,
  cuốc đất (biến đất/cỏ thành đất cày).
- Hệ số tốc độ chỉ áp dụng khi dùng đúng loại công cụ.
- Tay không: sát thương 1. Rìu: sát thương bằng kiếm cùng cấp trừ 1 (người dùng chọn 2026-11-12: rìu yếu hơn kiếm).
- Giáp 4 món, cấp da, sắt, vàng, kim cương:
  da: mũ 1, áo 3, quần 2, giày 1 (tổng 7), độ bền 80;
  sắt: 2, 6, 5, 2 (tổng 15), độ bền 200;
  vàng: 2, 5, 3, 1 (tổng 11), độ bền 110;
  kim cương: 3, 8, 6, 3 (tổng 20), độ bền 450.
  Giảm sát thương theo công thức có độ cứng giáp (MECHANICS.md 5.4, người dùng
  chọn 2026-11-12):
  giảm = min(20, max(giáp / 5, giáp − 4 × sát_thương / (độ_cứng + 8))) / 25,
  sát thương nhận = sát thương × (1 − giảm). Độ cứng: chỉ giáp kim cương, 2 mỗi
  món. Giáp không giảm sát thương rơi, chết đuối, đói, dung nham (lửa vẫn giảm).
  Mỗi lần giáp giảm được sát thương, mỗi món đang mặc mất 1 độ bền.
- Cung: độ bền 384. Tên xếp chồng 64.
- Xếp chồng: block và nguyên liệu 64, công cụ/vũ khí/giáp/giường/cửa 1.
- Vật phẩm rơi (MECHANICS.md 11): biến mất sau 5 phút; không nhặt được ngay (đồ đào
  ra 0.5 giây, đồ vứt bằng Q 2 giây); hai đống cùng loại cách nhau < 0.5 block thì gộp
  (tối đa 64); hút về người chơi trong 1.5 block; chết thì đồ văng ngẫu nhiên quanh chỗ chết.

### 2.4 Chế tạo

Làm được mọi lúc (trong túi đồ):
- 1 thân gỗ → 4 ván gỗ
- 2 ván gỗ → 4 que
- 4 ván gỗ → 1 bàn chế tạo
- 1 than + 1 que → 4 đuốc

Cần bàn chế tạo (lưới 3x3; X = ván gỗ / đá cuội / thỏi sắt / thỏi vàng / kim cương):
- cuốc, rìu: 3 X + 2 que · xẻng: 1 X + 2 que · kiếm: 2 X + 1 que
- cuốc đất: 2 X + 2 que
- mũ 5 X · áo 8 X · quần 7 X · giày 4 X (da / sắt / vàng / kim cương)
- cung: 3 que + 3 sợi tơ
- 4 mũi tên: 1 que + 1 đá lửa + 1 lông gà
- rương: 8 ván gỗ · lò nung: 8 đá cuội
- 3 thang: 7 que · 3 cửa gỗ: 6 ván gỗ · 3 hàng rào: 4 que + 2 ván gỗ
- 16 đường ray: 6 thỏi sắt + 1 que
- xô: 3 thỏi sắt
- bánh mì: 3 lúa mì
- táo vàng: 1 táo + 8 thỏi vàng
- 4 bát: 3 ván gỗ (hình chữ V) · súp củ cải: 6 củ cải + 1 bát (trả lại bát khi ăn)
- 1 hạt dưa: 1 lát dưa · 4 hạt bí: 1 bí ngô
- giường: 3 len + 3 ván gỗ
- sa thạch: 4 cát

Giao diện chế tạo (người dùng chọn 2026-11-12): lưới kéo thả kèm sổ công thức.
- Túi đồ (phím E) có lưới 2x2; chuột phải vào bàn chế tạo mở màn hình bàn chế tạo có
  lưới 3x3 (giữ Shift + chuột phải thì vẫn đặt block lên bàn). Công thức "làm được
  mọi lúc" làm được ở cả hai lưới; công thức cần bàn chế tạo chỉ làm được ở lưới 3x3.
- Xếp nguyên liệu vào lưới đúng hình thì ô kết quả hiện thành phẩm; bấm ô kết quả để
  lấy (mỗi ô lưới mất 1 nguyên liệu), Shift + bấm thì làm liên tục vào túi đồ. Một số
  công thức không cần hình (thân gỗ → ván, đuốc...). Hình lật ngang cũng được.
- Đóng giao diện thì nguyên liệu còn trong lưới trả về túi (thừa thì vứt ra).
- Sổ công thức: nút sách cạnh lưới chế tạo, bấm để mở/đóng danh sách bên trái giao
  diện; đủ nguyên liệu thì sáng, thiếu thì mờ; bấm một công thức thì nguyên liệu tự xếp
  vào lưới, Shift + bấm xếp nhiều bộ nhất có thể.
- Bố cục (người dùng chọn 2026-11-12, theo ảnh mẫu): túi đồ = cột 4 ô giáp (hình mờ gợi
  ý) + hình nhân vật (quay theo con trỏ) + "Chế tạo" 2x2 → ô kết quả; bàn chế tạo =
  "Chế tạo" 3x3 → ô kết quả; bên dưới 27 ô túi và hàng hotbar tách riêng. Không có ô tay
  trái (chưa có cơ chế cầm tay trái).
- Thao tác chuột như thể loại gốc: kéo chuột trái qua nhiều ô chia đều chồng đang cầm;
  kéo chuột phải đặt 1 cái mỗi ô; bấm đúp gom vật phẩm cùng loại lên con trỏ; trỏ vào ô
  rồi bấm 1–9 đổi chỗ với ô hotbar đó; trỏ vào ô bấm Q vứt 1 (Shift+Q cả chồng); bấm ra
  ngoài khung thì vứt chồng đang cầm (chuột phải: vứt 1).
- Vật phẩm đang cầm hiện ở tay phải (góc nhìn thứ nhất): block là khối nhỏ, vật phẩm
  khác là hình nổi khối từ icon; tay trống thì hiện cánh tay; vung khi đào/đặt/ăn.
- Hình xếp (X = vật liệu, | = que): cuốc XXX / ·|· / ·|·; rìu XX / X| / ·|; xẻng X / | / |;
  kiếm X / X / |; cuốc đất XX / ·| / ·|; mũ XXX / X·X; áo X·X / XXX / XXX; quần XXX / X·X /
  X·X; giày X·X / X·X; que: 2 ván dọc; bàn chế tạo: 2x2 ván; đuốc: than trên que;
  rương / lò nung: vòng 8 ô; thang: |·| / ||| / |·|; cửa: 2x3 ván; hàng rào: ván|ván x2;
  ray: sắt·sắt / sắt|sắt / sắt·sắt; bánh mì: 3 lúa ngang; giường: 3 len trên 3 ván;
  sa thạch: 2x2 cát; táo vàng: 8 thỏi vàng quanh táo; cung, mũi tên theo hình quen thuộc.

### 2.5 Lò nung

- 3 ô: nguyên liệu, nhiên liệu, kết quả. Mỗi món nung mất 10 giây.
- Nhiên liệu: than nung được 8 món; thân gỗ / ván gỗ 1.5 món; que 0.5 món.
- Công thức nung: sắt thô → thỏi sắt; vàng thô → thỏi vàng; cát → kính; đá cuội → đá; khoai tây → khoai nướng;
  thịt bò/lợn/gà sống → chín.
- Lò tiếp tục chạy khi không có người mở (server xử lý).

### 2.6 Người chơi và sinh tồn

- Hộp va chạm AABB rộng 0.6, cao 1.8; mắt ở độ cao 1.62.
- Vật lý bước cố định 60 Hz.
- Đi bộ 4.3 block/giây · chạy nhanh 5.6 · ngồi 1.3 (không rơi khỏi mép).
- Nhảy cao 1.25 block · trọng lực 32 block/giây².
- Bơi: trong nước rơi chậm, giữ Space để nổi lên; dưới nước có thanh dưỡng khí
  10 bong bóng, hết thì mất 2 máu mỗi giây.
- Leo thang: đứng sát thang thì đi lên/xuống, không rơi.
- Tầm với 4.5 block.
- 20 máu, 20 đói. Sát thương rơi: 1 máu cho mỗi block vượt quá 3
  (rơi vào nước thì không).
- Đói theo ba biến (MECHANICS.md 3): đói 0–20 (hiển thị), độ no ẩn (0 tới mức
  đói, lúc mới vào 5), hao sức ẩn 0–4 (đạt 4 thì trừ 4 rồi trừ 1 độ no, hết độ no
  thì trừ 1 đói). Hao sức: chạy nhanh 0.1/block, nhảy 0.05, chạy + nhảy 0.2, bơi
  0.01/block, đào xong 1 block 0.005, đánh trúng 0.1, bị trúng đòn 0.1, hồi 1 máu 6.
  Đói 20 và còn độ no: hồi 1 máu mỗi 0.5 giây; đói ≥ 18: hồi 1 máu mỗi 4 giây; đói 0:
  mất 1 máu mỗi 4 giây, dừng khi còn 1 máu. Đói ≤ 6: không chạy nhanh được.
- Ăn: giữ chuột phải 1.6 giây; không ăn được khi đói 20 (trừ táo vàng). Đói / độ no:
  táo 4 / 2.4, bánh mì 5 / 6, cà rốt 3 / 3.6, khoai tây 1 / 0.6, khoai nướng 5 / 6,
  củ cải đường 1 / 1.2, súp củ cải 6 / 7.2, lát dưa 2 / 1.2,
  táo vàng 4 / 9.6 và hồi 4 máu trong 5 giây; thịt (Giai
  đoạn 7) theo bảng MECHANICS.md 3.
- Dung nham: mất 4 máu mỗi giây và bị cháy thêm 4 giây sau khi ra.
- Chết: rơi toàn bộ đồ tại chỗ (tồn tại 5 phút), hồi sinh ở giường đã ngủ gần
  nhất, nếu không có thì ở điểm hồi sinh của thế giới.

### 2.7 Ngày đêm, sinh vật, giường

- Một ngày 20 phút: ngày 10 phút, đêm 7 phút, bình minh và hoàng hôn mỗi lúc
  1.5 phút. Server giữ đồng hồ, gửi cho client.
- Ánh sáng 16 mức (0–15): ánh sáng trời theo giờ trong ngày + ánh sáng block.
- Quái vật sinh ở chỗ ánh sáng ≤ 7, cách người chơi 24–64 block,
  tối đa 30 quái trong bán kính 64 block quanh mỗi người chơi. Bị gỡ khi
  cách mọi người chơi trên 128 block. (MECHANICS.md mục 8 thay luật sinh này.)

#### Danh sách sinh vật đầy đủ (đối chiếu client.jar bản 26.3, 2026-11-14)

Tên trong ngoặc là đường dẫn skin dưới `assets/minecraft/textures/entity/` của client.jar.
Chỉ số chi tiết (sát thương, kích thước, trọng số sinh, cơ chế riêng): MECHANICS.md mục 8, 15, 16.
Tên hiển thị trong game là tên tiếng Việt ở cột đầu (gom vào file chữ của client).

Quái thù địch — thế giới chính:

| Sinh vật | Máu | Hành vi | Rơi ra | Nơi sinh | GĐ |
|---|---|---|---|---|---|
| Xác sống (zombie/zombie) | 20 | đuổi trong 35 block, đánh 3; cháy dưới nắng; 5% là xác sống con (nhỏ, nhanh) | thịt thối | trên cạn, chỗ tối | 7a |
| Bộ xương (skeleton/skeleton) | 20 | giữ khoảng cách, bắn tên 2–4 mỗi 2 giây; cháy dưới nắng | xương, tên | trên cạn, chỗ tối | 7a |
| Nhện (spider/spider) | 16 | leo tường, đánh 2; ban ngày trung lập | sợi tơ, mắt nhện | trên cạn, chỗ tối | 7a |
| Quái nổ (creeper/creeper) | 20 | tới gần ≤ 3 block thì xì 1.5 giây rồi nổ (sức nổ 3), phá block | thuốc súng | trên cạn, chỗ tối | 7b |
| Kẻ hư không (enderman/enderman) | 40 | trung lập; bị nhìn vào mặt hoặc bị đánh thì tức, dịch chuyển, đánh 7; nhặt block; sợ nước; tên không trúng | ngọc hư không | trên cạn, chỗ tối, hiếm | 7b |
| Mọt hư không (endermite/endermite) | 8 | nhỏ, đánh 2; tự biến mất sau 2 phút | – | 5% khi ném ngọc hư không | 7b |
| Khối nhầy (slime/slime) | 16 / 4 / 1 | nhảy tới, đánh 4 / 2 / 0 theo cỡ; chết thì tách 2–4 con nhỏ hơn | viên nhầy (cỡ nhỏ) | "chunk nhầy" (1/10 số chunk) dưới y = 40, bất kể ánh sáng | 7b |
| Xác khô (zombie/husk) | 20 | như xác sống nhưng không cháy; đánh trúng gây đói | thịt thối | sa mạc (thay 80% xác sống) | 7b |
| Xác đuối (zombie/drowned) | 20 | như xác sống, bơi và đi dưới nước, lên bờ đuổi; cháy dưới nắng | thịt thối | sông, đại dương | 7b |
| Bộ xương băng (skeleton/stray) | 20 | như bộ xương, tên gây chậm 30 giây; cháy dưới nắng | xương, tên | đồng tuyết, núi trên đường tuyết (thay 80% bộ xương) | 7b |
| Nhện hang (spider/cave_spider) | 12 | nhỏ (0.7 × 0.5, lọt khe 1×1), leo tường, đánh 2 + độc 7 giây | sợi tơ, mắt nhện | chỉ từ lồng sinh quái trong hầm mỏ | 7b |
| Bóng ma đêm (phantom/phantom) | 20 | bay vòng trên cao rồi lao xuống cắn 6; cháy dưới nắng | màng bóng ma | trên trời, ban đêm, quanh người chơi ≥ 3 ngày chưa ngủ | 7b |
| Phù thủy (witch/witch) | 26 | giữ khoảng cách, ném bình gây độc / chậm / yếu / 6 sát thương; tự uống bình hồi máu | thuốc súng, mắt nhện, que | trên cạn, chỗ tối, rất hiếm | 7b |
| Mọt đá (silverfish/silverfish) | 8 | nhỏ, đánh 1; bị đánh thì gọi mọt trong đá nhiễm gần đó ra | – | chui ra khi phá đá nhiễm (block mới ở núi) | 7b |
| Dân làng xác sống (zombie_villager/) | 20 | như xác sống; LỰA CHỌN: chữa bằng táo vàng | thịt thối | 5% số xác sống; dân làng bị xác sống giết | 8a |

Động vật và sinh vật trung lập trên cạn:

| Sinh vật | Máu | Hành vi | Rơi ra | Nơi sinh | GĐ |
|---|---|---|---|---|---|
| Lợn (pig/pig_{temperate,cold,warm}) | 10 | lang thang, chạy khi bị đánh | thịt lợn sống 1–3 | đồng cỏ, rừng | 7a |
| Bò (cow/cow_{temperate,cold,warm}) | 10 | như trên; vắt sữa bằng xô | thịt bò sống 1–3, da 0–2 | đồng cỏ, rừng | 7a |
| Cừu (sheep/sheep, sheep_wool) | 8 | ăn cỏ thì lông mọc lại; tỉa bằng kéo; màu len tự nhiên theo bản gốc | len 1 (tỉa 1–3), thịt cừu sống 1–2 | đồng cỏ, rừng, núi | 7a |
| Gà (chicken/chicken_{temperate,cold,warm}) | 4 | rơi chậm; đẻ trứng mỗi 5–10 phút | thịt gà sống 1, lông 0–2 | đồng cỏ, rừng | 7a |
| Thỏ (rabbit/rabbit_*) | 3 | nhảy, chạy khỏi người chơi | thịt thỏ sống 0–1, da thỏ 0–1, chân thỏ 10% | sa mạc, đồng tuyết, rừng, chân núi | 7c |
| Sói (wolf/wolf_*) | 8, thuần rồi 40 | trung lập, đánh 4; thuần bằng xương (1/3 mỗi lần); đi theo / ngồi; đánh thứ chủ đánh; săn cừu, thỏ, cáo, bộ xương | – | rừng, đồng tuyết, chân núi, núi tuyết, đồng cỏ khô có keo (skin theo biome) | 7c |
| Cáo (fox/fox, fox_snow) | 10 | ngủ ban ngày, săn gà / thỏ, ngậm đồ nhặt được, tránh người | món đang ngậm | đồng tuyết (cáo tuyết), chân núi rừng thông | 7c |
| Dê (goat/goat) | 10 | nhảy cao; thỉnh thoảng húc 2 và đẩy mạnh; vắt sữa bằng xô | – | núi trên đường tuyết | 7c |
| Gấu trắng (bear/polarbear) | 30 | trung lập; có gấu con gần thì tấn công; đánh 6 | cá tuyết / cá hồi sống 0–2 | đồng tuyết | 7c |
| Lạc đà không bướu (llama/llama_*) | 15–30 | trung lập, nhổ nước bọt 1; đi thành đoàn; chở rương (cần 7d) | da 0–2 | núi, đồng cỏ khô có keo | 7c |
| Tatu (armadillo/armadillo) | 12 | cuộn tròn khi sợ; tự rụng vảy mỗi 5–10 phút | vảy tatu | đồng cỏ khô có keo | 7c |
| Dơi (bat/bat) | 6 | bay loạn trong hang, không đánh | – | hang tối, dưới y = 63 | 7c |
| Ngựa (horse/horse_* + horse_markings_*) | 15–30 | thuần bằng cưỡi nhiều lần; đặt yên để điều khiển; tốc độ và độ nhảy ngẫu nhiên | da 0–2 | đồng cỏ, đồng cỏ khô (đàn 2–6) | 7d |
| Lừa (horse/donkey) | 15–30 | như ngựa; chở rương 15 ô | da 0–2 | đồng cỏ (đàn 1–3) | 7d |
| La (horse/mule) | 15–30 | như lừa; chỉ có khi ngựa + lừa phối giống | da 0–2 | không sinh tự nhiên | 7d |

Sinh vật dưới nước:

| Sinh vật | Máu | Hành vi | Rơi ra | Nơi sinh | GĐ |
|---|---|---|---|---|---|
| Mực (squid/squid) | 10 | bơi lững lờ, phun mực khi bị đánh | túi mực 1–3 (= thuốc nhuộm đen) | đại dương, sông | 7c |
| Mực phát sáng (squid/glow_squid) | 10 | như mực, tự phát sáng mờ | túi mực sáng 1–3 | nước tối dưới y = 30 (hồ ngầm) | 7c |
| Cá tuyết (fish/cod) | 3 | bơi theo đàn; lên cạn thì ngạt; múc bằng xô nước | cá tuyết sống, xương 5% | đại dương | 7c |
| Cá hồi (fish/salmon) | 3 | như trên | cá hồi sống | sông, đại dương lạnh | 7c |
| Cá nóc (fish/pufferfish) | 3 | phồng lên khi người lại gần, chạm vào gây độc | cá nóc | đại dương ấm | 7c |
| Cá nhiệt đới (fish/tropical_*) | 3 | màu ghép từ 2 dáng × 6 hoa văn × màu | cá nhiệt đới | đại dương ấm | 7c |
| Cá heo (dolphin/dolphin) | 10 | trung lập, đánh 3; bơi cạnh người chơi thì cho bơi nhanh; phải ngoi lên thở | cá tuyết sống 0–1 | đại dương không lạnh | 7c |

Làng (Giai đoạn 8):

| Sinh vật | Máu | Hành vi | Rơi ra | Nơi sinh | GĐ |
|---|---|---|---|---|---|
| Dân làng (villager/) | 20 | theo mục 2.11 | – | làng | 8a |
| Người sắt (iron_golem/iron_golem) | 100 | tuần tra làng, đánh quái thù địch 7–21 và hất lên; trung lập với người chơi trừ khi bị đánh hoặc người đó đánh dân làng | thỏi sắt 3–5, anh túc 0–2 | 1 con mỗi làng (LỰA CHỌN: sinh thêm khi làng đông dân) | 8a |
| Mèo (cat/cat_*) | 10 | mèo hoang trong làng; thuần bằng cá sống; quái nổ và bóng ma đêm tránh mèo | sợi tơ 0–2 | làng | 8a |
| Thương nhân lang thang (wandering_trader/) + 2 lạc đà không bướu (llama, lớp trader) | 20 | thỉnh thoảng xuất hiện gần người chơi, bán đồ hiếm lấy ngọc lục bảo; đi sau 40–60 phút | – | gần người chơi | 8a |
| Lạc đà (camel/camel) | 32 | cưỡi được 2 người, cao (quái thấp không với tới), lướt nhanh | – | làng sa mạc | 8a (cần 7d) |
| Kẻ cướp (illager/pillager) | 24 | bắn nỏ 4; đi tuần theo đội 2–5, đội trưởng đeo cờ | nỏ 8.5%, tên | đội tuần tra, tiền đồn, cướp làng | 8b |
| Đao phủ (illager/vindicator) | 24 | cầm rìu sắt đánh 13 | ngọc lục bảo 0–1, rìu sắt 8.5% | dinh thự rừng | 8c |
| Pháp sư (illager/evoker) | 24 | gọi hàng nanh từ đất (6 mỗi nanh), gọi 3 tiểu quỷ | vật tổ bất tử, ngọc lục bảo 0–1 | dinh thự rừng | 8c |
| Tiểu quỷ (illager/vex) | 14 | bay xuyên block, đánh 9; tự chết sau 30–119 giây | – | do pháp sư gọi | 8c |
| Quái tàn phá (illager/ravager) | 100 | húc 12, phá lá và cây trồng, gầm đẩy lùi | yên ngựa | cướp làng | 8b |
| Tiểu linh (allay/allay) | 20 | đưa một món thì đi nhặt các món giống thế mang về cho người chơi | – | lồng trong tiền đồn kẻ cướp | 8b |

Vực Lửa (Giai đoạn 10, tùy chọn):

| Sinh vật | Máu | Hành vi | Rơi ra |
|---|---|---|---|
| Ma bay (ghast/ghast) | 10 | bay to, bắn cầu lửa nổ (sức nổ 1); đánh bật được cầu lửa | nước mắt ma bay, thuốc súng |
| Quỷ lửa (blaze/blaze) | 20 | bay, bắn loạt 3 cầu lửa (5 mỗi quả), đánh 6; nước làm nó mất máu | que quỷ lửa (pháo đài) |
| Khối nhầy dung nham (slime/magmacube) | 16 / 4 / 1 | như khối nhầy, đánh 6 / 4 / 3, nhảy cao | kem dung nham |
| Người lợn (piglin/piglin) | 16 | trung lập nếu người chơi mặc ít nhất 1 món giáp vàng; đưa thỏi vàng thì đổi lại đồ ngẫu nhiên | nỏ / kiếm vàng |
| Người lợn vệ binh (piglin/piglin_brute) | 50 | luôn thù địch, rìu vàng 13 | rìu vàng |
| Người lợn xác sống (piglin/zombified_piglin) | 20 | trung lập; đánh một con thì cả bầy tức; đánh 8 | thịt thối, cục vàng, thỏi vàng |
| Lợn rừng lửa (hoglin/hoglin) | 40 | thù địch, húc 3–8 và hất lên; sợ nấm cong vênh | thịt lợn sống, da |
| Lợn rừng xác sống (hoglin/zoglin) | 40 | đánh mọi thứ trừ creeper và chính nó | thịt thối |
| Kẻ lội dung nham (strider/strider) | 20 | đi trên dung nham; cưỡi được bằng yên + cần câu nấm | sợi tơ |
| Bộ xương héo (skeleton/wither_skeleton) | 20 | cao 2.4, kiếm đá 8 + héo 10 giây | than, xương, sọ bộ xương héo 2.5% |
| Ma bay hiền (ghast/happy_ghast) | 20 | LỰA CHỌN: nuôi từ khối ma bay khô, đeo dây cương thì chở 4 người bay | – |
| Quỷ héo (wither/wither) | 300 | trùm do người chơi triệu hồi (4 cát linh hồn + 3 sọ bộ xương héo); bắn sọ nổ, phá block | ngôi sao vực lửa |
| Kẻ hư không | 40 | như trên, nhiều ở rừng cong vênh | ngọc hư không |

Cõi Hư Không (Giai đoạn 11, tùy chọn):

| Sinh vật | Máu | Hành vi | Rơi ra |
|---|---|---|---|
| Rồng hư không (enderdragon/dragon) | 200 | trùm; bay vòng, phun lửa, hồi máu nhờ tinh thể trên các cột | – (mở cổng về) |
| Sò hư không (shulker/shulker_*) | 30 | bám block, núp trong vỏ (giáp cao); bắn đạn đuổi theo 4 + bay lên 10 giây | vỏ sò 50% |
| Kẻ hư không, mọt hư không | | như trên | |

Danh sách chờ — có skin trong client.jar nhưng KHÔNG làm cho tới khi có thứ nó cần
(người dùng muốn thì thêm biome / công trình trước, rồi đưa sinh vật vào giai đoạn phù hợp):

| Sinh vật | Cần có trước |
|---|---|
| Bò nấm (cow/mooshroom_*) | biome đảo nấm, block nấm |
| Gấu trúc (panda), Vẹt (parrot), Mèo rừng (cat/ocelot) | biome rừng rậm, tre |
| Ếch, nòng nọc (frog, tadpole) | biome đầm lầy, khối trứng ếch |
| Bộ xương đầm lầy (skeleton/bogged) | biome đầm lầy hoặc phòng thử thách; tên gây độc |
| Ong (bee) | tổ ong, mật ong, sáp ong |
| Rùa (turtle) | cỏ biển, block trứng rùa; vảy rùa → mũ rùa |
| Kỳ giông (axolotl) | hang tươi tốt (rêu, cây đất sét), xô kỳ giông |
| Thú đánh hơi (sniffer) | khảo cổ (cát nghi vấn, chổi), trứng thú đánh hơi |
| Hộ vệ biển, hộ vệ biển già (guardian) | đền dưới biển, hiệu ứng mỏi tay |
| Kẻ canh giữ (warden) | biome tối sâu, block cảm biến âm thanh |
| Mộc quái (creaking) | biome rừng nhợt, tim mộc quái |
| Quái gió (breeze) | phòng thử thách, cầu gió |
| Người tuyết (snow_golem) | bí ngô (bí ngô khắc đặt lên 2 khối tuyết) |
| Người đồng (copper_golem) | đồng, rương đồng |
| Ngựa xương (horse/horse_skeleton) | thời tiết có sét |
| Ngựa xác sống (horse/horse_zombie), Lạc đà khô (camel/camel_husk), Bộ xương khô cằn (skeleton/parched), Ốc anh vũ và ốc anh vũ xác sống (nautilus/) | thêm ở bản 2025–2026; kiểm cơ chế trên minecraft.wiki trước khi đưa vào |
| Khối lưu huỳnh (sulfur_cube/) | bản 26.x, đi cùng các block lưu huỳnh; chưa có tài liệu cơ chế → hỏi người dùng |
| Pháp sư ảo ảnh (illager/illusioner), Người khổng lồ, Thỏ sát thủ (rabbit_caerbannog) | không sinh tự nhiên ngay cả ở bản gốc → bỏ |

Không phải sinh vật (có trong thư mục entity nhưng bỏ qua ở đây): đệm (cushion), ma-nơ-canh, giá treo giáp,
thuyền, xe mỏ, rương, khiên, cờ.

- Động vật sinh trên cỏ khi tạo chunk mới, theo đàn 2–4 con; không sinh lại liên tục. Riêng sinh vật dưới
  nước và dơi sinh lại liên tục theo giới hạn riêng (MECHANICS.md mục 8).
- Giường: ngủ được khi đêm và không có quái trong 8 block. Ngủ thì đặt điểm hồi
  sinh. Khi hơn một nửa số người chơi đang online cùng ngủ thì tua sang sáng.

### 2.8 Chiến đấu

- Cận chiến: tầm 3 block, hồi đòn 0.6 giây; đánh khi chưa hồi xong thì sát
  thương giảm theo tỷ lệ, tối thiểu 20%.
- Chí mạng khi đang rơi xuống: x1.5.
- Knockback: đẩy ngang 0.4 block/tick, hất lên 0.36; đang chạy nhanh thì đẩy
  ngang gấp đôi.
- Miễn sát thương 0.5 giây sau khi trúng đòn.
- Cung: kéo tối đa 1 giây; sát thương 2–9 theo lực kéo; tốc độ đầu tối đa
  60 block/giây; có trọng lực và lực cản.
- Sát thương thực theo công thức giáp ở mục 2.3.
- PvP: cấu hình server `PVP=on|off`, mặc định on.
- Vùng an toàn bán kính 16 block quanh điểm hồi sinh thế giới: không PvP,
  không phá/đặt block (trừ quản trị viên).

### 2.9 Hầm mỏ bỏ hoang

- Khoảng 1 hệ thống mỗi vùng 160x160 block, ở độ sâu y = 20–50.
  Vị trí quyết định bằng seed + tọa độ vùng để sinh được theo từng chunk.
  Nếu tâm rơi vào biển hoặc đất không đủ dày thì thử lại tối đa 4 vị trí khác
  trong vùng rồi mới bỏ. Mục tiêu: ít nhất 3 hầm mỏ trong bán kính 300 block
  quanh điểm xuất phát. Hệ thống của hai vùng kề nhau có thể cắt qua nhau.
- Một phòng trung tâm bằng đất, từ đó tỏa ra hành lang 3x3 thẳng theo trục,
  dài 8–25 block, rẽ nhánh và giao nhau, có đoạn dốc lên xuống giữa các tầng.
  Tối đa khoảng 70 đoạn mỗi hệ thống.
- Cứ 4–5 block một khung chống: hai cột hàng rào gỗ và một xà ván gỗ ngang.
- Đường ray trên sàn, thiếu ngẫu nhiên khoảng 30%.
- Mạng nhện rải rác, dày hơn ở ngã rẽ. Đuốc thỉnh thoảng trên cột.
- Khi hành lang cắt qua hang: bắc sàn ván gỗ qua khoảng trống.
- Rương ở cuối một số nhánh cụt với đồ: bánh mì, than, sắt thô, đường ray,
  hạt giống, vàng thô, thỏi vàng, ngọc lục bảo, thỉnh thoảng kim cương
  (bảng tỉ lệ đặt trong `/shared`).
- Hầm mỏ phải liền mạch khi vắt qua nhiều chunk: lập kế hoạch toàn bộ hệ thống
  theo vùng, rồi mỗi chunk chỉ đặt những block thuộc về nó.

### 2.10 Chất lỏng

- Nước lan ngang tối đa 7 block từ nguồn, chảy xuống không giới hạn; dung nham
  lan 3 block và chậm hơn.
- Nước gặp dung nham: nguồn dung nham thành đá vỏ chai (nếu có texture) hoặc
  đá cuội, dung nham chảy thành đá cuội.
- Chỉ cập nhật chất lỏng ở chunk gần người chơi.
- Khi tải một chunk, quét các ô chất lỏng "hở" (có không khí bên cạnh/bên dưới)
  để đưa vào hàng đợi chảy. Nhờ vậy mạch nước sinh từ trước Giai đoạn 4 tự chảy
  thành dòng mà không cần sinh lại thế giới.

### 2.11 Làng

- Sinh trên đồng cỏ và sa mạc, khoảng 1 làng mỗi vùng 512x512 block.
- 4–10 công trình nối nhau bằng đường sỏi: nhà nhỏ, nhà lớn, ruộng lúa có
  mương nước, giếng, lò rèn có rương đồ.
- Công trình được định nghĩa bằng dữ liệu (mảng block hoặc file JSON) trong
  `/shared/structures`, đặt khớp độ cao mặt đất, san nền bằng đất bên dưới.
- Dân làng: 20 máu, đi lang thang trong làng ban ngày, vào nhà ban đêm.
  Chuột phải để mở giao diện trao đổi: 2–4 giao dịch cố định theo nghề
  (nông dân, thợ rèn, thủ thư), tiền tệ là ngọc lục bảo (đào quặng ngọc lục
  bảo ở núi, tìm trong rương làng và rương hầm mỏ, hoặc bán đồ cho dân làng).

### 2.12 Điều khiển

| Phím | Chức năng |
|---|---|
| W A S D | di chuyển |
| Space | nhảy / bơi lên |
| Nhấn đúp W (giữ W) | chạy nhanh — không dùng Ctrl vì Ctrl+W / Ctrl+D là phím tắt trình duyệt |
| Shift (giữ) | ngồi; Shift + chuột phải: đặt khối lên rương / bàn / lò thay vì mở (như Minecraft — người dùng chọn 2026-11-14, bỏ phím C) |
| Chuột | nhìn (pointer lock) |
| Chuột trái | đào (giữ) / đánh |
| Chuột phải | đặt block / dùng (rương, lò, cửa, giường, dân làng) / ăn / kéo cung |
| 1–9, lăn chuột | chọn ô hotbar |
| E | túi đồ và chế tạo |
| Q | vứt vật phẩm |
| Tab (giữ) | danh sách người chơi |
| T | chat |
| F3 | thông tin debug |
| Esc | menu |

### 2.13 Nội dung mở rộng: loài cây, hoa, đồ xây dựng, màu, đồ sắt (người dùng chọn 2026-11-13)

Làm ở Giai đoạn 4d (thứ làm thay đổi thế giới sinh ra) và 4e (thứ chỉ chế tạo ra), sau khi 5a
test xong và trước 5b. Độ cứng ghi theo "giây, tay không" như mục 2.2 (cách quy đổi theo
MECHANICS.md 4: block cần công cụ = độ cứng gốc × 5, không cần = × 1.5).

Cách lưu: id block vẫn 8 bit (tối đa 256). Sau 4d + 4e dùng khoảng 115 id, còn đủ cho các
giai đoạn sau. Màu (16) lưu trong dữ liệu phụ; mỗi loài cây dùng id riêng (texture, rơi đồ
đơn giản). Khi gần hết id thì nới lên 16 bit kèm bước chuyển đổi dữ liệu đã lưu.

#### Loài cây mới (4d)

| Loài | Nơi mọc | Hình cây |
|---|---|---|
| sồi (đã có) | đồng cỏ, rừng | như hiện tại |
| thông | đồng tuyết, chân núi | thân cao 6–9, tán hình nón nhiều tầng |
| bạch dương | rừng (khoảng 30% số cây), rải rác ở đồng cỏ | thân trắng cao 5–7, tán như sồi |
| keo | phần nóng và khô của đồng cỏ (gần sa mạc), thưa | thân nghiêng 1–2 nhánh, tán phẳng rộng |

- Mỗi loài có: thân gỗ, ván gỗ, lá, cây non (thông số giống bản sồi). Cây non lớn thành đúng loài.
- Lá rơi cây non đúng loài 5%, que 2%; táo chỉ rơi từ lá sồi (5%).
- Công thức chung nhận thân / ván của mọi loài: que, bàn chế tạo, rương, bát, thang, đuốc,
  công cụ gỗ, giường, nút gỗ; nhiên liệu lò như nhau. Thân → 4 ván cùng loài.
- Đồ theo loài (4e): bậc, tấm, hàng rào, cửa. Hàng rào khác loài vẫn nối với nhau.

#### Hoa và xương rồng (4d)

| Block | Độ cứng | Nơi mọc | Rơi ra | Ghi chú |
|---|---|---|---|---|
| bồ công anh | 0 | đồng cỏ, rừng, theo đám | chính nó | → thuốc nhuộm vàng |
| anh túc | 0 | đồng cỏ, rừng, theo đám | chính nó | → thuốc nhuộm đỏ |
| hoa ngô xanh | 0 | đồng cỏ, theo đám | chính nó | → thuốc nhuộm xanh dương |
| linh lan | 0 | rừng, theo đám | chính nó | → thuốc nhuộm trắng |
| xương rồng | 0.6 | sa mạc, cao 1–3 | xương rồng | nung → thuốc nhuộm xanh lá |

- Hoa: không va chạm, chỗ bám như cỏ cao (cỏ / đất / đất cày), bị chất lỏng cuốn trôi, đặt lại được.
- Xương rồng: chỉ đặt trên cát hoặc xương rồng; có block ở 4 ô ngang bên cạnh thì vỡ (rơi ra);
  random tick mọc thêm tới cao 3; chạm vào mất 1 máu (theo luật miễn sát thương 0.5 giây);
  hộp va chạm hẹp hơn 1 block (14/16).

#### Bậc, tấm, tường (4e)

- Vật liệu: đá, đá cuội, đá cuội rêu, sa thạch, đá sâu, gạch đá (mới), ván gỗ 4 loài.
  Tường chỉ cho: đá cuội, đá cuội rêu, sa thạch, đá sâu, gạch đá.
- Gạch đá: 4 đá (2x2) → 4 gạch đá; độ cứng 7.5, cuốc bắt buộc.
- Công thức: 6 vật liệu hình bậc → 4 bậc; 3 vật liệu một hàng ngang → 6 tấm; 6 vật liệu hai hàng → 6 tường.
- Độ cứng, công cụ như vật liệu gốc.
- Bậc: dữ liệu phụ bit 0–1 hướng (phía cao quay về hướng ngược người đặt), bit 2 lật ngược
  (đặt vào nửa trên của mặt bên hoặc mặt dưới block), bit 3–5 dạng góc (thẳng, góc trong
  trái / phải, góc ngoài trái / phải) tự tính khi đặt và khi bậc bên cạnh đổi, như ray. Va
  chạm đúng hình bậc; mỗi nấc cao 0.5 nên đi lên cầu thang không cần nhảy (bước lên tối đa 0.6).
- Tấm: dữ liệu phụ 0 = nửa dưới, 1 = nửa trên, 2 = đôi; đặt tấm vào tấm cùng loại thành tấm đôi
  (rơi ra 2 tấm). Tấm nửa dưới không chặn ánh sáng hoàn toàn.
- Tường: nối với tường, khối đầy, cổng như hàng rào; va chạm cao 1.5; cột giữa cao hơn khi không thẳng.

#### Thuốc nhuộm và 16 màu (4f)

- 16 màu: trắng, cam, đỏ tía, xanh nhạt, vàng, vàng chanh, hồng, xám, xám nhạt, lục lam,
  tím, xanh dương, nâu, xanh lá, đỏ, đen.
- Nguồn màu gốc: trắng (linh lan; GĐ 7 thêm bột xương), đỏ (anh túc, củ cải đường), vàng (bồ
  công anh), xanh dương (hoa ngô xanh), xanh lá (nung xương rồng), đen (than — game tự đặt,
  bản gốc dùng túi mực), nâu (đỏ + xanh lá — game tự đặt). Mỗi hoa / củ cải → 1 thuốc nhuộm.
- Trộn (không cần bàn): cam = đỏ + vàng; tím = đỏ + xanh dương; lục lam = xanh dương + xanh lá;
  xanh nhạt = xanh dương + trắng; vàng chanh = xanh lá + trắng; hồng = đỏ + trắng; xám = đen +
  trắng; xám nhạt = xám + trắng; đỏ tía = tím + hồng. Mỗi lần trộn ra 2.
- Len trước GĐ 7: 4 sợi tơ (2x2) → 1 len trắng. Len là block đặt được (độ cứng 1.2, không cần công cụ).
- Đồ có màu (màu lưu ở dữ liệu phụ 4 bit):
  - len: 1 thuốc nhuộm + 1 len bất kỳ → len màu đó;
  - thảm: 2 len cùng màu → 3 thảm (cao 1/16, cần block bên dưới, độ cứng 0.15);
  - kính màu: 8 kính quanh 1 thuốc nhuộm → 8 kính màu (bán trong suốt, ám màu; độ cứng 0.45, không rơi gì);
  - tấm kính màu: 6 kính màu (2 hàng) → 16; hoặc 8 tấm kính quanh 1 thuốc nhuộm → 8;
  - giường: 3 len cùng màu + 3 ván → giường màu đó; giường + thuốc nhuộm → đổi màu.
    Giường: dữ liệu phụ thêm bit 3–6 = màu (giường đã có hiện là màu đỏ).

#### Đồ sắt và đồ hay dùng (4f)

| Vật phẩm / block | Công thức | Thông số |
|---|---|---|
| kéo | 2 thỏi sắt chéo | độ bền 238. Phá lá nhanh và rơi ra khối lá; mạng nhện nhanh và rơi ra mạng nhện (đặt được); cỏ cao rơi ra cỏ cao (đặt được). Tỉa lông cừu ở GĐ 7 |
| bật lửa | 1 thỏi sắt + 1 đá lửa | độ bền 64. Chuột phải lên mặt trên khối đầy: đặt lửa |
| lửa (block) | – | không va chạm, sáng 15; KHÔNG lan, không đốt block; tự tắt sau 2–6 giây (trên đá sâu / đá nền cũng vậy); nước chảy vào thì tắt; đi vào: mất 1 máu + cháy 8 giây. GĐ 10 dùng để kích hoạt cổng |
| khối than / sắt / vàng / kim cương / ngọc lục bảo / sắt thô / vàng thô | 9 món (3x3) ↔ 1 khối | độ cứng 25 (vàng 15), cần cuốc cùng cấp với quặng; khối than là nhiên liệu 80 món |
| mảnh sắt | 1 thỏi sắt → 9; 9 mảnh → 1 thỏi | nguyên liệu |
| lồng đèn | 8 mảnh sắt quanh 1 đuốc | sáng 15; đặt trên sàn hoặc treo dưới trần (dữ liệu phụ bit 0); độ cứng 17.5, cuốc |
| song sắt | 6 thỏi sắt (2 hàng) → 16 | nối với nhau và với khối đầy như tấm kính; độ cứng 25, cuốc bắt buộc |
| tấm kính | 6 kính (2 hàng) → 16 | nối như song sắt; không rơi gì; độ cứng 0.45 |
| cửa sắt | 6 thỏi sắt (2x3) → 3 | như cửa gỗ nhưng chuột phải KHÔNG mở được; mở khi có nút / cần gạt đang bật ở gần (dưới); độ cứng 25, cuốc bắt buộc |
| nút đá / nút gỗ | 1 đá / 1 ván bất kỳ | gắn sàn, trần hoặc tường; bấm thì bật 1 giây (đá) / 1.5 giây (gỗ) rồi tắt; độ cứng 0.75 |
| cần gạt | 1 que trên 1 đá cuội | gắn sàn, trần hoặc tường; bấm thì bật / tắt; độ cứng 0.75 |

- Cửa sắt mở khi một nút / cần gạt đang bật cách một trong hai nửa cửa tối đa 2 ô (khoảng cách
  cộng các trục), không có dây dẫn. Hết bật thì cửa đóng. Nút / cần gạt không làm gì khác.
- Xô sữa chuyển sang GĐ 7 (cần bò).

#### Thêm ở GĐ 7 (cùng động vật)

- 7a: thịt sống / chín các loại (bảng MECHANICS.md 3), thịt thối, xương → 3 bột xương (thuốc nhuộm
  trắng; bón cho cây trồng / cây non lớn ngay một bậc), lông, da, mắt nhện (ăn được, gây độc), trứng (ném ra:
  1/8 nở gà con), mũi tên làm được trong sinh tồn (công thức đã có ở 2.4, nay có lông gà), xô sữa (vắt bò bằng xô; uống thì hết hiệu ứng
  đang có), cừu có màu len theo bản gốc, kéo tỉa lông cừu.
- 7b: thuốc súng, ngọc hư không (ném để dịch chuyển, mất 5 máu, chồng 16), viên nhầy, màng bóng ma (chưa có công
  dụng), block đá nhiễm (giống đá, sinh ở núi), block lồng sinh quái (trong hầm mỏ, không lấy được).
  LỰA CHỌN: thuốc nổ TNT (5 thuốc súng + 4 cát, châm bằng bật lửa, sức nổ 4, dùng chung hệ thống nổ).
- 7c: thịt thỏ sống / chín, da thỏ (4 → 1 da), chân thỏ, cá tuyết / cá hồi sống / chín, cá nóc, cá nhiệt đới,
  túi mực (= thuốc nhuộm đen), túi mực sáng, vảy tatu, xô cá (múc cá bằng xô nước, đổ ra thì thả cá).
  LỰA CHỌN: giáp sói (6 vảy tatu).
- 7d: yên (3 da + 1 thỏi sắt; thêm vào bảng đồ rương hầm mỏ), dây dắt (4 sợi tơ + 1 viên nhầy → 2).
- 8b: nỏ. 8c: vật tổ bất tử (cầm ở tay trái hoặc tay phải: chết thì sống lại với 1 máu, mất vật tổ).

---

## 3. Tài nguyên hình ảnh

Nguồn duy nhất (người dùng chọn 2026-11-13, bỏ REFI_Textures): texture gốc trong client.jar của
Minecraft, người dùng tự tải vào `/assets-src/minecraft`; `npm run import-textures` nhập theo
`scripts/mc-texture-map.json` vào `client/public_mc` (được commit từ 2026-11-23, repo riêng tư). Thiếu file thì game vẽ tạm.
Các bảng 3.1–3.4 dưới đây là danh sách texture ban đầu; đường dẫn REFI trong đó không còn dùng —
bảng ánh xạ thật là `scripts/mc-texture-map.json`.

Nguyên tắc chung cho script nhập:
- Texture có điểm trong suốt mà dùng cho block đặc (quặng, cỏ mặt bên) thì
  ghép đè lên nền tương ứng.
- Texture cao hơn 16 px (ví dụ nước, dung nham, đuốc động) là dải khung hình
  xếp dọc: lấy khung đầu, hoặc dùng làm hoạt ảnh nếu tiện.
- File nào không tìm thấy thì tìm file gần tên nhất trong thư mục, báo người
  dùng; vẫn không có thì vẽ tạm.

### 3.1 Block đã có từ Giai đoạn 1

| Đích | Nguồn |
|---|---|
| grass_top.png | default_mcl_core/soil/default_grass.png |
| grass_side.png | GHÉP: default_mcl_core/soil/default_grass_side.png đè lên default_dirt.png |
| dirt.png | default_mcl_core/soil/default_dirt.png |
| stone.png | default_mcl_core/stone/default_stone.png |
| cobble.png | default_mcl_core/stone/default_cobble.png |
| bedrock.png | default_mcl_core/stone/mcl_core_bedrock.png |
| sand.png | default_mcl_core/sand/default_sand.png |
| log_side.png / log_top.png | default_mcl_core/trees/default_tree.png / default_tree_top.png |
| leaves.png | default_mcl_core/trees/default_leaves.png |
| planks.png | default_mcl_core/trees/default_wood.png |
| ore_coal / ore_iron / ore_diamond.png | default_mcl_core/minerals_ores/default_mineral_{coal,iron,diamond}.png |
| workbench_{top,side,front}.png | default_mcl_core/crafting_workbench_{top,side,front}.png |
| chest_{top,side,front}.png | default_mcl_core/default_chest_{top,side,front}.png |
| chest_{top,side,front}_big.png | mcl_chests/default_chest_{top,side,front}_big.png (rương đôi) |
| tallgrass.png | default_mcl_core/plants/default_grass_3.png |
| crack_0 … crack_4.png | CẮT: default_mcl_core/gui_hud/crack_anylength.png (16x80) |

### 3.2 Block mới

| Đích | Nguồn |
|---|---|
| gravel.png | default_mcl_core/stone/default_gravel.png |
| water.png | default_mcl_core/default_water.png |
| lava.png | default_mcl_core/default_lava.png |
| mossy_cobble.png | default_mcl_core/stone/default_mossycobble.png |
| sandstone.png | default_mcl_core/sand/default_sandstone.png |
| snow.png / snow_side.png | default_mcl_core/soil/default_snow.png / default_snow_side.png |
| fence.png | default_mcl_core/fences/default_fence_wood.png |
| rail.png, rail_curved.png, rail_t.png, rail_cross.png | carts_mcl_minecarts/default_rail.png, default_rail_curved.png, default_rail_t_junction.png, default_rail_crossing.png |
| cobweb.png | default_mcl_core/mcl_core_web.png |
| torch.png | default_mcl_core/default_torch_on_floor.png |
| furnace_front.png, furnace_front_on.png, furnace_side.png, furnace_top.png | default_mcl_core/default_furnace_front.png, default_furnace_front_active.png, default_furnace_side.png, default_furnace_top.png |
| glass.png | default_mcl_core/glass/default_glass.png |
| ladder.png | default_mcl_core/default_ladder_wood.png |
| door_lower.png / door_upper.png | doors_mcl_doors/mcl_doors_door_wood_lower.png / mcl_doors_door_wood_upper.png |
| farmland.png / farmland_wet.png | farming_mcl_farming/farming_soil.png / farming_soil_wet.png |
| wheat_0 … wheat_7.png | farming_mcl_farming/mcl_farming_wheat_stage_0.png … _7.png |
| deepslate.png / deepslate_top.png | mcl_deepslate/mcl_deepslate.png / mcl_deepslate_top.png |
| ore_gold.png | default_mcl_core/minerals_ores/default_mineral_gold.png (ghép lên đá như các quặng khác) |
| ore_gold_deep.png | mcl_deepslate/mcl_deepslate_gold_ore.png |
| ore_emerald.png | default_mcl_core/minerals_ores/mcl_core_emerald_ore.png |
| obsidian.png | default_mcl_core/stone/default_obsidian.png |
| bed_*.png | beds_mcl_beds/ — chọn bộ màu đỏ (red) cho mặt trên, bên, đầu, chân |
| sapling.png | tìm trong default_mcl_core/trees hoặc plants |

### 3.3 Vật phẩm → `/client/public/icons/`

| Đích | Nguồn |
|---|---|
| {wood,stone,iron,gold,diamond}_{pickaxe,axe,shovel,sword}.png | default_mcl_core/tools/default_tool_{wood,stone,steel,gold,diamond}{pick,axe,shovel,sword}.png |
| {…}_hoe.png | tìm trong farming_mcl_farming (cuốc đất) |
| stick.png | default_mcl_core/default_stick.png |
| coal.png | default_mcl_core/minerals_ores/default_coal_lump.png |
| raw_iron.png | default_mcl_core/minerals_ores/mcl_raw_ores_raw_iron.png |
| iron_ingot.png | default_mcl_core/minerals_ores/default_steel_ingot.png |
| diamond.png | default_mcl_core/minerals_ores/default_diamond.png |
| raw_gold.png / gold_ingot.png | default_mcl_core/minerals_ores/mcl_raw_ores_raw_gold.png / default_gold_ingot.png |
| emerald.png | default_mcl_core/minerals_ores/mcl_core_emerald.png |
| golden_apple.png | default_mcl_core/plants/mcl_core_apple_golden.png |
| apple.png | default_mcl_core/plants/default_apple.png |
| bread.png / seeds.png | farming_mcl_farming/farming_bread.png / mcl_farming_wheat_seeds.png |
| wheat.png | tìm trong farming_mcl_farming |
| {leather,iron,gold,diamond}_{helmet,chestplate,leggings,boots}.png | mcl_armor/mcl_armor_inv_{helmet,chestplate,leggings,boots}_{leather,iron,gold,diamond}.png |
| bow.png, bow_pull_0..2.png | mcl_bows/mcl_bows_bow.png, mcl_bows_bow_0.png, _1, _2 |
| arrow.png | mcl_bows/mcl_bows_arrow_inv.png |
| beef_raw / beef_cooked.png | mcl_mobitems/mcl_mobitems_beef_raw.png / _beef_cooked.png |
| chicken_raw / chicken_cooked.png | mcl_mobitems/mcl_mobitems_chicken_raw.png / _chicken_cooked.png |
| pork_raw / pork_cooked, rotten_flesh, string, feather, mutton… | tìm trong mcl_mobitems |
| bone.png / leather.png | mcl_mobitems/mcl_mobitems_bone.png / mcl_mobitems_leather.png |
| door.png | doors_mcl_doors/doors_door_wood.png |
| flint, shears, wool | tìm trong default_mcl_core, mcl_core, wool_mcl_wool |

Chú ý tên nguồn dùng "steel" cho cấp sắt. Vật phẩm dạng block thì vẽ khối 3D
nhỏ từ texture block.

### 3.4 Giao diện, nhân vật, sinh vật

| Đích | Nguồn |
|---|---|
| /client/public/ui/hotbar.png, hotbar_selected.png | default_mcl_core/gui_hud/gui_hotbar.png, gui_hotbar_selected.png |
| /client/public/entities/player.png | HUD/character.png (64x32) |
| entities/<tên>.png (mọi sinh vật) | client.jar `assets/minecraft/textures/entity/<đường dẫn ghi trong bảng mục 2.7>` |
| icons/effect_<tên>.png (hiệu ứng, từ 7b) | client.jar `assets/minecraft/textures/mob_effect/<tên>.png` |

- Skin sinh vật thêm vào `scripts/mc-texture-map.json` khi làm giai đoạn có sinh vật đó, không thêm trước.
- Nhiều sinh vật có skin con riêng (`*_baby.png`) và lớp phủ (`sheep_wool`, `drowned_outer_layer`,
  `stray_overlay`, `horse_markings_*`, mắt phát sáng `spider_eyes`, `enderman_eyes`, `phantom_eyes`).
- Model sinh vật không có file JSON trong client.jar (nằm trong code Java): tự dựng hộp theo bố cục UV của skin.


---

## 4. Các giai đoạn

### Giai đoạn 0 — Dựng khung (ĐÃ XONG)

Giữ nguyên. Nếu `.gitignore` chưa có `server/data/` thì thêm vào.

### Giai đoạn 1 — Thế giới voxel cơ bản (ĐÃ XONG, bản cố định)

Đã có: chunk, bảng block id 0–15, sinh địa hình bản đồ cố định, texture atlas,
mesh theo chunk, camera bay, nhập texture. Giai đoạn 2a sẽ thay phần bản đồ cố
định.

---

### Giai đoạn 2a — Thế giới vô hạn và biome

Chỉ ở client, chưa có mạng. Thiết kế sao cho Giai đoạn 5 chuyển việc sinh và
lưu chunk lên server dễ dàng. Hang, hầm mỏ, ánh sáng để sang 2b.

THẾ GIỚI VÔ HẠN
- Bỏ giới hạn 256x256. `World` quản lý chunk theo bảng băm tọa độ (cx, cz).
- Chiều cao 128. Chỉnh lại sinh địa hình theo mục 2.1.
- Tải chunk theo bán kính tầm nhìn quanh camera (mặc định 8, chỉnh được),
  ưu tiên chunk gần và chunk trước mặt. Gỡ mesh và dữ liệu chunk ra ngoài
  bán kính + 2.
- Chunk đã bị sửa thì giữ thay đổi trong bộ nhớ khi bị gỡ (Giai đoạn 5 sẽ lưu
  xuống đĩa ở server); quay lại phải còn nguyên.
- Sinh địa hình và dựng mesh trong Web Worker (có thể nhiều worker), không làm
  khựng luồng chính.
- Mọi bước sinh xác định theo seed + tọa độ, sinh được độc lập từng chunk.
- Debug tạm (chỉ để kiểm tra, Giai đoạn 3 thay bằng tương tác thật): với camera
  bay, chuột trái phá block đang nhắm, chuột phải đặt block.

BIOME, ĐỊA HÌNH, QUẶNG
- Biome theo bảng 2.1, chuyển tiếp mượt về độ cao, không có vách dựng đứng
  vô lý ở ranh giới. Mực nước biển 62, đại dương và hồ.
- Cây sinh xuyên ranh giới chunk đúng (cây ở mép chunk không bị cụt lá):
  quyết định vị trí cây theo seed + tọa độ, chunk nào chứa phần lá thì tự
  đặt phần đó.
- Quặng theo cụm (mục 2.1), sỏi, đá sâu dưới y = 8, đá nền y = 0.
- Nước là block tĩnh, vẽ bán trong suốt, mặt nước thấp hơn 1/8 block, không vẽ
  mặt tiếp giáp giữa hai block nước. Mô phỏng chảy làm ở Giai đoạn 4.
- Nước tự nhiên trên mặt đất theo mục 2.1: sông, hồ, mạch nước trên núi
  (mạch nước chỉ là một block nước cho tới Giai đoạn 4).

BLOCK CẦN CHO ĐỊA HÌNH
- Đánh số lại block theo bảng 2.2 (id 0–15 giữ nguyên). Thêm ở giai đoạn này:
  sỏi (16), nước (17), sa thạch (20), tuyết phủ (21), cây non (32, chỉ hình ảnh),
  đá sâu (34). Các block còn lại làm ở 2b.
- Cập nhật `scripts/mc-texture-map.json` cho các block này và chạy lại script nhập.

NGHIỆM THU
- Bay thẳng một hướng 2 phút: địa hình sinh liên tục, không khựng hình rõ rệt,
  bộ nhớ không tăng mãi.
- Bay xa rồi quay lại: block đã sửa vẫn còn.
- Thấy ít nhất 4 biome khác nhau và đại dương; ranh giới biome không có vách vô lý.
- Cây ở mép chunk không bị cụt.
- Đi/bay thấp vài phút trên mặt đất gặp được sông và hồ; có mạch nước trên vách núi.
- Nước sinh sẵn không có ô hở (trừ mạch nước).
- Cùng seed cho ra cùng thế giới.
- FPS 60 với tầm nhìn 8 chunk trên laptop thông thường.

---

### Giai đoạn 2b — Hang động, hầm mỏ, ánh sáng, block mới

Chỉ ở client. Dùng lại thuật toán hang, hầm mỏ, ánh sáng đã làm trên bản đồ
cố định (xem `PROGRESS.md`), chuyển sang sinh theo từng chunk.

HANG ĐỘNG
- Hang "sợi mì" và "phô mai" theo mục 2.1, hồ dung nham dưới y = 12, quặng lộ
  trên vách hang. Không đục đá nền, không đục ngay dưới đáy biển/hồ.
- Cửa hang lộ ra mặt đất: lập kế hoạch theo vùng (seed + tọa độ vùng), mỗi chunk
  chỉ đục phần thuộc về nó.
- Hồ ngầm, mạch nước trong hang, mạch dung nham (dưới y = 30) theo mục 2.1.
  Không đục hang ngay dưới đáy biển, sông, hồ.
- Quặng vàng (cả bản đá sâu) và quặng ngọc lục bảo ở núi theo mục 2.1.

HẦM MỎ BỎ HOANG
- Theo mục 2.9, lập kế hoạch theo vùng, liền mạch qua nhiều chunk. Rương trong
  hầm mỏ tạm thời chỉ cần tồn tại (Giai đoạn 4 mới điền đồ).

ÁNH SÁNG
- Hai kênh 0–15: ánh sáng trời (lan thẳng xuống, giảm 1 mỗi bước ngang) và
  ánh sáng block (đuốc 14, dung nham 15, lò đang cháy 13), lan bằng flood fill.
- Lưu ánh sáng theo chunk, tính trong Web Worker; khi đặt/phá block thì cập
  nhật cục bộ, kể cả xuyên chunk.
- Mesh đọc ánh sáng để tô màu đỉnh, giữ ambient occlusion.
- Ánh sáng trời nhân với hệ số độ sáng ban ngày (cố định 1.0 ở giai đoạn này;
  Giai đoạn 7 mới chạy đồng hồ ngày đêm), đổi bằng uniform trong shader.
- Đặt/phá đuốc bằng công cụ debug của 2a để kiểm tra.
- Ẩn đoạn chunk bị che khuất (hang) để giữ FPS.

BLOCK MỚI CÒN LẠI
- Thêm các block id còn thiếu trong 16–37 (chỉ dữ liệu và hình ảnh; hành vi
  đặc biệt như cửa, giường, lò, cây lớn làm ở Giai đoạn 4 và 7).
- Cập nhật `scripts/mc-texture-map.json` theo mục 3.2 và chạy lại script nhập.
- Hình dạng đặc biệt: hàng rào (cột + thanh nối), đường ray (tấm phẳng sát
  sàn, tự chọn thẳng/cong theo ray bên cạnh), đuốc (que nhỏ), cửa, thang (tấm
  phẳng sát tường), mạng nhện và cây non (chữ X), lúa mì (dạng #), giường
  (cao 9/16).

NGHIỆM THU
- Xuống lòng đất: hang nối nhau, không có hang cụt vuông vức, có hồ dung nham
  ở đáy; hang và hầm mỏ liền mạch qua ranh giới chunk.
- Gặp được hồ ngầm và mạch nước trên vách hang.
- Không có hang nào bị ngập nước kín do thủng đáy biển/sông/hồ.
- Tìm được hầm mỏ có đường ray (có đoạn cong/ngã rẽ), khung gỗ, mạng nhện, rương.
- Trong hang thì tối, đặt đuốc thì sáng vùng xung quanh; phá đuốc thì tối lại,
  kể cả khi đuốc ở sát ranh giới chunk.
- Cùng seed cho ra cùng thế giới.
- FPS không giảm quá 10% so với 2a, tầm nhìn 8 chunk.

---

### Giai đoạn 3 — Người chơi và tương tác block (chỉ client)

Chia hai phần 3a và 3b; người dùng chơi thử sau mỗi phần. Đọc thêm MECHANICS.md
mục 2 (di chuyển), 4 (công thức đào), 5.5 (sát thương rơi, chết đuối, dung nham —
chỉ lưu số).

### Giai đoạn 3a — Dữ liệu phụ, vật lý người chơi, hình dạng block

DỮ LIỆU PHỤ (mục 2.2)
- Mảng dữ liệu phụ trong chunk; hàm đọc/ghi block nhận và trả cả id lẫn dữ liệu
  phụ; gửi kèm sang worker sinh/dựng mesh.
- Sinh thế giới ghi dữ liệu phụ ngay khi sinh: ray hầm mỏ (thẳng/cong/ngã rẽ),
  đuốc trên cột.
- Mesh vẽ theo dữ liệu phụ: đuốc trên tường nghiêng, thang, cửa (hướng, mở),
  ray, giường, lúa theo giai đoạn, mặt trước lò nung/rương theo hướng, lò đang
  cháy phát sáng, mặt nước theo mức.
- Công cụ đặt block debug ghi dữ liệu phụ đúng (theo mặt được bấm, hướng nhìn).

VẬT LÝ
- Theo mục 2.6. Hàm bước vật lý đặt trong `/shared`, thuần túy và xác định,
  để server dùng lại.
- Va chạm AABB từng trục; hộp va chạm theo hình dạng thật (hàng rào nối nhau
  cao 1.5, đất cày, giường, cửa theo hướng và trạng thái mở).
- Tự bước lên bậc thấp; ngồi (Shift) không rơi khỏi mép.
- Bơi trong nước, leo thang, chậm lại trong mạng nhện, dung nham gây sát
  thương (chỉ lưu số máu, chưa hiển thị).
- Chunk chưa tải xong thì giữ người chơi đứng yên, không rơi xuyên đất.

NHẮM VÀ HÌNH ẢNH
- Pointer lock; raycast DDA trúng đúng hình dạng block (đuốc, ray, rào...);
  khung viền quanh block đang nhắm đúng hình dạng.
- Tâm ngắm, camera lắc khi đi, FOV tăng khi chạy nhanh.
- Màn hình ám xanh khi ở dưới nước.
- Phím F bật/tắt chế độ bay để debug.

NGHIỆM THU
- Không xuyên tường, không kẹt góc, không rung khi đứng sát tường.
- Nhảy lên được block cao 1, không lên được block cao 2; không nhảy qua hàng rào.
- Bơi, leo thang, đi qua mạng nhện hoạt động đúng.
- Ray hầm mỏ vẽ đúng thẳng/cong/ngã rẽ; đuốc đặt lên tường thì nghiêng.

### Giai đoạn 3b — Đào, đặt, chỗ bám, cát rơi

TƯƠNG TÁC
- Tầm với 4.5. Giữ chuột trái để đào theo công thức đào (MECHANICS.md mục 4,
  DESIGN.md mục 2.2; tay không), vết nứt 5 mức. Khi đang bay (phím F) thì phá
  tức thì.
- Chuột phải đặt block; không đặt chồng lên người chơi; kiểm tra chỗ bám khi đặt
  (mục 2.2). Đuốc đặt lên tường thì nghiêng.
- Block mất chỗ bám rơi ra (xử lý dây chuyền); cửa/giường phá một nửa thì mất cả
  hai (mục 2.2). Chưa có túi đồ nên ở giai đoạn này block chỉ biến mất; Giai
  đoạn 4 mới tạo vật phẩm rơi thật.
- Block chịu trọng lực (cát, sỏi) rơi xuống khi bên dưới trống.
- Tạm thời: phím 1–9 chọn loại block, số lượng vô hạn.
- Cánh tay vung khi đào/đặt.

NGHIỆM THU
- Đào/đặt ở biên chunk cập nhật đúng cả mesh và ánh sáng.
- Cát rơi xuống khi phá block bên dưới; đuốc bị cát đè thì rơi ra.
- Phá block dưới đuốc/ray/lúa thì chúng rơi theo, kể cả dây chuyền; phá nửa cửa
  thì mất cả cửa.
- Không đặt được đuốc lên lá/kính/không khí, lúa lên block khác đất cày.

---

### Giai đoạn 4 — Vật phẩm, chế tạo, lò nung, sinh tồn, trồng trọt (chỉ client)

Chia ba phần 4a, 4b, 4c; người dùng chơi thử sau mỗi phần. Đọc thêm MECHANICS.md
mục 3 (đói), 4 (công cụ), 9 (random tick), 10 (chất lỏng), 11 (vật phẩm rơi).

### Giai đoạn 4a — Vật phẩm, túi đồ, chế tạo, sinh tồn

VẬT PHẨM VÀ TÚI ĐỒ
- `/shared/items.ts`, `/shared/recipes.ts` theo mục 2.3–2.4; logic túi đồ trong `/shared`.
- 9 ô hotbar + 27 ô túi + 4 ô giáp; phím E mở túi đồ. Bấm trái nhấc/đặt chồng; bấm
  phải nhấc nửa/đặt 1; Shift+bấm chuyển nhanh. Hotbar thay cho chọn block vô hạn;
  đặt block trừ vào túi đồ.
- Icon: vật phẩm dùng icon riêng; block vẽ thành khối 3D nhỏ từ texture block.
- Vật phẩm rơi theo mục 2.3: khối nhỏ xoay, trọng lực, hút về người chơi, gộp chồng,
  biến mất sau 5 phút; phím Q vứt đồ.
- Đào ra vật phẩm theo cột "Rơi ra" mục 2.2 (tỉ lệ), chỉ khi đủ cấp công cụ; block
  mất chỗ bám rơi ra vật phẩm.
- Công cụ: hệ số tốc độ, yêu cầu cấp, độ bền (MECHANICS.md 4), vỡ khi hết.

CHẾ TẠO
- Theo mục 2.4: lưới 2x2 trong túi đồ, chuột phải vào bàn chế tạo mở lưới 3x3, hình
  xếp đúng thì ra thành phẩm; sổ công thức tự xếp nguyên liệu vào lưới; bố cục, thao
  tác chuột (kéo chia đều / kéo đặt 1, bấm đúp, phím số) và vật phẩm trên tay theo mục 2.4.

SINH TỒN
- Thanh máu, đói, dưỡng khí, giáp trên hotbar. Đói ba biến, hồi máu, mất máu vì
  đói (mục 2.6).
- Ăn: giữ chuột phải 1.6 giây (táo, bánh mì, táo vàng).
- Giáp: mặc vào 4 ô giáp, giảm sát thương theo công thức mục 2.3.
- Chết: màn hình chết, đồ văng ra tại chỗ, nút hồi sinh ở điểm hồi sinh thế giới,
  miễn sát thương 3 giây.
- Debug (?debug=1): hàm lấy đồ để thử nhanh.

NGHIỆM THU
- Chặt cây → ván → bàn chế tạo → que → cuốc gỗ → đào đá → đồ đá → đào được sắt thô
  (nung ở 4b); đào quặng bằng công cụ cấp thấp không rơi gì.
- Vật phẩm rơi, hút về người, gộp chồng, vứt bằng Q.
- Không nhân đôi/mất đồ khi thao tác túi đồ.
- Công cụ mất độ bền và vỡ.
- Chạy nhảy làm tụt đói; ăn táo hồi đói; đói cao thì hồi máu; đói 0 mất máu tới 1.
- Chết rồi hồi sinh, đồ nằm tại chỗ chết.

### Giai đoạn 4b — Rương, lò nung, cửa, trồng trọt

BLOCK CÓ CHỨC NĂNG
- `/shared/smelting.ts` theo mục 2.5. Nội dung rương/lò lưu theo chunk (giữ lại khi
  chunk bị gỡ khỏi bộ nhớ).
- Rương: 27 ô, chuột phải mở; rương hầm mỏ có đồ theo bảng trong `/shared`, xác
  định theo seed + vị trí; phá rương thì đồ bên trong rơi ra.
- Rương đôi theo mục 2.2: hai rương đơn cạnh nhau cùng hướng tự ghép, 54 ô, phá một
  nửa thì nửa kia giữ đồ.
- Lò nung: 3 ô, thanh lửa và thanh tiến độ, chạy cả khi đóng; phát sáng khi cháy.
- Cửa: chuột phải mở/đóng cả hai nửa.

RANDOM TICK VÀ TRỒNG TRỌT (MECHANICS.md 1, 9)
- Random tick ở các chunk gần người chơi.
- Cuốc đất biến đất/cỏ thành đất cày. Gieo hạt bằng chuột phải. Lúa lớn theo random
  tick, cần ánh sáng; lúa chín rơi lúa + 1–3 hạt. Đất cày ẩm/khô, nhảy lên có thể hỏng.
- Cây non lớn thành cây (cần ánh sáng, đủ chỗ trống).
- Cây trồng thêm (người dùng chọn 2026-11-12): cà rốt, khoai tây, củ cải đường, dưa hấu,
  bí ngô theo mục 2.2, 2.4–2.6 và DESIGN.md "Random tick và trồng trọt".
- Cỏ lan sang đất, cỏ bị che thành đất; lá xa thân gỗ tự rụng (lá người đặt không rụng).

NGHIỆM THU
- Đào sắt thô → nung thỏi sắt → đồ sắt; lò tiếp tục nung khi đóng giao diện; đặt đuốc
  trong hang.
- Trồng lúa → bánh mì; trồng cà rốt, khoai tây (nung thành khoai nướng), củ cải (súp);
  thân dưa / bí mọc quả ra ô bên cạnh.
- Không nhân đôi/mất đồ khi thao tác rương (cả rương đôi).
- Đặt hai rương cạnh nhau thành rương đôi 54 ô; phá một nửa thì đồ nửa kia còn nguyên.
- Chặt thân cây thì lá rụng dần; cây non lớn thành cây.

### Giai đoạn 4c — Chất lỏng, xô

- Mô phỏng chảy theo mục 2.10 và MECHANICS.md 10, chỉ ở chunk gần người chơi. Mạch
  nước/dung nham đã sinh sẵn tự chảy khi chunk được tải (quét ô chất lỏng hở).
- Mặt nước dốc theo mức; chất lỏng cuốn trôi đuốc, lúa, ray, cỏ cao, cây non (rơi ra
  vật phẩm); vật phẩm trôi theo dòng nước.
- Xô (người dùng chọn làm): múc và đổ nước/dung nham.

NGHIỆM THU
- Nước chảy và dừng đúng, tìm chỗ trũng; nguồn nước vô hạn; nước gặp dung nham tạo đá.
- Mạch nước/dung nham sinh sẵn chảy thành dòng/thác.
- Xô múc và đổ được.

---

### Giai đoạn 4d — Loài cây mới, hoa, xương rồng (làm sau 5a, trước 5b)

Thông số ở mục 2.13. Làm trước 5b vì đổi thế giới sinh ra (sau khi đã lưu thế giới, đổi bộ
sinh sẽ làm lệch chỗ đã xây với địa hình mới).

- Block + vật phẩm: thân gỗ, ván, lá, cây non của thông, bạch dương, keo; 4 loài hoa; xương rồng.
- Sinh thế giới: cây theo biome (bảng mục 2.13), hoa theo đám trên cỏ, xương rồng ở sa mạc;
  xác định theo seed + tọa độ, liền mạch qua chunk; cây non của từng loài lớn đúng loài.
- Công thức chung nhận thân / ván mọi loài (nhóm nguyên liệu trong `/shared/recipes.ts`);
  hoa → thuốc nhuộm, nung xương rồng → thuốc nhuộm xanh lá (thuốc nhuộm là vật phẩm từ 4d,
  đồ có màu ở 4e).
- Xương rồng: chỗ bám, vỡ khi có block cạnh, mọc theo random tick, gây sát thương khi chạm
  (sát thương do server tính từ 5c; tới lúc đó theo cách hiện tại của máu).
- Texture từ client.jar (`npm run import-textures`); thiếu thì vẽ tạm bằng canvas.
- Thêm số phiên bản bộ sinh thế giới (`WORLDGEN_VERSION` trong `/shared`) để 5b ghi vào file lưu.

NGHIỆM THU
- Đồng tuyết có rừng thông, rừng có xen bạch dương, đồng cỏ nóng có keo; cây liền mạch qua
  ranh giới chunk; cùng seed sinh ra giống hệt.
- Hoa mọc theo đám, hái được, đặt lại được, nước cuốn trôi; xương rồng trên sa mạc, chạm vào
  mất máu, đặt cạnh block thì vỡ.
- Chặt thân mọi loài ra ván đúng loài; ván mọi loài làm được que, bàn, rương, công cụ gỗ.
- Trồng cây non mỗi loài lớn thành đúng loài.

### Giai đoạn 4e — Bậc, tấm, tường, gỗ theo loài (làm sau 4d, trước 5b)

Người dùng chọn (2026-11-13): chia phần cũ "4e" làm hai lần chơi thử, 4e và 4f. Thông số ở mục 2.13.
Không đổi thế giới sinh ra.

- Hình dạng block mới: bậc (hướng, lật ngược, góc tự nối), tấm (dưới / trên / đôi), tường (nối
  như hàng rào). Mesh, va chạm, hộp nhắm, ánh sáng, chỗ bám cho từng hình.
- Vật liệu bậc / tấm / tường và gạch đá; hàng rào, cửa theo loài gỗ (thông, bạch dương, keo).
- Server kiểm tra và đồng bộ như mọi block khác (đặt bậc, ghép tấm đôi).

NGHIỆM THU
- Xây nhà bằng bậc / tấm / tường: đi lên cầu thang không cần nhảy, cầu thang tự thành góc, bậc
  lật ngược khi đặt vào nửa trên, hai tấm chồng thành tấm đôi, tường nối nhau.
- Hàng rào, cửa làm từ ván loài nào ra đúng loài đó; hàng rào khác loài nối với nhau.
- Hai người chơi thấy cùng một kết quả.

### Giai đoạn 4f — 16 màu, đồ sắt (làm sau 4e, trước 5b)

Thông số ở mục 2.13. Không đổi thế giới sinh ra.

- Hình dạng block mới: tấm kính và song sắt (nối hai bên), thảm, lồng đèn (sàn / treo), nút,
  cần gạt, lửa. Mesh, va chạm, hộp nhắm, ánh sáng, chỗ bám cho từng hình.
- Thuốc nhuộm trộn màu; len, thảm, kính màu, tấm kính màu, giường 16 màu (màu ở dữ liệu phụ);
  len từ 4 sợi tơ.
- Đồ sắt: kéo, bật lửa + lửa không lan, khối tài nguyên, mảnh sắt, lồng đèn, song sắt, tấm
  kính, cửa sắt mở bằng nút / cần gạt ở gần; tấm áp lực đá / gỗ (người dùng thêm 2026-11-13).
- Server kiểm tra và đồng bộ như mọi block khác (bấm nút, cửa sắt đóng mở, lửa tự tắt chạy
  trong tick server).

NGHIỆM THU
- Đủ 16 màu thuốc nhuộm; nhuộm len, thảm, kính, giường; kính màu nhìn xuyên được và ám màu.
- Kéo lấy lá và mạng nhện; bật lửa đốt lửa, lửa tự tắt, không lan sang nhà gỗ.
- Đặt cửa sắt + nút / cần gạt bên cạnh: bấm thì mở, nút tự đóng sau 1 giây; chuột phải vào
  cửa sắt không mở.
- Khối tài nguyên ↔ 9 món; lồng đèn sáng; song sắt và tấm kính nối nhau.
- Hai người chơi thấy cùng một kết quả (màu, cửa sắt, lửa).

---

### Giai đoạn 5 — Mạng nhiều người và lưu thế giới

Giai đoạn khó nhất. Không thêm tính năng gameplay mới.

Người dùng chọn (2026-11-12): chia 3 phần, người dùng chơi thử sau mỗi phần; bạn bè vào
qua Cloudflare Tunnel (một link công khai, không cần cài gì). Các mục bên dưới gốc của
Giai đoạn 5 được phân vào:

**5a — Server làm chủ thế giới, chơi chung qua link**
- Một cổng (8080): server HTTP phục vụ client đã build + WebSocket `/ws`. `npm run dev`
  vẫn dùng Vite (chuyển tiếp `/ws` sang server). `npm run host` = build rồi chạy server;
  `npm run share` = mở Cloudflare quick tunnel tới cổng đó (người dùng cài `cloudflared`).
- Vào game bằng tên (chưa mật khẩu — 5b). Tên đang online thì từ chối.
- Seed do server cấu hình. Client tự sinh địa hình theo seed (xác định); server gửi danh
  sách block đã sửa của từng chunk (kèm dữ liệu phụ) khi chunk vào tầm nhìn và phát mọi
  thay đổi block. Client không tự quyết nội dung chunk.
- Server mô phỏng các chunk quanh người chơi: random tick, chất lỏng, lò nung, cát rơi,
  vật phẩm rơi (nhặt, gộp, hút, cháy). Ánh sáng tính ở server (chuyển sang /shared).
- Mọi hành động là yêu cầu gửi server (đào, đặt, túi đồ, chế tạo, rương, lò, cửa, ăn,
  trồng trọt, xô); server kiểm tra (tầm với, có đồ, chỗ bám) rồi áp dụng và phát cho người
  ở gần. Client đoán trước đào / đặt để không thấy trễ; server sửa nếu khác. Túi đồ do
  server giữ (dùng chung logic /shared).
- Người chơi khác: model 6 phần + giáp + vật phẩm trên tay + tên trên đầu, nội suy trễ
  100 ms, tay chân đung đưa, đầu quay theo hướng nhìn.
- Tạm thời (đến 5c): di chuyển, máu, đói do client tính và báo lên server; thời gian đào
  chưa kiểm. Chết thì server rải đồ trong túi.
- Bộ đồ thử 64 món: chỉ khi server bật chế độ thử (cấu hình).
- NGHIỆM THU 5a: 2–3 tab và bạn bè qua link thấy nhau đi lại; đào / đặt / rương / lò /
  cửa / nước / cây trồng đồng bộ; nước chảy, cây lớn, lò chạy ở server (một người thoát
  thì người khác vẫn thấy); đồ rơi ai nhặt trước người đó có.

**5b — Lưu thế giới, đăng nhập**: mục SERVER VÀ LƯU TRỮ (lưu xuống /server/data, tự lưu,
ghi an toàn, chỉ giữ chunk gần người chơi) và ĐĂNG NHẬP (mật khẩu scrypt, quản trị viên;
phá tức thì / bay chỉ cho quản trị viên).
Chunk đã sửa lưu nguyên nội dung (không chỉ các ô khác bản sinh gốc) kèm `WORLDGEN_VERSION`, để
sau này đổi bộ sinh thế giới không làm lệch chỗ đã xây (đề xuất 2026-11-13).

**5c — Server tính di chuyển, chống gian lận, mạng trễ**: DI CHUYỂN (dự đoán + hiệu chỉnh,
server chạy vật lý từ input, kiểm thời gian đào), máu / đói tính ở server, gói nhị phân cho
gói thường xuyên, DEBUG (F3 mạng, FAKE_LAG_MS, FAKE_LOSS_PCT) và các mục nghiệm thu còn lại.

SERVER VÀ LƯU TRỮ
- Một thế giới chung, vòng lặp 20 tick/giây.
- Server sinh chunk theo yêu cầu bằng code trong `/shared` (có thể chạy trong
  worker thread). Chỉ giữ trong bộ nhớ các chunk gần người chơi online.
- Lưu xuống `/server/data/<tên thế giới>/`:
  - `world.json`: seed, giờ trong ngày, điểm hồi sinh;
  - chunk đã bị sửa: mỗi vùng 32x32 chunk một file, nén (zlib), chỉ lưu chunk
    khác với bản sinh gốc;
  - chunk lưu cả dữ liệu phụ (mục 2.2) cùng với id block;
  - nội dung rương, lò nung, vật phẩm rơi;
  - người chơi: vị trí, máu, đói, túi đồ, điểm hồi sinh, theo tên đăng nhập.
- Tự lưu mỗi 60 giây và khi tắt server (bắt SIGINT/SIGTERM). Ghi file an toàn
  (ghi file tạm rồi đổi tên) để mất điện không hỏng thế giới.
- Khởi động lại server thì mọi thứ còn nguyên.

ĐĂNG NHẬP
- Màn hình vào game: nhập tên + mật khẩu đơn giản (băm bằng scrypt ở server,
  lưu trong `/server/data`). Lần đầu nhập tên thì tạo tài khoản.
- Một tên chỉ đăng nhập được một nơi cùng lúc.
- Danh sách quản trị viên trong file cấu hình server.

GIAO THỨC
- Mọi gói tin định nghĩa trong `/shared/protocol.ts`, có kiểu.
- Nhị phân cho gói thường xuyên; JSON cho gói hiếm.
- Server gửi chunk cho client theo bán kính tầm nhìn: chỉ gửi danh sách block
  khác bản sinh gốc kèm seed nếu client sinh được, hoặc gửi chunk nén nếu
  nhanh hơn. Client không tự quyết định nội dung chunk.
- Gói chunk và gói thay đổi block luôn kèm dữ liệu phụ của block.

DI CHUYỂN VÀ HÀNH ĐỘNG
- Client dự đoán + server hiệu chỉnh (reconciliation) như thiết kế chuẩn;
  người chơi khác nội suy trễ 100 ms.
- Server chạy cùng hàm vật lý với input nhận được; không tin vị trí client gửi.
- Phá block tức thì (như khi đang bay ở Giai đoạn 3b) chỉ server cho phép với
  quản trị viên; người chơi thường phải đào đủ thời gian.
- Mọi hành động (đào, đặt, túi đồ, chế tạo, lò nung, rương, cửa, ăn, trồng
  trọt) do server kiểm tra rồi phát cho người chơi ở gần.
- Chất lỏng, cây lớn, lúa lớn, lò nung chạy ở server.

NGƯỜI CHƠI KHÁC
- Model khối 6 phần dùng `player.png`, tay chân đung đưa, đầu quay theo hướng
  nhìn, cầm vật phẩm, tên trên đầu.

DEBUG
- F3: ping, gói tin/giây, số lần hiệu chỉnh, số chunk đang giữ.
- Biến môi trường `FAKE_LAG_MS`, `FAKE_LOSS_PCT`.

NGHIỆM THU
- 3 tab thấy nhau di chuyển mượt; đào/đặt/rương/lò nung đồng bộ.
- `FAKE_LAG_MS=150`: điều khiển vẫn mượt, không giật lùi khi đi thường.
- Xây một ngôi nhà, tắt server, bật lại: nhà còn, túi đồ còn, vị trí còn.
- Hai người đi xa nhau 500 block theo hai hướng: cả hai vẫn mượt, bộ nhớ
  server không tăng mãi.
- Sửa client để gian lận (tăng tốc, đào tức thì, tự thêm đồ): server chặn.

---

### Giai đoạn 6 — Chiến đấu PvP và hồi sinh

Chia làm 2 phần (người dùng chọn 2026-11-14): **6a** cận chiến, chat + thông báo chết, PvP on/off, vùng an toàn,
lệnh quản trị, nháy đỏ / rung màn hình; **6b** cung tên, âm thanh, hạt chí mạng. Hồi đòn theo từng vũ khí
(MECHANICS 5.1). Bỏ viền đỏ chỉ hướng bị đánh (người dùng chọn 2026-11-14). `/time` để sang Giai đoạn 7.
Người dùng thêm vào 6a (2026-11-14): khiên + ô tay trái (F đổi tay, nhấn đúp Space bật/tắt bay), quét kiếm,
giáp mòn theo sức mạnh đòn — xem DESIGN.md "Chiến đấu, chat".
6b (người dùng chọn 2026-11-14): không làm âm thanh; mũi tên chỉ lấy bằng `/give` tới Giai đoạn 7 (lông gà).

Mọi tính toán sát thương ở server. Thông số theo mục 2.8.

CẬN CHIẾN
- Thanh hồi đòn dưới tâm ngắm; server kiểm tra tầm (≤ 3.5 có dung sai), hồi
  đòn, tầm nhìn không bị chắn, thời gian miễn sát thương.
- Bù trễ: lưu lịch sử vị trí 1 giây, tua lại tối đa 250 ms.
- Knockback do server áp dụng.

CUNG TÊN
- Kéo/thả, icon đổi theo 3 mức; mũi tên là thực thể server mô phỏng, kiểm tra
  va chạm theo đoạn thẳng giữa hai tick; cắm vào block thì nhặt lại được.

GIÁP, CHẾT, HỒI SINH
- Giáp hiện trên model (tô màu đè lên từng phần cơ thể).
- Chết: rơi toàn bộ đồ, thông báo trong chat, màn hình chết với nút hồi sinh.
- Hồi sinh ở điểm hồi sinh thế giới (Giai đoạn 7 thêm giường).

LUẬT SERVER
- `PVP=on|off`. Vùng an toàn quanh điểm hồi sinh theo mục 2.8.
- Lệnh chat cho quản trị viên: `/tp <tên>`, `/kick <tên>`, `/pvp on|off`,
  `/time set day|night`, `/give <tên> <vật phẩm> <số>`.

PHẢN HỒI
- Nháy đỏ, rung màn hình, viền đỏ chỉ hướng, hoạt ảnh vung vũ khí, âm thanh
  3D (trúng, chí mạng, bắn, tên cắm, chết), hạt chí mạng.

NGHIỆM THU
- Hai tab đánh nhau: máu trừ đúng theo bảng sát thương và giáp.
- `FAKE_LAG_MS=150`: đánh trúng người đang chạy ngang vẫn tính.
- Không đánh xuyên tường, không đánh nhanh hơn hồi đòn.
- Trong vùng an toàn và khi `PVP=off`: không gây sát thương cho nhau.
- Chết rồi hồi sinh: đồ nằm lại chỗ chết, quay lại nhặt được.

---

### Giai đoạn 7 — Ngày đêm, động vật, quái vật, giường

Chia 4 phần (2026-11-14, sau khi bổ sung danh sách sinh vật đầy đủ ở mục 2.7). Mỗi phần là một
giai đoạn riêng: làm xong, người dùng chơi thử, rồi mới sang phần sau.

### Giai đoạn 7a — Ngày đêm, hệ thống thực thể, giường, 7 sinh vật cơ bản

NGÀY ĐÊM
- Đồng hồ server theo mục 2.7, lưu trong `world.json`.
- Màu trời, sương mù, mặt trời/mặt trăng, độ sáng ánh sáng trời đổi theo giờ.
  Đổi độ sáng bằng uniform trong shader, không dựng lại mesh.

HỆ THỐNG THỰC THỂ
- Thực thể chung cho sinh vật: vị trí, vận tốc, máu, hộp va chạm, dùng chung
  vật lý với người chơi. Server mô phỏng, client nội suy.
- Model khối theo từng loại, dùng skin ở mục 3.4, có hoạt ảnh đi. Model gốc nằm trong code Java của
  client.jar (không có file JSON), nên tự dựng các hộp theo bố cục UV của từng skin.
- Thiết kế để thêm loài mới ở 7b–7d chỉ cần: một dòng trong bảng dữ liệu `/shared` (máu, kích thước,
  tốc độ, nơi sinh, rơi ra), một model, một bộ hành vi ghép từ các khối có sẵn (đi lang thang, chạy trốn,
  đuổi đánh, bắn xa, bay, bơi).
- Tìm đường A* trên lưới block (giới hạn số nút mỗi tick để không làm chậm
  server), nhảy lên bậc 1 block, tránh rơi vực và dung nham.

SINH VẬT
- Xác sống (kèm xác sống con), bộ xương, nhện, lợn, bò, cừu, gà theo mục 2.7 và MECHANICS.md mục 8:
  luật sinh, giới hạn số lượng, hành vi, vật phẩm rơi.
- Lợn, bò, gà có 3 biến thể skin theo nhiệt độ biome (MECHANICS.md mục 8).
- Quái cháy dưới nắng (trừ khi đứng trong bóng râm hoặc nước).
- Bộ xương bắn tên dùng chung hệ thống mũi tên của Giai đoạn 6.
- Động vật: chạy khi bị đánh; cầm lúa mì thì chúng đi theo; cừu tỉa lông
  bằng kéo (kéo có từ 4e); gà đẻ trứng.
- LỰA CHỌN (hỏi người dùng đầu 7a): phối giống động vật (MECHANICS.md mục 8). Không phối giống thì động
  vật chỉ có từ lúc tạo chunk, giết hết là hết.
- Thêm theo mục 2.13 "Thêm ở GĐ 7", phần 7a.
- Giáp và kiếm gây sát thương lên sinh vật như lên người chơi.

GIƯỜNG
- Chế tạo, đặt (2 block theo hướng nhìn), ngủ, đặt điểm hồi sinh, tua đêm
  theo mục 2.7. Giường bị phá thì điểm hồi sinh về điểm của thế giới.

ÂM THANH
- Tiếng từng loại sinh vật khi đứng yên, khi bị đánh, khi chết.

NGHIỆM THU
- Ở ngoài trời một đêm: quái sinh ra quanh mình, sáng ra quái cháy.
- Đặt đuốc kín quanh nhà: quái không sinh trong nhà.
- Quái đuổi theo được qua địa hình gồ ghề, không đi xuyên tường, không kẹt mãi.
- Giết bò ra da và thịt; nung thịt chín ăn được.
- Ngủ giường: hồi sinh đúng chỗ giường; hai người cùng ngủ thì tua sáng.
- 4 người chơi online, mỗi tick server vẫn dưới 20 ms.

### Giai đoạn 7b — Quái thêm, hiệu ứng trạng thái, vụ nổ

- Quái theo mục 2.7 cột GĐ = 7b: quái nổ, kẻ hư không (+ ngọc hư không, mọt hư không), khối nhầy, xác khô,
  xác đuối, bộ xương băng, nhện hang, bóng ma đêm, phù thủy, mọt đá. Chỉ số và cơ chế: MECHANICS.md mục 8.
- Trọng số chọn loài khi sinh quái, đổi theo biome (MECHANICS.md mục 8).
- Hiệu ứng trạng thái (MECHANICS.md mục 15): độc, chậm, yếu, đói (đã có), buồn nôn. Biểu tượng hiệu ứng và
  thời gian còn lại trên HUD (icon `textures/mob_effect/` trong client.jar). Uống sữa thì hết.
- Vụ nổ (MECHANICS.md mục 16): phá block, sát thương theo khoảng cách, đẩy văng. Cấu hình server
  `MOB_GRIEFING=on|off` (mặc định on). Vùng an toàn không bị phá block.
- Sinh thế giới thêm (theo seed + tọa độ, liền mạch qua chunk): đá nhiễm ở núi; lồng sinh quái nhện hang
  trong hầm mỏ. Chunk đã lưu từ trước không có — chỉ chunk mới tạo mới có.
- Thêm theo mục 2.13 "Thêm ở GĐ 7", phần 7b.

NGHIỆM THU
- Quái nổ áp sát thì nổ: phá block (khoảng 1/3 số block rơi ra), sát thương giảm theo khoảng cách, giáp
  giảm được; trong vùng an toàn và khi `MOB_GRIEFING=off` thì không phá block.
- Nhìn vào mặt kẻ hư không thì nó tức và dịch chuyển tới; bắn tên không trúng nó; đứng dưới nước nó không đánh được.
- Tìm được chunk nhầy dưới y = 40; đánh khối nhầy to thì tách thành nhỏ.
- Sa mạc ban đêm gặp xác khô, đồng tuyết gặp bộ xương băng, sông gặp xác đuối.
- Hầm mỏ có lồng nhện hang; thắp đuốc quanh lồng thì ngừng sinh; bị cắn thì trúng độc, uống sữa thì hết.
- 3 ngày không ngủ thì bóng ma đêm xuất hiện; ngủ một đêm thì hết.
- Đào trúng đá nhiễm ở núi thì ra mọt đá.
- 4 người chơi online, mỗi tick server vẫn dưới 20 ms.

### Giai đoạn 7c — Động vật thêm, sinh vật dưới nước, dơi

- Sinh vật theo mục 2.7 cột GĐ = 7c: thỏ, sói, cáo, dê, gấu trắng, lạc đà không bướu, tatu, dơi, mực, mực
  phát sáng, cá tuyết, cá hồi, cá nóc, cá nhiệt đới, cá heo. Biến thể skin theo biome (MECHANICS.md mục 8).
- Sói thuần: đi theo chủ, chuột phải để ngồi / đứng, dịch chuyển về cạnh chủ khi bị bỏ xa > 12 block, đánh
  thứ chủ đánh hoặc thứ đánh chủ; lưu chủ theo tài khoản (5b).
- Bơi cho thực thể: cá và mực chỉ ở trong nước (lên cạn thì ngạt); cá heo phải ngoi lên thở.
- Sinh vật dưới nước và dơi sinh lại liên tục theo giới hạn riêng (MECHANICS.md mục 8).
- Thêm theo mục 2.13 "Thêm ở GĐ 7", phần 7c.

NGHIỆM THU
- Thuần sói bằng xương; sói đi theo, ngồi khi bấm, đánh quái mình đánh; thoát game vào lại vẫn là sói của mình.
- Mỗi biome có đúng động vật và đúng biến thể (cáo tuyết và thỏ trắng ở đồng tuyết, thỏ vàng ở sa mạc,
  lợn / bò / gà lạnh và ấm, sói theo biome).
- Biển có cá, mực, cá heo; múc cá bằng xô rồi thả ra được; nung cá ăn được.
- Dê húc người văng khỏi mép vách; đánh gấu con thì gấu mẹ tấn công.
- Dơi bay trong hang; 4 người chơi online, mỗi tick server vẫn dưới 20 ms.

### Giai đoạn 7d — Cưỡi thú

- Ngựa (7 màu × 5 kiểu vết), lừa, la theo mục 2.7. Thuần bằng cách cưỡi nhiều lần (bị hất xuống
  vài lần), cho ăn lúa mì / táo / táo vàng thì hồi máu và dễ thuần hơn. Đặt yên mới điều khiển được.
- Hệ thống cưỡi dùng chung: server mô phỏng thú cưỡi theo phím của người cưỡi, dùng chung đường di chuyển
  và chống gian lận của 5c; người khác thấy mượt. Nhảy giữ phím để tích lực. Xuống bằng phím ngồi (Shift).
- Lừa và la chở rương 15 ô (đặt rương lên lừa); mở bằng túi đồ khi đang cưỡi.
- Dây dắt: dắt động vật, buộc vào hàng rào; đi quá 10 block thì đứt.
- La chỉ có nếu đã chọn có phối giống ở 7a; không thì bỏ la.
- Thêm theo mục 2.13 "Thêm ở GĐ 7", phần 7d.

NGHIỆM THU
- Thuần một con ngựa, đặt yên, cưỡi chạy và nhảy qua rào.
- Người khác thấy người cưỡi ngựa đi mượt, không giật; xuống ngựa đúng chỗ.
- Lừa chở rương, mở được túi đồ của lừa; đồ trong đó vẫn còn sau khi server khởi động lại.
- Dắt động vật bằng dây, buộc vào hàng rào.

---

### Giai đoạn 7e — Công cụ nhập mẫu công trình, công trình trên mặt đất (người dùng chọn 2026-11-14)

> GHI CHÚ 2026-11-15 (người dùng chọn khi làm 7e): kim tự tháp sa mạc, lều tuyết, trại bỏ hoang — cả thế giới mỗi loại chỉ 1–2
> cái (gần gốc); cổng đổ nát giữ mật độ Minecraft. Lều tuyết chỉ ở đồng bằng tuyết (thêm: phần lạnh nhất biome tuyết không cây).
> Công trình mọc ra cả ở vùng đã đi qua nhưng chưa sửa. Chi tiết: DESIGN.md mục "Công trình".

Thứ tự công trình theo danh sách Structures của Minecraft wiki: làm trước những gì đã đủ block / biome / quái; công trình cần
hệ thống mới để sau (7f, 8, 8c–8h, 10, 11). Hầm mỏ, nhà phù thủy, hầm quái đã có.

- Công cụ đọc file mẫu `.nbt` trong client.jar (`data/minecraft/structure/...`; gzip + NBT, đọc bằng zlib có sẵn của Node, không
  thêm thư viện), đổi tên block Minecraft sang block của game theo một bảng (block chưa có: thay bằng block gần giống, ghi danh
  sách các block bị thay). Dữ liệu mẫu sinh ra nằm cùng texture trong `client/public_mc` (được commit từ 2026-11-23). Dùng lại cho 7f, làng (8a), tiền đồn (8b).
- Đặt công trình xác định theo seed + tọa độ vùng, sinh độc lập từng chunk mà vẫn liền qua ranh giới chunk (như nhà phù thủy).
- Lều tuyết (đồng tuyết): thêm khối tuyết, băng nếu chưa có; tầng hầm (dân làng xác sống, thầy tu) để tới 8a.
- Cổng đổ nát (mọi biome, có cả dưới đất / dưới nước): đá vỏ chai (thiếu: đá vỏ chai khóc, đá lửa, đá magma → thay tạm), rương
  vàng; chưa kích hoạt được tới khi có Giai đoạn 10.
- Kim tự tháp sa mạc: thêm đá cát khắc / cắt, đất nung màu nếu cần; bẫy tấm áp lực đá → nổ TNT bên dưới; 4 rương. Cát khả nghi
  (khảo cổ) để tới giai đoạn khảo cổ.
- Trại bỏ hoang: chỉ dùng mẫu của các biome game có; đọc kỹ mẫu trong jar trước khi làm (bản mới, chưa rõ chi tiết).
- Bảng đồ trong rương từng công trình (theo kiểu LootTable đã có).

NGHIỆM THU
- Tìm được lều tuyết, cổng đổ nát, kim tự tháp sa mạc, trại bỏ hoang; công trình vắt qua ranh giới chunk vẫn liền.
- Dẫm tấm áp lực trong kim tự tháp thì TNT nổ; mở các rương có đồ đúng bảng.
- Thế giới đã khám phá không bị đổi (chỉ chunk mới có công trình) — LỰA CHỌN hỏi người dùng nếu cần đổi WORLDGEN_VERSION.

### Giai đoạn 7f — Công trình dưới nước

> GHI CHÚ 2026-11-15 (người dùng chọn): bỏ kho báu chôn và bản đồ kho báu; tàu đắm, tàn tích đại dương mỗi loại 1–2 cái cả thế giới.

- Tàu đắm (đại dương, bãi biển): nhiều mẫu gỗ, rương đồ tiếp tế / "bản đồ" / kho báu.
- Tàn tích đại dương lạnh / ấm: gạch đá, đá cát; xác đuối canh; rương. Sỏi / cát khả nghi để tới giai đoạn khảo cổ.

NGHIỆM THU
- Lặn biển tìm được tàu đắm và tàn tích đại dương; mở được rương; tàn tích lớn có xác đuối canh.

---

### Giai đoạn 8 — Làng và dân làng

Chia 2 phần (2026-11-14).

### Giai đoạn 8a — Làng, dân làng và sinh vật trong làng

- Theo mục 2.11. Công trình định nghĩa bằng dữ liệu trong `/shared/structures`;
  viết thêm công cụ nhỏ để lưu một vùng block trong game thành file công trình
  (lệnh quản trị viên `/structure save <tên> x1 y1 z1 x2 y2 z2`), giúp người
  dùng tự thiết kế nhà.
- Làng vắt qua nhiều chunk phải liền mạch (lập kế hoạch theo vùng như hầm mỏ).
- Dân làng: thực thể dùng chung hệ thống Giai đoạn 7; giao diện trao đổi;
  vật phẩm ngọc lục bảo.
- Sinh vật theo mục 2.7 cột GĐ = 8a: người sắt, mèo, dân làng xác sống, thương nhân lang thang (kèm 2 lạc đà
  không bướu), lạc đà ở làng sa mạc.
- LỰA CHỌN (hỏi người dùng đầu 8a): giữ đơn giản — quái không tấn công dân làng, dân làng xác sống chỉ sinh
  tự nhiên — hay theo bản gốc: xác sống đuổi đánh dân làng, dân làng bị giết thì 50% thành dân làng xác sống.

NGHIỆM THU
- Đi khám phá tìm được làng trong vòng vài phút bay.
- Nhà đặt khớp mặt đất, không lơ lửng, không bị chôn.
- Đổi đồ với dân làng hoạt động, đồng bộ giữa nhiều người.
- Tự lưu một ngôi nhà mình xây thành công trình, xuất hiện trong làng mới sinh.
- Người sắt đánh quái tới gần làng; đánh dân làng thì người sắt đánh mình.
- Mèo hoang trong làng thuần được bằng cá; quái nổ tránh xa mèo.

### Giai đoạn 8b — Kẻ cướp và cuộc cướp làng

> CHUYỂN HƯỚNG (người dùng chọn 2026-11-15): bỏ điềm xấu và cuộc cướp làng. 8b chỉ còn kẻ cướp (nỏ), tiền đồn kẻ cướp (có lồng
> nhốt tiểu linh / allay) và đội tuần tra 2–5 tên (đội trưởng đeo cờ) như Minecraft; NGHIỆM THU phần cướp làng bỏ. Đao phủ, pháp
> sư, tiểu quỷ, vật tổ bất tử chuyển sang 8c (dinh thự rừng). Sau 8b làm luôn 8c: thêm biome rừng sồi tối (bộ gỗ sồi tối), dinh
> thự dựng theo thuật toán lưới phòng của Minecraft từ 73 mẫu trong client.jar, cả thế giới 1–2 cái gần gốc.

- Tiền đồn kẻ cướp: công trình theo vùng (đồng cỏ, sa mạc, núi), có lồng nhốt tiểu linh.
- Đội tuần tra 2–5 kẻ cướp, đội trưởng đeo cờ; hạ đội trưởng thì bị hiệu ứng "điềm xấu" (icon `bad_omen`).
- Đang có điềm xấu mà vào làng thì cuộc cướp làng bắt đầu: nhiều đợt kẻ cướp, đao phủ, phù thủy, quái tàn phá,
  pháp sư (đợt sau mạnh hơn); thanh tiến độ trên màn hình; dân làng trốn vào nhà. Hết đợt cuối thì thắng.
- Sinh vật theo mục 2.7 cột GĐ = 8b; vật phẩm theo mục 2.13 "Thêm ở GĐ 7", phần 8b.

NGHIỆM THU
- Tìm được tiền đồn; phá lồng thì tiểu linh nhặt đồ mang về cho mình.
- Hạ đội trưởng tuần tra rồi vào làng thì cướp làng bắt đầu; đủ đợt, thắng hoặc thua đều kết thúc gọn.
- Vật tổ bất tử cứu mình khỏi chết đúng một lần.

---

### Giai đoạn 8b2 — Kinh nghiệm, sách, bàn phù phép (người dùng yêu cầu 2026-11-15, làm trước 8c)

- Kinh nghiệm (MECHANICS.md mục 12): quả cầu XP rơi khi giết quái / động vật, đào quặng (than, kim cương, ngọc lục bảo, lưu ly...),
  nung đồ, phối giống, đổi đồ với dân làng; thanh cấp trên HUD. Người dùng chọn: chết KHÔNG mất XP.
- Mía (người dùng chọn: như Minecraft): mọc tự nhiên cạnh nước trên cát / đất / cỏ, cao 1–4, trồng được, tự mọc cao thêm.
  Mía → giấy (3 → 3), sách (3 giấy + 1 da), giá sách (6 ván + 3 sách; phá ra 3 sách).
- Quặng lưu ly + viên lưu ly + khối lưu ly.
- Bàn phù phép (1 sách + 2 kim cương + 4 hắc diện thạch): 3 lựa chọn theo cấp, tốn 1–3 lưu ly + 1–3 cấp; giá sách quanh bàn (tối đa
  15, cách 1 ô) nâng mức tới 30. Phù phép cho đồ đang có (vũ khí, công cụ, giáp, cung, nỏ, sách); bỏ phù phép của chỉ câu / đinh ba.
  Hiệu ứng thật cho từng loại; ánh tím trên đồ đã phù phép.

NGHIỆM THU
- Giết quái / đào quặng có XP, lên cấp; chết vẫn giữ XP.
- Tìm mía cạnh nước, làm sách, giá sách; bàn phù phép có giá sách quanh thì mức cao hơn.
- Phù phép kiếm / cuốc / giáp / cung, thấy ánh tím, hiệu ứng có thật (sắc bén đánh đau hơn, hiệu suất đào nhanh hơn...).

### Giai đoạn 8b3 — Đe, sách phù phép, đá mài (người dùng yêu cầu 2026-11-15)

- Sách phù phép (từ bàn phù phép, trong rương công trình, thủ thư làng bán); đe: gộp sách vào đồ, gộp hai đồ, sửa, đổi tên, tốn
  cấp; đá mài: gỡ phù phép, trả lại một ít XP, gộp sửa hai đồ cùng loại.

NGHIỆM THU
- Gộp sách phù phép vào đồ bằng đe; sửa đồ; đá mài gỡ phù phép; thủ thư bán sách phù phép.

### Giai đoạn 8c–8h — (Tùy chọn) Công trình lớn

Chỉ làm khi người dùng yêu cầu; mỗi mục là một giai đoạn riêng, theo thứ tự (người dùng chọn 2026-11-14):

1. 8c — Dinh thự rừng: biome rừng sồi tối, đao phủ / pháp sư / vex (dùng lại kẻ cướp 8b), linh hồn hỗ trợ (allay).
   Người dùng yêu cầu làm (2026-11-15), ngay sau 8b rút gọn; 1–2 dinh thự cả thế giới; vật tổ bất tử ở đây (pháp sư rơi).
2. 8d — Đền rừng rậm: biome rừng rậm (tre, vẹt, mèo rừng, gấu trúc nếu người dùng muốn), máy bắn, dây bẫy, đá đỏ cơ bản.
3. 8e — Đền đại dương: vệ binh, vệ binh già (mỏi tay), lăng trụ biển, đèn biển, bọt biển.
4. 8f — Khảo cổ + tàn tích đường mòn: cọ, cát / sỏi khả nghi (bổ sung vào kim tự tháp sa mạc, tàn tích đại dương), mảnh gốm.
5. 8g — Phòng thử thách: gió, bộ xương đầm lầy, lồng thử thách, két, khối đồng, chùy.
6. 8h — Thành phố cổ: biome vực sâu tối, khối sculk, Warden. Kế hoạch chi tiết (2026-11-26, chia 8h1–8h4): xem mục
   "Giai đoạn 8h" ngay dưới NGHIỆM THU 8c.

NGHIỆM THU 8c (thêm 2026-11-15 khi làm 8c)
- Tìm được rừng sồi tối (tán sồi tối thân 2 × 2); chặt được gỗ sồi tối, làm ván / bậc / tấm / hàng rào / cửa; trồng 4 cây non sồi tối xếp
  2 × 2 thì lớn thành cây.
- Tìm được dinh thự rừng (cả thế giới 1–2 cái, gần gốc nhất có thể): 2–3 tầng, hành lang, nhiều phòng, mái; vắt qua chunk vẫn liền,
  không lơ lửng (móng đá cuội); rương có đồ.
- Trong dinh thự có đao phủ (rìu, đánh đau), pháp sư (gọi tiểu quỷ, tung nanh từ đất), tiểu linh trong phòng giam; tiểu quỷ bay xuyên
  tường và tự chết sau một lúc.
- Giết pháp sư được vật tổ bất tử; cầm vật tổ (tay nào cũng được) thì chết một lần được cứu, vật tổ mất.

### Giai đoạn 8h — (Tùy chọn) Vùng Tối Sâu, khối sculk, Kẻ Canh Giữ, Thành phố cổ

> Người dùng yêu cầu lên kế hoạch 2026-11-26. Nguồn: wiki Deep_Dark, Ancient_City, Warden, Sculk_Sensor / Sculk_Shrieker /
> Sculk_Catalyst + client.jar (structure_set `ancient_cities`, structure `ancient_city`, template_pool `ancient_city/*`, 67 mẫu .nbt
> `structure/ancient_city/**`, texture sculk / nến / đèn linh hồn / đá sâu gia cố, `entity/warden/*.png`, `mob_effect/darkness.png`,
> `item/echo_shard.png`, `item/recovery_compass_00..31.png`). Chia 4 giai đoạn, mỗi lần chỉ làm một, theo thứ tự 8h1 → 8h2 → 8h3 → 8h4.
> Chỉ làm khi người dùng bảo. LỰA CHỌN đã chốt 2026-11-26 (bên dưới); số liệu chốt chép sang DESIGN.md mục 8h khi làm 8h1.

**Quy đổi độ cao.** Thế giới game y 0–127, Minecraft dưới đất y −64..0. Dùng `y_game = y_MC + 64` cho phần này: đá nền 0 = −64; sàn
thành phố cổ −51 → **13**; điểm ghép đầu (start_height −27) → **37**; Vùng Tối Sâu nằm khoảng y 1..48. Mặt núi ≥ 85 nên phía trên
vẫn còn ≥ 30 block đá. Mọi con số đặt trong `shared/src/deepDarkConstants.ts`.

**Game chưa có — thay / bỏ:**
- Dây đỏ, piston (tầng hầm dưới cổng giữa thành phố dùng cửa piston + cảm biến + mạch T flip-flop): thay piston bằng đá sâu lát, bỏ dây
  đỏ — người chơi đào vào tầng hầm như thường làm trong Minecraft.
- Thạch anh tím (cảm biến hiệu chỉnh, mảnh thạch anh trong rương): bỏ. Đĩa nhạc 13 / cat / otherside, mảnh đĩa, máy hát (game không âm
  thanh): bỏ. Khuôn trang trí giáp Ward / Silence: bỏ (như 11d). Quả mọng phát sáng, lọ kinh nghiệm, súp lạ, thẻ tên: chưa có → bỏ khỏi
  bảng rương. Nến: bỏ hẳn (LỰA CHỌN 3).
- Âm thanh Minecraft KHÔNG nằm trong client.jar (tải riêng), game cũng không có âm thanh → mọi tín hiệu "nghe" đổi thành hình: hạt
  rung động bay từ nguồn tới cảm biến / Kẻ Canh Giữ, vòng hạt khi sculk gào, chữ phụ đề trên HUD, tim Kẻ Canh Giữ phát sáng đập theo cơn giận.

LỰA CHỌN — ĐÃ CHỐT (người dùng chọn 2026-11-26):
1. Độ cao: giữ thế giới 0–127, quy đổi `y_game = y_MC + 64` như trên (không mở rộng xuống y âm).
2. Mật độ thành phố cổ: thưa như Minecraft — lưới random_spread 24 chunk, cách ≥ 8 chunk, salt 20083232; ô lưới nào có tâm không nằm
   trong Vùng Tối Sâu thì không có thành phố (nên chỉ có dưới núi, nhiều ô trống). Tìm bằng `/locate ancient_city`.
3. Nến: bỏ hẳn. Nến trong mẫu công trình thay bằng đuốc linh hồn (đứng trên sàn / bậc / tấm); dòng nến trong bảng rương bỏ.
4. Táo vàng phù phép: thay bằng táo vàng thường (đã có trong game), giữ trọng số 1, số lượng 1–2.
5. Cảm biến sculk: không cấp năng lượng cho gì (game không có dây đỏ); chỉ gọi sculk gào + hiện hạt / tua sáng.
6. Vùng đã khám phá: SINH LẠI — thế giới đang chơi cũng có Vùng Tối Sâu và thành phố cổ, kể cả chunk đã sửa / đã lưu. Cách làm ở mục
   "Chuyển thế giới cũ" dưới đây (chỉ đụng phần dưới đất trong Vùng Tối Sâu / hộp thành phố). Người dùng chọn thêm 2026-11-26: KHÔNG cần
   sao lưu, chỉ cần giữ đồ người chơi đang sở hữu.

**Chuyển thế giới cũ (LỰA CHỌN 6, dùng ở 8h1 và lại ở 8h4).** Hiện nay khi tăng `WORLDGEN_VERSION`, `serverWorld.loadSaved` giữ NGUYÊN nội
dung chunk đã lưu (mọi ô khác bộ sinh mới thành "ô đã sửa") → chunk cũ sẽ không có Vùng Tối Sâu. Chunk chưa từng sửa thì không lưu, nên
tự sinh theo bộ mới. Phải thêm một bước chuyển riêng cho chunk đã lưu (`server/src/regenDeepDark.ts`):
- Không sao lưu (người dùng chọn 2026-11-26). Chuyển tại chỗ, chỉ một lần, ghi log số chunk đã chuyển. Áp cho cả bản web (`server/data`)
  và bản app (`%APPDATA%/Voxel Survival`). Không đổi định dạng file lưu (chỉ đổi nội dung chunk + số phiên bản).
- "Vùng sinh lại" = ô có y ≤ 56 mà `deepDarkAt` đúng (8h1) hoặc nằm trong hộp mảnh thành phố cổ + 2 block (8h4). Ngoài vùng sinh lại: giữ
  nguyên như cũ (mặt đất, nhà, hang thường không đổi). Trong vùng sinh lại: lấy HẾT theo bộ sinh mới — khối người chơi đặt / đường hầm
  tự đào trong vùng đó cũng bị thay (không cần giữ công trình, người dùng chọn).
- Đồ người chơi đang sở hữu giữ nguyên 100%: túi đồ, giáp, tay trái, XP, rương ender (lưu theo người chơi, không nằm trong chunk nên
  không bị đụng). Đồ trong khối chứa nằm trong vùng sinh lại (rương, rương đôi, thùng, lò, giá ủ, hộp sò...) mà có đồ bên trong: GIỮ khối đó
  tại chỗ cùng đồ (đè lên bộ sinh mới, rương đôi giữ cả 2 nửa) để người chơi tới lấy; khối chứa rỗng / chưa ai mở (rương hầm mỏ tự nhiên)
  thì bỏ cùng bản ghi. Vật phẩm đang rơi trên đất trong vùng: kẹt trong khối thì đưa lên ô trống gần nhất phía trên, không xóa.
- Khi người chơi vào game mà vị trí lưu nằm trong khối đặc (do hang cũ bị lấp): đẩy lên ô trống gần nhất phía trên. Điểm hồi sinh (giường /
  mỏ neo) nằm trong vùng bị thay mất thì về điểm hồi sinh thế giới như Minecraft. Quái kẹt trong khối: xóa.
- Bản đồ `M` / bộ đệm minimap phía client của chunk đã chuyển phải vẽ lại (gửi lại chunk như thường).
- Tăng `WORLDGEN_VERSION` (8h1: 14 → 15; 8h4: → 16). Test tự động: chunk lưu bản cũ có một rương có đồ + một khối ván người chơi đặt
  trong vùng Tối Sâu → sau chuyển rương và đồ còn nguyên, khối ván bị thay, ô quanh đó đã thành Vùng Tối Sâu; ô ngoài vùng giữ nguyên;
  túi đồ người chơi không đổi.

#### 8h1 — Vùng Tối Sâu và khối sculk

- Biome 3D (biome hiện tại chỉ theo cột 2D): `deepDarkAt(x, y, z)` trong `shared/src/worldgen/deepDark.ts` — đúng khi cột thuộc vùng núi
  (trường núi của TerrainSampler ≥ ngưỡng, ứng với "erosion thấp" của Minecraft), một noise vùng 2D tần số thấp (~1/256) vượt ngưỡng,
  và y ≤ trần vùng 48 ± 6 (noise). Không dưới sông / đại dương / đầm lầy. Hàm thuần theo seed, dùng chung client / server; bảng F3 hiện
  "Vùng Tối Sâu".
- Địa hình trong vùng (sửa `chunkGen.ts`, `caveRules.ts`, `caveField.ts`, `mineshaft.ts`, `caveSprings.ts`): đá sâu thay đá tới trần vùng
  (chuyển dần ~4 block); hang phô mai rộng và nhiều hơn (ngưỡng thấp hơn trong vùng); ô đục y ≤ 11 thành KHÔNG KHÍ (Minecraft: không hồ
  dung nham ở đây); không hồ ngầm, không mạch dung nham; hầm mỏ không đặt tâm trong vùng (đi xuyên vào được); hầm quái vẫn có.
- Quặng bản đá sâu cho than, sắt, kim cương, ngọc lục bảo (vàng, lưu ly, đá đỏ đã có bản đá sâu) để vùng đá sâu mở rộng vẫn có quặng;
  `ores.ts` gặp ô đá sâu thì đặt bản đá sâu. (Ảnh hưởng cả lớp đá sâu y < 8 ở chunk mới — có quặng sắt / kim cương đá sâu ở đó.)
- Khối mới (`shared/src/blockIds8h.ts`, `blockTable8h.ts`, id tiếp sau id lớn nhất; texture jar qua `mc-texture-map.json`, texture động
  .mcmeta lấy khung đầu nếu chưa có cơ chế chạy khung):
  - sculk — cứng 0.2, cuốc; phá không Mềm tay → 1 XP, không rơi; Mềm tay → rơi khối.
  - mạch sculk — lớp mỏng bám bất kỳ mặt nào trong 6 mặt (kiểu render mới "vein", phụ 6 bit), không va chạm; Mềm tay mới rơi.
  - cảm biến sculk — khối thấp 8/16 + 4 tua, sáng 1; phụ: nghỉ / hoạt động / hồi; 1 XP.
  - sculk gào (shrieker) — 8/16, phát sáng mức 7; phụ: `can_summon`, đang gào; mặt trên khác nhau theo `can_summon`; cứng 3, 5 XP; phá (kể cả Mềm tay)
    thì mất `can_summon`.
  - xúc tác sculk — cứng 3, phát sáng mức 7, phụ "nở" (texture bloom); 5 XP.
  - đá sâu gia cố — cứng 55, sinh tồn không phá được (chỉ có ở cổng giữa thành phố cổ — 8h4 dùng).
- Rải trang trí theo seed (`deepDarkFeatures.ts`, sau khi đục hang): mảng sculk lớn trên nền hang, viền mạch sculk; mạch sculk lác đác trên
  vách / trần; mỗi chunk vài cảm biến; xúc tác thỉnh thoảng; sculk gào hiếm (`can_summon` = true). Mục tiêu: đi trong vùng thấy nền phủ
  sculk từng mảng lớn, với vùng sáng quanh xúc tác và sculk gào. Số chỉnh khi thử.
- Không sinh quái / dơi tự nhiên tại ô thuộc Vùng Tối Sâu (`spawner.ts`, `spawnerWild.ts`); lồng quái hầm quái vẫn chạy.
- `/locate deep_dark` (cột gần nhất có vùng), thêm vào `npm run list-places`.
- Người chơi thường dùng `/keepinventory on` để giữ đồ khi chết, `/keepinventory off` để rơi đồ như trước và `/keepinventory` để xem trạng thái. Lưu riêng theo tài khoản ở thế giới đang chơi, mặc định tắt.
- Chuyển thế giới cũ (LỰA CHỌN 6): `WORLDGEN_VERSION` 14 → 15, sinh lại Vùng Tối Sâu trong chunk đã lưu theo mục "Chuyển thế giới cũ" ở
  trên (không sao lưu; giữ đồ người chơi sở hữu và khối chứa có đồ).

NGHIỆM THU 8h1
- `/locate deep_dark` tới hang đá sâu rộng dưới núi, nền phủ sculk, mạch sculk trên vách, có cảm biến, xúc tác sáng nhẹ, thỉnh thoảng
  sculk gào; không hồ dung nham; không quái tự sinh. Vùng và mảng sculk vắt qua ranh giới chunk vẫn liền.
- Đào sculk: tay / cuốc thường ra XP, Mềm tay ra khối; cảm biến / sculk gào / xúc tác rơi đúng, đúng XP. Đá sâu có quặng bản đá sâu.
- Mở thế giới đang chơi: server báo đang chuyển chunk; dưới núi đã đi qua giờ cũng có Vùng Tối Sâu; túi đồ / giáp / XP / rương ender
  không mất; rương có đồ nằm trong vùng vẫn còn tại chỗ với đủ đồ; mặt đất và mọi thứ ngoài vùng không đổi; không bị kẹt trong đá khi vào game.
- Ở 8h1 cảm biến và sculk gào chỉ là khối trang trí (chưa phản ứng).

#### 8h2 — Rung động, cảm biến, sculk gào, hiệu ứng Bóng tối, xúc tác lan sculk

- Hệ rung động trên server (`server/src/sculk/vibrations.ts`): phát sự kiện kèm tần số theo bảng 15 nhóm của wiki, chỉ cho hành động
  game có: bước đi / bơi (1); đáp đất, đạn chạm đất (2); bắn cung / nỏ, dùng xong khiên / bột xương (3); tháo giáp (4); xuống thú, mặc
  giáp (5); lên thú, phối giống, xén lông (6); bị đánh (7); ăn / uống (8); đóng rương / cửa / cần gạt tắt (9); mở rương / cửa, nút, cần
  gạt, tấm áp lực, mồi TNT (10); đổi trạng thái block (11); phá block, múc chất lỏng (12); đặt block, đổ chất lỏng (13); dịch chuyển (14);
  chết, nổ (15). Người chơi đang lẻn: không phát nhóm 1–3. Đi trên len / thảm, đặt / phá len: không phát. Sinh vật cũng phát bước chân.
- Cảm biến: cầu bán kính 8; tín hiệu bay 1 block / tick rồi hoạt động 30 tick, hồi 10 tick (không nhận trong lúc bay / hoạt động / hồi);
  len nằm trên đường nối tâm nguồn – cảm biến thì chặn (raycast DDA); không nghe rung động do khối sculk khác hay Kẻ Canh Giữ gây.
  Chỉ mục cảm biến / sculk gào theo chunk (quét khi nạp chunk, cập nhật khi đặt / phá) để mỗi sự kiện chỉ xét chunk gần.
- Client: hạt rung động (xanh lam) bay đúng đường từ nguồn tới cảm biến; tua cảm biến sáng khi hoạt động. Cảm biến không cấp năng lượng
  cho khối nào (LỰA CHỌN 5) — chỉ để gọi sculk gào.
- Sculk gào `can_summon`: kích hoạt khi người chơi đứng lên mặt trên (kể cả đang lẻn) hoặc khi cảm biến trong 8 block nhận rung động do
  người chơi gây (len chắn giữa cảm biến và sculk gào thì không). Gào 90 tick (vòng hạt bay lên), hồi 10 s theo từng người chơi.
- Mức cảnh báo theo người chơi (0–4, lưu cùng dữ liệu người chơi): +1 mỗi lần kích hoạt; người chơi khác trong 16 block cũng bị tính
  (mức mỗi người = mức cao nhất trong nhóm + 1); giảm 1 sau mỗi 10 phút không kích hoạt; không tăng khi đã có Kẻ Canh Giữ trong 48 block.
  Sau khi gào xong: người chơi sinh tồn trong 40 block bị Bóng tối 12 s. Phụ đề HUD theo mức: 1 "Kẻ Canh Giữ đến gần", 2 "Kẻ Canh Giữ
  tiến tới", 3 "Kẻ Canh Giữ sát bên", 4 "Kẻ Canh Giữ để ý tới bạn" (ở 8h2 mức 4 chỉ có phụ đề). Người ở chế độ quản trị không kích hoạt.
  Lệnh quản trị `/warning [tên] [0–4]` xem / đặt mức để thử.
- Sculk gào do người chơi đặt hoặc do xúc tác mọc ra: `can_summon` = false → gào nhưng không tăng mức, không Bóng tối.
- Hiệu ứng Bóng tối (`shared/src/effects.ts` thêm `fxDarkS`; client `viewEffects.ts` / sương mù): tầm nhìn ở xa co lại theo nhịp đập, ánh sáng trong khoảng gần 4 block vẫn hiển thị.
  Icon `mob_effect/darkness.png`, đồng bộ như các hiệu ứng khác.
- Xúc tác lan sculk: sinh vật có XP chết trong 8 block (Euclid) quanh xúc tác gần nhất, đứng trên khối đặc và không thấp hơn xúc tác →
  không rơi XP; mỗi điểm XP thành 1 điện tích đặt ở khối dưới xác. Mỗi 2 tick điện tích chuyển sang khối kề ngẫu nhiên; gặp khối thay được
  (đá, đá sâu, đất, cỏ, cát, sỏi, đất sét, đá bazan, đá đen, đá Vực Lửa, cát / đất linh hồn... — chỉ block game có) thì đổi thành sculk
  (tốn 1), mạch sculk mọc quanh; mỗi lần 9% mọc cảm biến, 1% mọc sculk gào (`can_summon` = false), tối đa 2 cái trong hộp 9 × 3 × 9 quanh
  gốc. Xúc tác "nở" vài giây. Điện tích đang lan không lưu khi tắt server (chấp nhận).
- Thêm mục "Sculk và rung động" vào MECHANICS.md (và dòng 8h ở bảng mục 13).

NGHIỆM THU 8h2
- Đi gần cảm biến thấy hạt bay tới, tua sáng; lẻn thì không; xây len chắn giữa thì không nhận; đi trên thảm không kích hoạt.
- Giẫm sculk gào ngoài tự nhiên: gào, vòng hạt, phụ đề mức 1, màn hình Bóng tối đập nhịp 12 s; giẫm lại trong 10 s không tăng mức;
  4 lần → phụ đề mức 4; `/warning` thấy mức; 10 phút không kích hoạt thì giảm 1. Hai người đứng gần nhau cùng tăng mức.
- Giết bò cạnh xúc tác: không rơi XP, sculk lan ra quanh chỗ chết, có thể mọc cảm biến; sculk gào mọc ra / tự đặt không gây Bóng tối.

#### 8h3 — Kẻ Canh Giữ (warden)

- Mô hình dựng tay theo WardenModel trong jar (thân, đầu, 2 tua tai, tay, chân) với skin `warden.png` 128 × 128 + các lớp phát sáng
  (`warden_bioluminescent_layer`, `warden_heart`, `warden_pulsating_spots_1/2`): tim đập sáng 30 nhịp / phút khi bình tĩnh → 120 khi giận
  ≥ 80 (thay âm nhịp tim). Hoạt ảnh: trồi lên, đào xuống, gầm, ngửi, đánh, nạp sóng âm (`client/src/mobs/mobModels8h.ts`).
- Sinh (chỉ từ sculk gào `can_summon`): mức cảnh báo đạt 4 → 4,5 s sau (hoặc ngay khi sculk gào bị phá) thử 20 lần trong hộp 11 × 13 × 11
  quanh sculk gào; mỗi lần chọn một cột ngẫu nhiên, lấy ô cao nhất có mặt trên đặc, đủ chỗ 1 × 3, khối dưới không chứa chất lỏng. Mức giữ ở
  4 (không reset) → gây thêm sẽ gọi thêm, trừ khi đã có Kẻ Canh Giữ trong 48 block.
- Thông số (game không có độ khó → lấy mức Bình thường): máu 500; cận chiến 30, hồi 18 tick (client.jar MELEE_ATTACK_COOLDOWN, sửa 2026-11-27), trúng khiên thì vô hiệu khiên 5 s; sóng âm
  10, bỏ qua giáp / Bảo vệ / khiên (chỉ Kháng cự giảm), tầm 15 ngang / 20 dọc, nạp 1,7 s, xuyên khối và sinh vật, chỉ dùng khi mục tiêu
  ngoài tầm đánh, đã phát hiện ≥ 10 s và cách lần cận chiến trước ≥ 2 s (client.jar SonicBoom.COOLDOWN 40 tick; hai lần sóng âm cách nhau 60 + 40 tick). Không bị đẩy lùi; miễn lửa, dung nham. Hộp 0,9 × 2,9 (lúc trồi / đào
  0,9 × 1 và không nhận sát thương). Không dắt dây, không cưỡi; không biến mất theo khoảng cách. Chết: 5 XP, rơi 1 xúc tác sculk (không
  theo Cướp đoạt). Tốc độ: đi điều tra chậm, đuổi ≈ người chơi chạy nhanh (lấy từ thuộc tính 0,3 của Minecraft, chỉnh khi thử).
- Giác quan: mù. Nghe rung động trong 15 block (dùng chung hệ 8h2, len chặn, hồi 2 s, không nghe người lẻn). Ngửi ~4,2 s, mỗi 5–10 s khi
  đang lần theo mục tiêu; ngửi xong thì người / sinh vật gần nhất trong 6 ngang / 20 dọc +35 giận. Mỗi 6 s cho Bóng tối 13 s tới người
  chơi sinh tồn trong 20 block (dù có giận hay không). Bật chế độ quản trị xóa Bóng tối đang còn.
- Giận theo từng nghi phạm (0–150, ≥ 80 là thù): rung động +35 (hồi 2 s); đạn +10 (2 đạn cùng nguồn trong 5 s thì lần 2 +35; bắn từ
  > 30 block không tính); chạm vào +35 (hồi 1 s); bị đánh +100 (kẻ đánh trong 5 block thì bỏ gầm, đuổi ngay); đạt 80 → gầm 4,2 s, +20,
  rồi đuổi; giảm 1 / s; mục tiêu chết / đổi cõi / vào chế độ quản trị → về 0. Ưu tiên người chơi hơn sinh vật. Chưa giận thì đi tới chỗ
  phát rung động gần nhất để điều tra. Không đánh Kẻ Canh Giữ khác.
- Bỏ đi: 60 s không nhận rung động và không có ai để ngửi → đào xuống (hoạt ảnh) rồi biến mất. Sinh ra trong chất lỏng → biến mất ngay.
- Tìm đường cho thân cao 3 (`pathfind.ts` thêm chiều cao), leo 1 block; não riêng `server/src/mobs/brainWarden.ts` (< 300 dòng, tách
  phần giận / giác quan ra `wardenAnger.ts` nếu dài).
- Mạng: gửi trạng thái hoạt ảnh (trồi / đào / gầm / ngửi / nạp sóng âm) + mức giận cao nhất (cho nhịp tim). Sóng âm: vòng hạt bay thẳng
  từ ngực tới mục tiêu. Phụ đề HUD khi trồi lên / gầm / nạp sóng âm.
- Thanh máu Kẻ Canh Giữ dùng kiểu thanh của rồng, hiện trong tầm 48 block và cập nhật theo máu server.
- `/summon warden` cho quản trị viên (nếu lệnh summon đã nhận tên sinh vật).

NGHIỆM THU 8h3
- Kích hoạt sculk gào tự nhiên 4 lần → 4,5 s sau Kẻ Canh Giữ trồi lên từ đất (lúc trồi đánh không mất máu).
- Đứng im / lẻn: nó lần mò, dừng ngửi; ném bóng tuyết / bắn tên chỗ khác: nó đi tới đó.
- Lại gần: nó gầm rồi đuổi; đánh 30 (giáp kim cương vẫn rất đau), trúng khiên thì khiên bị vô hiệu 5 s.
- Chạy ra xa / nấp sau tường: nạp rồi sóng âm 10 xuyên tường, xuyên khiên. Bóng tối lặp lại khi đứng gần; tim đập nhanh khi nó giận.
- Đi xa 60 s yên lặng: nó đào xuống mất. Giết được (500 máu): rơi xúc tác + 5 XP; lửa / dung nham không làm nó mất máu.

#### 8h4 — Thành phố cổ

- Nhập từ jar (mở rộng `scripts/import-structures.ts`, bảng đổi block `scripts/mcBlockMap.ts`): toàn bộ 58 mẫu `structure/ancient_city/**` có trong `client.jar` 26.3, nhóm
  ghép `ancient_city/city_center`, `city_center/walls`, `city/entrance`, `structures`, `walls`, `walls/no_corners`, `sculk`; bộ xử lý
  `ancient_city_start_degradation`, `ancient_city_generic_degradation`, `ancient_city_walls_degradation` (đổi gạch đá sâu → gạch nứt theo
  xác suất, bỏ bớt khối) áp theo seed. Block chưa có → block gần giống, in danh sách bị thay.
- Đặt (`shared/src/worldgen/ancientCityPlan.ts`, dùng lại bộ ghép cứng của tàn tích pháo đài lợn `bastionPlan.ts`): lưới random_spread như
  jar (spacing 24, separation 8, salt 20083232 — LỰA CHỌN 2); tâm phải là Vùng Tối Sâu (kiểm ở y 13), không thì ô lưới đó không có; mảnh đầu bốc từ `city_center` tại y 37, ghép tới 7 lớp trong 116 block quanh tâm, mảnh cứng (không
  bám mặt đất). Như "beard_box" của Minecraft: dọn trống trong hộp mảnh, đổ móng đá sâu dưới sàn; vẽ SAU khi đục hang (hang không cắt vào
  thành phố). Mảnh nào chạm cột có nước bề mặt hoặc nhô cao hơn mặt đất − 6 thì bỏ, thử mẫu khác. Kế hoạch đệm theo vùng → chunk nào cũng
  ra cùng một thành phố; chạy trong genWorker.
- Phần "sculk" của nhóm ghép (feature `sculk_patch_ancient_city`): rải sculk, mạch sculk, cảm biến, sculk gào `can_summon` dày hơn ngoài
  vùng nhiều lần.
- Khối mới (id tiếp theo): đá sâu cuội / mài / gạch / gạch lát / chạm / gạch nứt / gạch lát nứt + bậc / tấm / tường các loại. Đào đá sâu
  vẫn rơi đá sâu. Chế một đá sâu thành một đá sâu cuội. Có thêm lồng đèn linh hồn
  (sáng 10), sọ bộ xương, băng nén, băng xanh, cửa sập sắt; khối jar còn thiếu khác (hộp nhạc, bia bắn...) thay
  bằng khối gần giống. Nến trong mẫu → đuốc linh hồn (LỰA CHỌN 3). Đá sâu gia cố ở cổng giữa.
- Tầng hầm dưới cổng giữa: piston → đá sâu lát, bỏ dây đỏ (xem "Game chưa có").
- Rương thành phố (bảng `chests/ancient_city` của jar, 5–10 lượt, tổng trọng số 84 trừ phần bỏ): than 6–15 (7), xương 1–15 (5), đuốc linh
  hồn 1–15 (5), sách 3–10 (5), Thuốc Hồi máu 1–3 (5), sách phù phép ngẫu nhiên (5), mảnh vang 1–3 (4), sculk 4–10 (3), cảm
  biến sculk 1–3 (3), sách Lẻn nhanh (3), quần sắt phù phép mức 20–39 (3), da 1–5 (2), xúc tác sculk 1–2 (2), la bàn (2), dây dắt (2),
  cuốc kim cương hỏng phù phép mức 30–50 (2), giáp ngựa kim cương (2), quần kim cương phù phép mức 30–50 (2), táo vàng THƯỜNG 1–2 (1,
  thay táo vàng phù phép — LỰA CHỌN 4). Bỏ: nến, mảnh đĩa, đĩa nhạc, mảnh thạch anh tím, quả mọng phát sáng, lọ kinh nghiệm, khuôn trang trí. Hộp băng (ice_box):
  4–10 lượt — bóng tuyết 2–6, băng nén 2–6, khoai tây nướng 1–10, cà rốt vàng 1–10 (bỏ súp lạ).
- Không sinh quái tự nhiên trong hộp thành phố (spawn_overrides rỗng).
- Đồ mới: mảnh vang (echo shard); la bàn hồi tưởng (8 mảnh vang quanh 1 la bàn) — kim chỉ nơi chết gần nhất cùng cõi, quay loạn khi chưa
  chết lần nào / khác cõi (server lưu vị trí + cõi lúc chết theo người chơi); phù phép Lẻn nhanh I–III cho quần (tốc độ khi lẻn từ 30% lên
  thêm 15% mỗi cấp), chỉ có từ rương thành phố cổ, không ra ở bàn phù phép, gộp được ở đe.
- `/locate ancient_city`, nhãn trên bản đồ `M`, thêm vào `npm run list-places`.
- Chuyển thế giới cũ lần 2: `WORLDGEN_VERSION` → 16, sinh lại phần trong hộp mảnh thành phố cổ ở chunk đã lưu (cùng quy tắc như 8h1:
  không sao lưu, giữ đồ người chơi sở hữu và khối chứa có đồ).

NGHIỆM THU 8h4
- `/locate ancient_city` tới thành phố dưới núi, sàn y ≈ 13: hành lang len xám, cổng đá sâu gia cố lớn ở giữa, nhà đổ nát, tháp, phòng
  xông hơi, hộp băng, đèn / đuốc linh hồn (không có nến); vắt qua nhiều chunk vẫn liền; không lộ lên mặt đất / đáy biển; hang không cắt ngang thành phố.
- Mở rương có đồ đúng bảng (có lúc ra mảnh vang, sách Lẻn nhanh, quần phù phép). Hộp băng có bóng tuyết / băng nén.
- Không quái tự sinh trong thành phố; sculk gào dày nên đi ồn ào dễ gọi Kẻ Canh Giữ (8h3).
- Chế la bàn hồi tưởng; chết rồi hồi sinh, kim chỉ đúng chỗ chết. Quần Lẻn nhanh III: lẻn gần bằng đi bộ.

Rủi ro / chỗ khó (ghi để biết trước):
- Hiệu năng sinh thành phố (ghép 7 lớp, hàng trăm mảnh, rộng ~230 × 230): đệm kế hoạch theo vùng, chỉ vẽ phần thuộc chunk.
- Số sự kiện rung động lớn khi đông người / quái: chỉ mục theo chunk, bỏ sớm sự kiện không có cảm biến / Kẻ Canh Giữ nào trong 16 block.
- Tìm đường cho sinh vật cao 3 trong hành lang hẹp; sóng âm xuyên khối phải tính trên server (client chỉ vẽ hạt).
- Biome 3D mới: mọi chỗ đang hỏi biome theo cột (sinh quái, HUD, bản đồ) cần biết thêm tầng y.
- Sinh lại thế giới cũ (LỰA CHỌN 6): lần mở đầu tiên sau 8h1 / 8h4 chậm (chuyển mọi chunk đã lưu); công trình người chơi xây dưới núi
  trong vùng sinh lại sẽ mất (chỉ giữ khối chứa có đồ), không có bản sao lưu để quay lại.

Pháo đài (stronghold) đi cùng Giai đoạn 10 / 11 vì cần mắt ender (bột quỷ lửa từ Vực Lửa) và cổng Cõi Hư Không.

---

### Giai đoạn 9 — Hoàn thiện và phát hành

> GHI CHÚ 2026-11-16 (người dùng chọn): chia 5 phần 9a → 9b → 9c → 9d → 9e, mỗi phần người dùng test xong mới làm phần sau.
> KHÔNG làm âm thanh / nhạc nền. CÓ bản đồ nhỏ. Nơi chạy server (máy nhà + Cloudflare tunnel hay VPS + Docker) chốt trước 9e — người dùng chọn 2026-11-16: trước mắt chạy trên máy nhà + Cloudflare tunnel.
> Đã có sẵn từ trước (không làm lại): hạt chí mạng / nổ / bắn nước / cổng (particles.ts); ẩn đoạn ngoài khối nhìn + bị che
> (sectionCuller.ts); server chỉ gửi sinh vật / người chơi trong tầm nhìn (MOB_AI.VIEW, NET.PLAYER_VIEW); bỏ gói JSON lỗi; tọa độ trong F3.

### Giai đoạn 9a — Menu chính, menu Esc, chế độ quản trị (người dùng yêu cầu 2026-11-16, làm trước tiên)

- Menu chính thay màn hình vào game: danh sách server (giống Minecraft): mục cố định "Server này" (địa chỉ trang đang mở) + các server
  người chơi tự thêm (tên + link, ví dụ link Cloudflare của bạn bè); thêm / sửa / xóa, lưu localStorage (bọc try/catch). Mỗi server hiện
  trạng thái: đang chạy (số người đang chơi) / không kết nối được / khác phiên bản. Chọn server → nhập tên + mật khẩu (tài khoản riêng
  từng server) → vào. Link nhập kiểu nào cũng được (abc.trycloudflare.com, https://..., wss://.../ws). Trang https không vào được server
  ws:// thì báo rõ. Server có thêm địa chỉ /status (JSON: phiên bản, số người) cho phép trang khác đọc.
- Menu Esc: khi thả chuột (Esc) mà không mở túi đồ / chat / giao dịch / ngủ / màn hình chết → menu "Tiếp tục" / "Thoát về menu chính"
  (thay dòng "Bấm vào màn hình để điều khiển"; phím điều khiển vẫn ghi trong menu). Thoát: đóng kết nối (server lưu người chơi), về menu
  chính. Mất kết nối: bảng báo có nút "Về menu chính" (tự kết nối lại để 9b).
- Ẩn bảng thông số chữ trắng góc trái trên màn hình (FPS, tọa độ, chunk, F3 mạng...) với người chơi thường.
- Lệnh /admin (AI CŨNG DÙNG ĐƯỢC — người dùng chọn 2026-11-16): bật / tắt chế độ quản trị cho chính mình, cả server được báo "X bật /
  tắt chế độ quản trị". Lưu theo người chơi (thoát vào lại vẫn giữ). Tên trong "admins" của config.json bật sẵn lần đầu. Không còn kiểu
  "admins rỗng + debug = mọi người là quản trị viên".
  - Bật: bảng thông số góc trái, F3, nhìn đêm (N), F4; bay (nhấn đúp Space), phá tức thì khi bay, kho đồ sáng tạo khi bay, phù phép /
    rèn không tốn khi bay, sửa block trong vùng an toàn; lệnh /give, /summon, /tp, /nether, /xp, /time set, /kick, /pvp, /structure.
  - Tắt: như người chơi thường (đang bay thì rơi xuống); vẫn dùng /help, /time (xem giờ), /locate, /items, /admin, chat.
  - Cú pháp: /admin (bật / tắt qua lại) · /admin on · /admin off hoặc /unadmin (thoát chế độ quản trị — người dùng yêu cầu 2026-11-16).
- Người mới vào tay trắng (config "debug": false — không bộ đồ thử) và thế giới mới có seed + điểm khởi đầu ngẫu nhiên (config "seed":
  "random", "spawn": "random"; chọn một lần khi tạo, lưu vào world.json; thế giới đã có giữ nguyên) — người dùng yêu cầu 2026-11-16.
- Khung chat cuộn được (người dùng yêu cầu 2026-11-16): mở chat (T) thì lăn chuột / PageUp / PageDown xem lịch sử (giữ 300 tin gần
  nhất); đang đọc tin cũ thì tin mới đến không kéo xuống cuối.

NGHIỆM THU 9a
- Mở trang thấy menu chính; "Server này" hiện đang chạy + số người. Thêm link Cloudflare của server đang chạy (npm run share): hiện
  đang chạy, chọn vào được. Thêm link sai: báo không kết nối được. Sửa / xóa server; tải lại trang vẫn còn danh sách.
- Đang chơi bấm Esc: hiện menu; Tiếp tục thì chơi tiếp; Thoát thì về menu chính, vào lại đúng chỗ cũ, túi đồ còn.
- Người chơi thường không thấy chữ trắng góc trái, không bay được, /give /summon /tp báo không có quyền, /locate dùng được.
- Gõ /admin: mọi người thấy thông báo; thấy bảng thông số, bay được, /give /summon dùng được. Gõ /admin off (hoặc /unadmin, hoặc
  /admin lần nữa): đang bay thì rơi, mất bảng thông số. Thoát vào lại vẫn giữ chế độ đang bật / tắt.
- Mở chat (T): lăn chuột / PageUp cuộn lên xem được tin cũ; có tin mới khi đang đọc tin cũ thì không bị kéo xuống.

### Giai đoạn 9b — Độ bền

- Tự kết nối lại khi mất mạng: hiện "Đang kết nối lại…", thử lại giãn dần (1, 2, 4… tối đa 15 giây), đăng nhập lại bằng tên + mật khẩu
  đã nhập, nạp lại thế giới quanh người chơi; nút "Thoát" để về màn hình vào game. Server khởi động lại thì client tự vào lại.
- Giới hạn tần suất gói tin mỗi người (số gói / giây theo loại: phím bấm, đào / đặt, chat, thao tác túi đồ); vượt mức thì bỏ gói, vượt
  xa liên tục thì ngắt kết nối. Giới hạn kích thước gói (`maxPayload` của ws). Giới hạn độ dài chat; kiểm lại mọi gói từ client có kiểu
  sai (số NaN, chuỗi quá dài, chỉ số ô ngoài phạm vi) thì bỏ.
- Sao lưu tự động mỗi 6 giờ (đổi được trong config.json): chép thư mục thế giới sang `server/data/backups/<thời gian>/` sau khi lưu xong,
  giữ 5 bản gần nhất. Lệnh quản trị `/backup` sao lưu ngay. Khôi phục: tắt server, chép bản sao lưu đè lên thư mục thế giới (ghi trong
  README / DEPLOY).
- Ghi log: lỗi ghi ra `server/data/logs/server-<ngày>.log` (giữ 7 ngày) kèm console; bắt `uncaughtException` / `unhandledRejection`
  (ghi log, lưu thế giới, không sập nếu còn chạy tiếp được); lỗi khi sinh / đọc một chunk hoặc một sinh vật chỉ bỏ chunk / sinh vật đó.
  Tắt server bằng Ctrl+C luôn lưu hết trước khi thoát.

NGHIỆM THU 9b
- Đang chơi tắt server rồi bật lại: client tự vào lại trong ~15 giây, đúng vị trí / túi đồ, thế giới không mất gì.
- Rút mạng (tắt wifi) 10 giây rồi cắm lại: tự vào lại.
- Bot gửi dồn gói tin / gói rác: server không chậm, không sập, bot bị ngắt.
- Có thư mục sao lưu sau `/backup`; quá 5 bản thì bản cũ nhất bị xóa; chép bản sao lưu đè lại thì thế giới quay về đúng lúc đó.
- File log có ghi lỗi; cố tình gây lỗi một chunk (bài thử) thì server vẫn chạy.

### Giai đoạn 9c — Tối ưu

- Greedy meshing: gộp mặt kề nhau cùng texture, cùng hướng, cùng 4 giá trị ánh sáng + AO (giữ y hệt hình hiện tại); chỉ áp dụng cho
  block khối đầy, block hình riêng giữ nguyên. Đo số tam giác / thời gian dựng mesh trước và sau.
- Server: tính lại ánh sáng sau vụ nổ / thay đổi nhiều block theo vùng gộp một lần (không tính từng ô); giảm đọc block lặp trong tick
  sinh vật. Lưu file vùng: chỉ ghi chunk đã đổi, không đọc + nén lại cả file mỗi lần lưu (đổi định dạng thì có bước chuyển dữ liệu cũ,
  không mất thế giới đang chơi).
- Kiểm lại các thứ server gửi theo tầm nhìn: vật phẩm rơi, mũi tên, thay đổi block, hạt hiệu ứng — chỉ gửi người ở gần.
- Bài đo (công cụ trong `tools/`): 10 bot đi lung tung + nhảy giữa đêm → in tick trung bình / p95, KB/giây mỗi người; trình duyệt
  headless đi 5 phút ở tầm nhìn 8 → FPS, thời gian khung, bộ nhớ.
- Mục tiêu: 60 FPS client với tầm nhìn 8 (máy người dùng); tick server trung bình dưới 20 ms (p95 dưới 35 ms) với 10 người;
  băng thông dưới 30 KB/giây mỗi người khi đi bình thường.

NGHIỆM THU 9c
- Thế giới nhìn y như trước (ánh sáng, bóng góc, mép block không lệch, không có khe hở / nhấp nháy), FPS không thấp hơn trước.
- Bài đo 10 bot đạt mục tiêu tick + băng thông (ghi số trong PROGRESS).
- Nổ TNT liên tiếp không làm server khựng thấy rõ; thế giới cũ mở lại đúng sau khi đổi cách lưu.

### Giai đoạn 9d — Cảm giác game, cài đặt, bản đồ nhỏ

- Hạt vụn khi đào (màu / ảnh của block đang đào, nhiều hơn khi vỡ); bụi khi tiếp đất từ cao; bọt nước khi rơi xuống / bơi; khói + lửa
  nhỏ trên đuốc, lồng đèn, lửa trại (chỉ đuốc gần người chơi để không nặng).
- Mây trôi: lớp mây phẳng kiểu khối ở y ≈ 140 ở thế giới chính, trôi theo một hướng, mờ dần theo sương mù; Vực Lửa không có mây.
- Tọa độ trên màn hình (X Y Z + hướng nhìn Bắc / Nam / Đông / Tây), bật / tắt trong cài đặt; F3 giữ nguyên cho gỡ lỗi.
- Bản đồ nhỏ góc phải trên: vẽ từ các chunk client đã tải (màu theo block mặt trên, tối dần theo độ sâu / nước), bán kính ~64 block,
  bắc luôn ở trên, mũi tên = mình, chấm = người chơi khác; trong hang / Vực Lửa vẽ lát cắt quanh độ cao người chơi. Phím M bật / tắt,
  phóng to / nhỏ 2 mức. Chỉ cập nhật khi đi sang ô mới / block đổi, không vẽ lại mỗi khung.
- Thêm nút "Cài đặt" vào menu Esc (menu có từ 9a) và menu chính. Cài đặt: độ nhạy chuột, FOV (60–110),
  tầm nhìn (2–16), hiện tọa độ, bản đồ nhỏ, đổi phím (mọi phím di chuyển / nhảy / ngồi / túi đồ / chat / vứt / bản đồ…; trùng phím thì
  báo). Lưu localStorage, bọc try/catch; hỏng thì về mặc định. Không có mục âm lượng (không âm thanh).
- Mọi chỗ đọc phím trong client đi qua một bảng phím chung (để đổi phím có tác dụng ở mọi nơi).

NGHIỆM THU 9d
- Thấy hạt vụn khi đào, bụi khi nhảy từ cao xuống, bọt khi xuống nước, khói trên đuốc; mây trôi; FPS không tụt rõ.
- Bản đồ nhỏ đúng với địa hình xung quanh, xoay người thì mũi tên xoay, thấy chấm người chơi khác; M bật / tắt.
- Esc mở menu; đổi độ nhạy / FOV / tầm nhìn có tác dụng ngay; đổi phím (ví dụ nhảy sang phím khác) có tác dụng; tải lại trang vẫn giữ.

### Giai đoạn 9e — Phát hành

- Build client tĩnh; `VITE_SERVER_URL` (không đặt thì kết nối về chính địa chỉ trang như hiện nay; `wss://` khi trang chạy https).
- Dockerfile cho server (phục vụ luôn trang game như `npm run host`), volume cho `/server/data`; `docker-compose.yml` mẫu, tự khởi
  động lại khi lỗi / khi máy khởi động lại. Ảnh texture client.jar không đóng vào image công khai: chép riêng lên máy chủ.
- `DEPLOY.md` từng bước theo nơi người dùng chọn: (1) máy nhà + Cloudflare tunnel (như hiện nay); (2) VPS + Docker (thuê máy, cài
  Docker, chép thế giới + texture lên, tên miền + https / tunnel); cách sao lưu, chép bản sao lưu về máy, khôi phục, cập nhật bản mới.
- `README.md` (giới thiệu, cài, chạy, lệnh, chơi chung), `CREDITS.md` hoàn thiện.

NGHIỆM THU 9e
- Chơi được qua link công khai từ 2 máy khác mạng; server khởi động lại không mất thế giới.
- 8 tab chạy 30 phút không rò bộ nhớ, không tụt FPS dần.
- `CREDITS.md` ghi rõ nguồn texture (client.jar, © Mojang) và giới hạn chỉ chơi riêng.

---

### Giai đoạn 10 — (Tùy chọn) Vực Lửa

Chỉ làm khi người dùng yêu cầu.

> GHI CHÚ 2026-11-15 (người dùng chọn): làm Giai đoạn 10 TRƯỚC Giai đoạn 9 (sau 8c). Giai đoạn 9 để sau Vực Lửa.
> LỰA CHỌN đã chốt (2026-11-15): sinh vật lấy bộ client.jar (mục 2.7, cơ chế theo Minecraft); phạm vi đầy đủ như Minecraft (5 biome,
> pháo đài Vực Lửa, tàn tích pháo đài lợn); có Quỷ héo và Ma bay hiền. Chia 5 phần, mỗi phần người dùng test xong mới làm phần sau:
>
> - 10a — Thế giới thứ hai + cổng + hoang mạc Vực Lửa: server chạy song song 2 thế giới (seed riêng, lưu riêng), client chuyển thế giới
>   (bầu trời / sương mù riêng, không ngày đêm); khung đá vỏ chai 4×5 tới 23×23, châm bằng bật lửa, đứng trong cổng 4 giây thì sang,
>   tỉ lệ 1:8, tìm cổng có sẵn hoặc tự tạo cổng; cổng đổ nát kích hoạt được. Địa hình hang khổng lồ, biển dung nham y 32, trần đá nền;
>   block: cát linh hồn (chậm), đất linh hồn, đá phát sáng, quặng vàng / thạch anh Vực Lửa, thạch anh; đổ nước bốc hơi; giường nổ.
> - 10b — 4 biome còn lại (thung lũng cát linh hồn, rừng đỏ thẫm, rừng cong vênh, đồng bằng bazan) + block, gỗ nấm, hóa thạch; sinh vật:
>   ma bay (cầu lửa), người lợn xác sống, khối nhầy dung nham, bộ xương thung lũng, kẻ lội dung nham (cưỡi), lợn rừng lửa, kẻ hư không.
> - 10c — Pháo đài Vực Lửa (dựng bằng code theo Minecraft NetherFortressPieces) + quỷ lửa, bộ xương héo (héo, sọ), mụn cóc Vực Lửa, rương.
> - 10d — Người lợn (vàng, đổi vàng), người lợn vệ binh, lợn rừng xác sống, tàn tích pháo đài lợn (mẫu client.jar, ghép khối), phế tích
>   cổ → netherite (bàn rèn nâng cấp).
> - 10e — Quỷ héo (triệu hồi, trùm, ngôi sao Vực Lửa), Ma bay hiền (khối ma bay khô, dây cương, chở người bay).
>   BỎ (người dùng chọn 2026-11-16: Giai đoạn 10 coi như xong sau 10d2).

- Thế giới thứ hai chạy song song trên server, seed riêng, lưu riêng.
- Địa hình kiểu hang khổng lồ: trần và sàn bằng đá lửa, biển dung nham ở
  y = 32, đá phát sáng treo trên trần, cát linh hồn làm chậm.
- Cổng: khung đá vỏ chai do người chơi tự xây, kích hoạt bằng đá lửa và thép;
  đứng trong cổng 4 giây thì dịch chuyển. Tỷ lệ tọa độ 1:8.
- Không có ngày đêm, không có nước (đổ nước thì bốc hơi).
- Sinh vật: LỰA CHỌN (hỏi người dùng khi bắt đầu GĐ 10) — dùng bộ sinh vật Vực Lửa ở mục 2.7 (skin
  client.jar), hoặc giữ ý ban đầu: quái riêng do tự thiết kế.
- Texture tham khảo: `mcl_nether/` (đá, cát linh hồn, đá phát sáng, cổng).
  Đặt tên block và quái theo tên riêng của game.

NGHIỆM THU 10a (thêm 2026-11-15)
- Xây khung đá vỏ chai (lòng 2..21 × 3..21, không cần góc), châm bằng bật lửa thành cổng tím; phá một khối khung thì cổng tắt.
- Đứng trong cổng 4 giây (màn hình tím dần) thì sang Vực Lửa ở tọa độ ÷ 8; bên kia tự có cổng; đi ngược về đúng cổng cũ; đứng yên
  trong cổng vừa tới không bị đưa về.
- Vực Lửa: hang khổng lồ, biển dung nham, đá phát sáng treo trần, cát linh hồn đi chậm, quặng thạch anh / vàng Vực Lửa; không ngày đêm;
  đổ nước bốc hơi; ngủ giường thì nổ; lửa trên đá lửa ngục không tắt.
- Chết ở Vực Lửa hồi sinh ở thế giới chính; thoát game ở Vực Lửa, vào lại vẫn ở Vực Lửa; khởi động lại server không mất gì ở cả hai cõi.
- Hai người ở hai cõi không thấy nhau; cùng cõi thì thấy.

> GHI CHÚ 2026-11-16 (người dùng chọn cho 10c): làm hết 10c trong một lần; thêm giáp ngựa (sắt / vàng / kim cương, đeo được — có trong
> rương pháo đài); thêm lệnh /locate fortress; bóng tuyết (tuyết đào bằng xẻng ra bóng tuyết như Minecraft) ném trúng quỷ lửa làm nó mất máu.

NGHIỆM THU 10c (thêm 2026-11-16)
- /locate fortress (quản trị viên) báo pháo đài gần nhất; tới nơi thấy cầu gạch Vực Lửa có cột chống, ngã tư, phòng cầu thang, ngai quỷ lửa
  (lồng), giếng dung nham, lâu đài (hành lang, cầu thang, ban công, phòng trồng mụn cóc trên cát linh hồn); rương ở hành lang rẽ có đồ.
- Quỷ lửa: bay lơ lửng, bốc lửa 3 giây rồi bắn 3 cầu lửa nhỏ (cháy, đốt ô trúng), đánh gần; ném bóng tuyết / nước làm nó mất máu; giết
  thì rơi que quỷ lửa → bột quỷ lửa; lồng ở ngai sinh quỷ lửa.
- Bộ xương héo (cao, cầm kiếm đá): trúng đòn thì tim đen (Héo), mất máu dần, có thể chết; đôi khi rơi sọ (đặt lên sàn được).
- Trong pháo đài tự sinh quỷ lửa, bộ xương héo, người lợn xác sống, khối nhầy dung nham, bộ xương.
- Block / đồ: gạch Vực Lửa (nung đá lửa ngục ra viên gạch), gạch đỏ, nứt, khắc; hàng rào / bậc / tấm / tường; cầu lửa nhỏ châm lửa / cổng;
  tuyết đào bằng xẻng ra bóng tuyết; giáp ngựa đeo cho ngựa đã thuần (kéo tháo ra).

> GHI CHÚ 2026-11-16 (người dùng chọn cho 10d): chia 10d thành 10d1 và 10d2, test xong 10d1 mới làm 10d2.
> - 10d1 — Người lợn (trung lập khi mặc giáp vàng, đổi vàng theo bảng piglin_bartering, tức khi mở rương / đào vàng gần đó, nhặt đồ vàng,
>   sợ lửa linh hồn, săn lợn rừng lửa con), người lợn vệ binh (/summon; tự sinh trong tàn tích ở 10d2), lợn rừng xác sống; người lợn / lợn
>   rừng lửa ở thế giới chính 15 giây thì thành xác sống. Thêm để bảng đổi vàng đủ như Minecraft: thuốc kháng lửa (uống / ném), chai nước,
>   phù phép Tốc độ linh hồn (sách, ủng sắt), mũi tên quang phổ.
> - 10d2 — Tàn tích pháo đài lợn (4 kiểu, mẫu client.jar, ghép khối; khối đá đen mới), phế tích cổ → mảnh → thỏi netherite, bàn rèn kiểu 1.20
>   (khuôn nâng cấp netherite trong rương tàn tích, nhân bản bằng 7 kim cương), đồ netherite; thêm /locate bastion, mỏ neo hồi sinh, đá nam châm.

NGHIỆM THU 10d1 (thêm 2026-11-16)
- Người lợn (hoang mạc Vực Lửa, rừng đỏ thẫm) đánh khi không mặc giáp vàng (kiếm vàng hoặc bắn nỏ); mặc một món giáp vàng thì không đánh.
- Đưa thỏi vàng (chuột phải) hoặc ném thỏi vàng gần đó: người lợn cầm ngắm vài giây rồi ném ra đồ đổi (đá vỏ chai khóc, cát linh hồn, ngọc
  ender, sách / ủng Tốc độ linh hồn, thuốc kháng lửa, mũi tên quang phổ...).
- Mở rương / đào khối vàng gần người lợn, hoặc đánh một con: cả bầy tức và đánh cả người mặc vàng.
- Người lợn tránh lửa / đuốc linh hồn, chạy khỏi người lợn xác sống; thỉnh thoảng săn lợn rừng lửa; người lợn vệ binh (/summon piglin_brute)
  đánh cả người mặc vàng; lợn rừng xác sống (/summon zoglin) đánh cả sinh vật.
- /summon piglin hoặc hoglin ở thế giới chính: run rồi sau 15 giây thành người lợn xác sống / lợn rừng xác sống.
- Uống / ném thuốc kháng lửa: không mất máu vì lửa / dung nham; mũi tên quang phổ làm sinh vật sáng, thấy xuyên tường; ủng Tốc độ linh hồn đi
  nhanh trên cát / đất linh hồn.

NGHIỆM THU 10d2 (thêm 2026-11-16)
- /locate bastion tới tàn tích pháo đài lợn: lâu đài đá đen (gạch nứt, đá đen mạ vàng, xích, đèn lồng), 4 kiểu (khu nhà ở, chuồng lợn
  rừng, phòng kho báu có hồ dung nham + lồng khối nhầy dung nham + khối vàng, cầu); người lợn, vệ binh, lợn rừng lửa canh sẵn; rương có đồ
  (kho báu: thỏi / mảnh netherite, phế tích cổ, khuôn nâng cấp netherite).
- Đào sâu ở Vực Lửa (y 8–22) bằng cuốc kim cương tìm phế tích cổ; nung ra mảnh netherite; 4 mảnh + 4 thỏi vàng ra thỏi netherite.
- Bàn rèn: khuôn + đồ kim cương + thỏi netherite → đồ netherite giữ phù phép; đồ netherite rơi vào dung nham không cháy.
- Mỏ neo hồi sinh: nạp bằng đá phát sáng (sáng dần), đặt điểm hồi sinh ở Vực Lửa, chết thì hồi sinh ở đó (mất 1 lần nạp); ở thế giới chính
  thì nổ. Đá nam châm + la bàn: la bàn chỉ về đá nam châm; la bàn thường chỉ điểm hồi sinh, quay loạn ở Vực Lửa.

### Giai đoạn 11 — (Tùy chọn) Cõi Hư Không

Chỉ làm khi người dùng yêu cầu.

- Thế giới thứ ba: các đảo lơ lửng trên khoảng không, rơi xuống là chết.
- Cổng tìm thấy trong một công trình ngầm hiếm ở thế giới chính (pháo đài — stronghold, mẫu từ client.jar bằng công cụ của 7e).
- Một con trùm nhiều giai đoạn, cả server cùng đánh;
  hạ xong thì mở cổng về và rơi phần thưởng.
- Sinh vật và trùm: LỰA CHỌN (hỏi người dùng khi bắt đầu GĐ 11) — dùng bộ Cõi Hư Không ở mục 2.7 (rồng,
  sò hư không, skin client.jar), hoặc giữ ý ban đầu: trùm tự thiết kế, không dùng skin rồng.
- Texture tham khảo: `mcl_end/` cho đá và cổng.

> GHI CHÚ 2026-11-23 (người dùng yêu cầu lên kế hoạch "làm Cõi Hư Không như Vực Lửa"; LỰA CHỌN chốt cùng ngày — xem cuối mục):
> thứ tự 11p (pha chế thuốc — làm TRƯỚC) → 11a → 11b → 11c → 11d → 11e, mỗi phần người dùng test xong mới làm phần sau. CHƯA làm.
> Nguồn số liệu: (jar) = đọc trực tiếp từ client.jar (data/minecraft: dimension_type, worldgen, structure, loot_table, recipe);
> (wiki) = minecraft.wiki bản Java, đọc qua Chrome của người dùng 2026-11-23 (trang The End, Stronghold, Eye of Ender, End Spike,
> Ender Dragon, End Crystal, End Gateway, Chorus Plant, End City, Shulker, Elytra, terrain features). Số liệu theo Java mức Thường.
> Sửa ý cũ ở trên: pháo đài (stronghold) KHÔNG có mẫu .nbt trong client.jar (jar chỉ có bảng đồ rương stronghold_corridor /
> crossing / library) → dựng bằng code theo các mảnh mô tả ở wiki, như pháo đài Vực Lửa ở 10c.

Đã có sẵn trong game (không làm lại): ngọc ender (rơi từ kẻ hư không), kẻ hư không, mọt hư không, bột quỷ lửa, obsidian, nước mắt ma
bay, màng ma đêm, hệ thống chạy song song nhiều cõi (`server/src/realm.ts`, 10a), sinh công trình bằng code (10c) và từ mẫu jar (7e /
10d2), hiệu ứng trạng thái (bay lên — mục 15 MECHANICS), vụ nổ (mục 16), XP (8b2). Chưa có: thanh máu trùm, mọt đá / đá nhiễm mọt
(kiểm lại), giá sách (kiểm lại), khung vật phẩm (item frame), giá ủ thuốc.
Hiện có 29 chỗ trong 8 file chỉ phân biệt thế giới chính / Vực Lửa (`DIM` trong `shared/src/netherConstants.ts`) — 11b phải thêm
DIM.END và rà hết các chỗ đó (bầu trời, sương mù, ngày đêm, sinh quái, cổng, giường, la bàn, lưu người chơi theo cõi).

Vướng lớn — chiều cao: thế giới của game cao 128 block (`WORLD.CHUNK_HEIGHT`), Cõi Hư Không gốc cao 256 (jar: height 256, min_y 0).
Số gốc (wiki): bệ tới nơi y 48–49, cổng thoát (0, 64, 0), cột obsidian đỉnh y 76–103 (chân y 0), cổng dịch chuyển y 75, rồng sinh ở
(0, 128, 0), thành phố End cao thêm ~60–80 block trên mặt đảo, tổ quạ trên tàu ~20 block trên boong.
→ ĐÃ CHỐT (người dùng 2026-11-23): giữ thế giới cao 128, hạ cả Cõi Hư Không xuống ~24 block (dự kiến: bệ tới nơi y 24–25, cổng thoát
y 40, đỉnh cột y 52–79, cổng dịch chuyển y 51, rồng sinh ở y ~104; chốt số chính xác khi làm 11b) và giới hạn thành phố End ≤ y 125.
→ ĐÃ CHỐT khi làm 11b (2026-11-24): y game = y Minecraft − 24; bệ tới nơi y 24 (đứng y 25), cột đỉnh y 52–79, mặt đảo chính ~y 38 (bệ
cổng thoát ở đó); đáy đảo dồn lên y ≥ 1 (dải trượt đáy y 1–20). Chi tiết: DESIGN.md mục 11b.

#### 11p — Pha chế thuốc (người dùng chọn 2026-11-23: làm TRƯỚC 11a)

Số liệu (wiki: Brewing, Brewing Stand, Splash Potion, Lingering Potion; jar: 279 công thức data/minecraft/recipe/brewing — 108 thuốc uống,
108 thuốc ném, 63 thuốc đọng; texture item/potion.png + potion_overlay.png, splash_potion.png, lingering_potion.png, glass_bottle.png,
gui/container/brewing_stand.png, 40 icon mob_effect).
Đã có: giá ủ thuốc + vạc (block trang trí ở làng 8a, giá ủ sáng mức 1), chai thủy tinh, chai nước, thuốc kháng lửa uống / ném (10d1),
bột quỷ lửa, mụn cóc Vực Lửa, bụi đá phát sáng, mắt nhện, chân thỏ, nước mắt ma bay, cá nóc, kem magma, màng ma đêm, mạng nhện, thuốc
súng, mía; hiệu ứng: độc, chậm, yếu, đói, buồn nôn, cá heo, hấp thụ, hồi phục, kháng lửa, héo, phát sáng.

- Giá ủ thuốc dùng được: mở giao diện (texture jar gui/container/brewing_stand.png): 3 ô chai, 1 ô nguyên liệu, 1 ô nhiên liệu. Nhiên
  liệu bột quỷ lửa = 20 mẻ; mỗi mẻ 20 giây (400 tick); chỉ tốn nhiên liệu khi có chai hợp lệ + nguyên liệu; xong một mẻ thì mất 1 nguyên
  liệu, mỗi chai trong 3 ô đổi theo công thức (mỗi chai tính riêng). Server tính (như lò nung). Thanh tiến độ + bong bóng.
- Công thức: script `scripts/import-brewing.ts` đọc 279 công thức trong client.jar → bảng trong /shared (đầu vào: loại chai + thuốc; nguyên
  liệu; đầu ra). Bỏ công thức có nguyên liệu game chưa có (que gió — chưa có gió; mai rùa — LỰA CHỌN P1). Thuốc đọng (hơi thở rồng) nhập
  luôn nhưng chỉ dùng được từ 11c / 11e.
- Quy tắc (wiki): nước + mụn cóc → thuốc "ngượng" (awkward); nước + đá đỏ → thuốc nhạt (mundane); nước + bụi đá phát sáng → thuốc đặc (thick);
  nước + mắt nhện lên men → Yếu. Thuốc ngượng + nguyên liệu hiệu ứng: đường → Tốc độ, chân thỏ → Nhảy cao, lát dưa vàng → Hồi máu, mắt nhện
  → Độc, bột quỷ lửa → Sức mạnh, cà rốt vàng → Nhìn đêm, nước mắt ma bay → Hồi phục, cá nóc → Thở dưới nước, kem magma → Kháng lửa, màng ma
  đêm → Rơi chậm, đá → Nhiễm mọt, mạng nhện → Dệt, khối nhầy → Nhầy, (mai rùa → Bậc thầy rùa — P1). Đá đỏ kéo dài thời gian, bụi đá phát
  sáng tăng cấp (đổi lấy thời gian ngắn hơn), mắt nhện lên men đảo ngược (Tốc độ / Nhảy → Chậm; Hồi máu / Độc → Sát thương; Nhìn đêm → Tàng
  hình; bản kéo dài / tăng cấp giữ nguyên nếu hiệu ứng mới hỗ trợ; Tốc độ II / Nhảy II không đảo được). Thuốc súng → thuốc ném; hơi thở rồng
  (thuốc ném) → thuốc đọng.
- Thời lượng (wiki, thường / kéo dài / tăng cấp): Kháng lửa 3:00 / 8:00 / –; Hồi phục 0:45 / 1:30 / II 0:22 (hồi 1 máu mỗi 2.5 s, II mỗi
  1.25 s); Sức mạnh 3:00 / 8:00 / II 1:30 (+3 / +6 sát thương cận chiến); Tốc độ 3:00 / 8:00 / II 1:30 (+20% / +40%); Nhìn đêm 3:00 / 8:00;
  Tàng hình 3:00 / 8:00; Thở dưới nước 3:00 / 8:00; Nhảy cao 3:00 / 8:00 / II 1:30 (+50% / +150% độ cao nhảy); Rơi chậm 1:30 / 4:00 (không
  sát thương rơi); Độc 0:45 / 1:30 / II 0:21 (1 máu mỗi 1.25 s / 0.6 s, không dưới 1); Yếu 1:30 / 4:00 (−4); Chậm 1:30 / 4:00 / IV 0:20 (−15% /
  −60%); Hồi máu tức thì 4 / II 8; Sát thương tức thì 6 / II 12; Nhầy, Dệt, Nhiễm mọt 3:00; Bậc thầy rùa 0:20 / 0:40 / II 0:20 (P1).
  Hiệu ứng mới: Nhầy (chết thì sinh 2 khối nhầy vừa), Dệt (chết thì sinh 2–3 mạng nhện; đi qua mạng nhện nhanh gấp đôi), Nhiễm mọt (bị đánh
  10% sinh 1–2 mọt đá).
- Xác sống / bộ xương (undead): Hồi máu tức thì làm mất máu, Sát thương tức thì làm hồi máu; không bị Độc / Hồi phục.
- Uống: giữ chuột phải 1.6 giây, trả lại chai thủy tinh. Xô sữa xóa mọi hiệu ứng (đã có).
- Thuốc ném (wiki): ném như cầu tuyết (tốc độ đầu ~0.5 block/tick, chếch −20°, tầm ~8 block); vỡ khi chạm block / sinh vật; ảnh hưởng
  sinh vật trong hộp 8.25 × 8.25 × 4.25 và trong 4 block; trúng trực tiếp thì đủ; xa dần thì thời lượng giảm tuyến tính tới 0 ở 4 block
  (≤ 1 giây thì bỏ), thuốc tức thì giảm độ mạnh thay vì thời lượng; khoảng cách tính tới điểm gần nhất của hộp va chạm. Chai nước ném: dập lửa
  ô trúng + 4 ô ngang quanh, kẻ hư không / quỷ lửa mất 1 máu, dập lửa trên người.
- Hiển thị: icon chai tô màu theo hiệu ứng (potion_overlay), tên tiếng Việt "Thuốc Tốc độ", "Thuốc ném Hồi máu (kéo dài)"...; hạt màu
  quanh người đang có hiệu ứng; HUD hiện icon + thời gian (đã có từ 7b).
- Vạc: đổ xô nước vào thì đầy 3 mức; chai thủy tinh múc ra chai nước (1 mức); đổ chai nước vào thì thêm 1 mức.
- Nguyên liệu thêm: bụi đá đỏ (quặng đá đỏ trong hang, chỉ làm nguyên liệu / chế, KHÔNG có mạch điện — MECHANICS 14), mắt nhện lên men
  (mắt nhện + nấm nâu + đường), đường (mía), lát dưa vàng (lát dưa + 8 hạt vàng), cà rốt vàng (cà rốt + 8 hạt vàng; cũng là đồ ăn), khối
  nhầy (9 viên nhầy) — kiểm lại món nào đã có. Phù thủy: ném thuốc ném thật (thay "bình" hiện tại), rơi thêm đá đỏ / đường / chai.
- Giá ủ cũng là chỗ làm của dân làng mục sư (đã có ở 8a — chỉ kiểm lại).

NGHIỆM THU 11p
- Chế giá ủ (que quỷ lửa + 3 đá cuội), đặt xuống, mở ra thấy 3 ô chai + ô nguyên liệu + ô bột quỷ lửa; bỏ chai nước + mụn cóc + bột quỷ lửa
  → 20 giây ra thuốc ngượng; tiếp đường → Thuốc Tốc độ; đá đỏ → kéo dài 8:00; bụi đá phát sáng → Tốc độ II 1:30; mắt nhện lên men → Thuốc Chậm;
  thuốc súng → thuốc ném. 1 bột quỷ lửa đủ 20 mẻ.
- Uống từng loại thuốc: hiệu ứng đúng + icon và thời gian trên HUD; Hồi máu / Sát thương tức thì; Nhìn đêm thấy rõ trong hang; Tàng hình
  thì người khác không thấy mình (chỉ thấy giáp / đồ cầm); Thở dưới nước không mất bọt khí; Rơi chậm rơi chậm, không mất máu; Nhảy cao nhảy cao.
- Ném thuốc ném: đứng gần thì hiệu ứng lâu / mạnh hơn đứng xa; ném Hồi máu vào xác sống thì nó mất máu; chai nước ném dập lửa.
- Vạc: đổ xô nước, múc ra 3 chai nước. Phù thủy ném thuốc thật.

#### 11a — Mắt ender, pháo đài (stronghold), cổng Cõi Hư Không

- Mắt ender (jar): ngọc ender + bột quỷ lửa (không hình dạng). Ném (wiki): bay ~12 block về phía pháo đài gần nhất, xuyên block, vệt hạt
  tím; trỏ tới góc chunk (0, 0) của chunk chứa cầu thang xoắn khởi đầu (tâm cầu thang ở ô (4, 4) trong chunk); còn xa > 12 block thì bay
  chếch lên, gần hơn thì bay xuống (báo đang ở trên pháo đài). Sau 2–3 giây lơ lửng rồi 80% rơi thành vật phẩm, 20% vỡ. Chỉ hoạt động ở
  thế giới chính.
- Pháo đài (wiki, khớp jar concentric_rings count 128 / distance 32 / spread 3): 128 cái trên 8 vòng quanh gốc, các cái trong một vòng cách
  đều góc: vòng 1: 3 cái 1280–2816 block; vòng 2: 6 cái 4352–5888; vòng 3: 10 cái 7424–8960; vòng 4: 15 cái 10496–12032; vòng 5: 21 cái
  13568–15104; vòng 6: 28 cái 16640–18176; vòng 7: 36 cái 19712–21248; vòng 8: 9 cái 22784–24320 (góc ~36°). Phần nhô trên mực nước biển
  bị thay bằng không khí. Nằm dưới đất, có thể bị hang cắt ngang (trừ phòng cổng và hành lang lấp — luôn đủ tường).
- Cấu trúc (wiki): bắt đầu bằng cầu thang xoắn khởi đầu → ngã năm; các phòng nối ngẫu nhiên, tối đa ~50 phòng tính từ phòng đầu, bán kính
  ngang ~112 block; không sinh được phòng cổng thì sinh lại. Các mảnh:
  hành lang thẳng (5 block, mỗi bên 50% có lối rẽ, 0–4 đuốc 10% mỗi cái) · rẽ trái / phải · cầu thang xoắn (0–5) · cầu thang thẳng (0–5) ·
  ngã năm (0–4 + 1 ở khởi đầu; 2 lối luôn có, lối trên hướng +x/+z 2/3, ba lối còn lại 1/2) · nhà tù (0–5; 2 buồng song sắt, cửa sắt) ·
  hành lang có rương (0–4; rương trên bệ) · phòng lớn (0–6; 4 kiểu: trống, đài phun nước, cột đá gạch có đuốc, kho 2 tầng ván gỗ có thang +
  rương) · thư viện (0–2, không trong 4 phòng đầu; lớn 2 tầng 2 rương / nhỏ 1 rương; giá sách, hàng rào gỗ, thang; mạng nhện 7% mỗi ô
  không khí ≤ 4 block trên sàn) · phòng cổng (đúng 1, không trong 5 phòng đầu) · hành lang lấp (tường đá gạch thường, nối chỗ phòng sinh hỏng).
  Đá gạch: thường 45%, rêu 30%, nứt 20%, nhiễm mọt 5%. Cửa giữa các phòng: lối trống (gấp đôi), song sắt, cửa gỗ, cửa sắt + nút đá;
  phòng cổng luôn là song sắt.
- Phòng cổng (wiki): 12 khung cổng End (hình vuông 5×5 bỏ 4 góc) treo trên hồ dung nham, cầu thang đá gạch lên, lồng sinh mọt đá trên
  đầu cầu thang. Mỗi khung có sẵn mắt 10% (trung bình 1.2 mắt). Đặt mắt vào khung (chuột phải); đủ 12 thì 3×3 giữa thành cổng End (phá
  mọi block ở đó kể cả đá nền), tiếng vang khắp thế giới. Khung không phá được khi chơi thường.
- Rương (jar): stronghold_corridor (hành lang có rương), stronghold_crossing (phòng kho), stronghold_library (thư viện) — đổi món chưa có
  trong game (giáp ngựa, sách phù phép... dùng món đã có; bỏ món chưa có).
- Bước vào cổng End: sang Cõi Hư Không NGAY (không chờ như cổng Vực Lửa). 11a chưa có Cõi Hư Không → báo "Cõi Hư Không chưa mở"
  (người dùng chọn làm tách 11a / 11b).
- /locate stronghold. Block / đồ mới: mắt ender, khung cổng End (có / không mắt — texture jar end_portal_frame_*), cổng End, đá gạch
  rêu / nứt / nhiễm mọt + mọt đá (nếu chưa có), giá sách (nếu chưa có), mạng nhện (nếu chưa có), lồng sinh mọt.

NGHIỆM THU 11a
- Chế mắt ender; ném lên thì bay chếch lên về một hướng; đi theo vài lần thì mắt bay xuống (đang ở trên pháo đài); đôi khi mắt vỡ.
- /locate stronghold: pháo đài gần nhất cách gốc ~1300–2800 block; dưới đất có cầu thang xoắn, hành lang đá gạch (rêu / nứt), ngã năm,
  nhà tù, phòng lớn (đài phun / cột / kho), thư viện có mạng nhện, rương có đồ; vắt qua nhiều chunk vẫn liền.
- Phòng cổng: 12 khung quanh hồ dung nham, lồng sinh mọt đá; đặt đủ 12 mắt thì cổng sáng; thiếu một mắt thì không. Đào đá gạch nhiễm
  mọt thì có mọt đá chui ra.

#### 11b — Cõi Hư Không: địa hình, bầu trời, luật cõi

- Cõi thứ ba DIM.END chạy song song trên server, seed riêng (băm seed thế giới + muối, như Vực Lửa), lưu riêng.
- Tới nơi (wiki + jar end_platform): bệ obsidian 5×5×1 tâm (100, 48, 0), người đứng ở (100, 49, 0) quay mặt về hướng tây; 3 lớp không
  khí phía trên được dọn (block ở đó rơi thành vật phẩm). Mỗi lần vào qua cổng End đều xây lại bệ (vào qua cổng dịch chuyển thì không).
- Bầu trời / ánh sáng (jar + wiki): không ngày đêm, không thời tiết; trời đen phủ hoa văn environment/end_sky.png; sương mù #181318;
  ánh sáng nền 0.25 (đều khắp nơi, không có bóng như ánh nắng); thỉnh thoảng trời lóe tím (end flash — jar environment/celestial/
  end_flash.png) và có ánh sáng trời trong lúc lóe.
- Luật (jar + wiki): giường không ngủ được, không đặt điểm hồi sinh, dùng thì nổ mạnh hơn TNT 25% và gây cháy; mỏ neo hồi sinh cũng nổ;
  la bàn / đồng hồ quay loạn (la bàn đá nam châm vẫn chạy); mắt ender không ném được; cổng Vực Lửa không châm được; lửa trên đá nền cháy
  mãi. Quái chỉ sinh kẻ hư không (mọi biome: enderman count 4 weight 10), không có động vật.
- Khoảng không: rơi thấp hơn đáy thế giới thì mất máu tới chết; đồ rơi vào khoảng không mất (ngưỡng y chốt khi làm).
- Địa hình (wiki + jar density_function end/islands, sloped_cheese): đảo chính đá End hình thiên thạch quanh gốc; cách ~1000 block là
  quần đảo vô tận: đảo lớn (cỡ đảo chính, rộng 100 tới vài trăm block, khoảng cách giữa các đảo ném ngọc ender qua được) và đảo nhỏ mỏng.
  Có hố xói mòn (erosion) trên đảo. Biome (jar): the_end (đảo chính), end_highlands (giữa đảo lớn: cây chorus 0–4 mỗi chunk, cổng về hiếm
  1/700 chunk), end_midlands (sườn), end_barrens (rìa), small_end_islands (đảo nhỏ lơ lửng y 55–70, 1/14 chunk, 1–2 đảo).
- 10 cột obsidian (wiki, vị trí cố định không theo seed, tâm cột): (−42, −1), (−34, −25), (−34, 24), (−13, −40), (−13, 39), (12, −40),
  (12, 39), (33, −25), (33, 24), (42, 0); gán ngẫu nhiên 10 kiểu: bán kính 3 đỉnh y 76 / 3 có lồng y 79 / 3 có lồng y 82 / 4 y 85 / 4 y 88 /
  4 y 91 / 5 y 94 / 5 y 97 / 5 y 100 / 6 y 103; hình trụ, chân tới y 0 (xuyên đảo). Lồng: 73 song sắt quanh tinh thể. Đỉnh: 1 đá nền + lửa
  (tinh thể ở 11c). (Độ cao hạ theo mục chiều cao ở trên.)
- Bệ cổng thoát (jar end_podium_inactive; wiki: ở (0, 64, 0)): khung đá nền chưa có cổng; đỉnh cột giữa có 4 đuốc tường.
- Cây chorus (wiki + jar chorus_plant; texture chorus_plant / chorus_flower / chorus_flower_dead): chỉ mọc trên đá End; cây cao 10–15
  (tối đa 22); cứng 0.4, rìu đào nhanh nhất; phá một khúc thì phần phía trên đổ; mỗi khúc rơi 0–1 quả chorus. Luật đỡ: khúc có khúc khác
  cạnh ngang thì cần ít nhất một ô trên / dưới là không khí; khúc cần ô dưới là chorus / đá End, hoặc cạnh ngang là chorus đứng trên chorus /
  đá End. Hoa chorus mọc tiếp thành cây (trồng lại được trên đá End).
- Quả chorus: ăn thì dịch chuyển ngẫu nhiên tới chỗ an toàn gần đó (≤ 8 block ngang), chờ 1 giây mới ăn tiếp (số đói / no lấy theo
  MECHANICS khi làm); nung ra quả chorus nổ.
- Block / đồ: đá End, gạch đá End (2×2 đá End → 4), cây / hoa chorus, quả chorus, quả chorus nổ.
- Rời Cõi Hư Không ở 11b: chỉ bằng cách chết (như game gốc khi chưa hạ rồng) hoặc /tp của quản trị viên. Chết hồi sinh ở thế giới chính;
  thoát game ở Cõi Hư Không thì vào lại vẫn ở đó.

NGHIỆM THU 11b
- Bước vào cổng End → đứng trên bệ obsidian quay mặt về phía đảo chính; thấy các cột obsidian cao (2 cột có lồng), bầu trời đen hoa văn,
  thỉnh thoảng trời lóe tím; không ngày đêm, không mưa.
- Rơi khỏi đảo → mất máu tới chết, hồi sinh ở thế giới chính, đồ rơi vào khoảng không mất.
- Kẻ hư không đông, không có động vật; dùng giường thì nổ; la bàn quay loạn; mắt ender không ném được.
- /tp ra ~1000+ block thấy quần đảo, rừng cây chorus tím trên đảo lớn; chặt khúc dưới thì cây đổ, rơi quả chorus; ăn thì dịch chuyển ngắn;
  nung ra quả chorus nổ; trồng hoa chorus trên đá End thì mọc cây.
- Khởi động lại server không mất gì ở cả ba cõi; người ở cõi khác không thấy nhau.

#### 11c — Rồng hư không, tinh thể, cổng thoát, cổng dịch chuyển

> GHI CHÚ 2026-11-24 (người dùng chốt khi bắt đầu 11c): TÁCH làm hai phần — **11c1**: tinh thể + rồng (bay, đánh, hồi máu, thanh máu, cầu
> lửa, đậu phun hơi thở) + rồng chết / XP / cổng thoát / trứng; **11c2**: cổng dịch chuyển (20 vị trí), cổng đôi ở quần đảo, cổng về tự nhiên,
> gọi lại rồng bằng 4 tinh thể. Lồng song sắt ở 2 cột: GIỮ như game gốc (tên không xuyên, phải lên phá lồng). Trứng rồng: bấm = dịch chuyển
> như gốc; Shift + bấm = nhặt vào túi (game chưa có pít-tông). Thế giới đã vào Cõi Hư Không trước bản này: lần tới có người vào thì rồng
> sinh + tinh thể lên 10 cột như lần đầu vào ở game gốc. Sát thương đám hơi theo jar: hơi thở 6 máu (Sát thương tức thời I), đám cầu lửa
> 12 máu (cấp II) mỗi giây — số "3 / 6" ở dưới là tim.

- Rồng (wiki; skin jar entity/enderdragon/dragon.png, dragon_eyes.png, dragon_exploding.png; mô hình tự dựng: đầu, cổ, thân, 2 cánh vỗ,
  đuôi; vùng nhận đòn: đầu, cổ, thân, 2 cánh, 3 khúc đuôi): máu 200; hộp va chạm rộng 16, cao 8. Sinh 1 giây sau khi có người vào cõi lần
  đầu (cùng khung cổng thoát). Thanh máu trùm tím + sương / viền tối cho mọi người trong 192 block quanh (0, 128, 0).
- Sát thương rồng gây ra (Thường): húc đầu 10, cánh 5 + hất tung (có thể văng khỏi đảo); không hất trong 0.5 giây sau khi rồng bị đánh.
  Rồng bay xuyên và phá gần hết block (không phá: đá End, obsidian, đá nền, song sắt, lửa, khung / cổng End, cổng dịch chuyển, đá vỏ chai
  khóc, mỏ neo hồi sinh); block bị phá không rơi đồ (rương thì rơi đồ bên trong).
- Rồng nhận sát thương: chỉ từ người chơi và vụ nổ; miễn lửa, rơi, đuối, độc, khoảng không, hiệu ứng (trừ Sát thương tức thời của người
  chơi). Đánh không trúng đầu thì sát thương = gốc / 4 + min(1, gốc) (≈ máu thật 800); trúng đầu thì bỏ giảm này cho mọi đòn lúc đó.
  Không chí mạng. Đang đậu: miễn tên và đinh ba ném (tên bật ra, bốc cháy).
- 4 trạng thái (wiki):
  · Canh giữ: bay vòng quanh các cột (vòng ngoài nếu còn tinh thể, vòng trong nếu hết); mất một tinh thể thì mất máu và dễ đổi trạng thái.
  · Nhắm: cách mục tiêu < 10 hoặc > 150 block thì chọn mục tiêu mới; bị đánh thì quay đầu chọn hướng khác.
  · Lao bắn: khi một tinh thể bị phá → bay về phía người chơi, trong 64 block thì bắn cầu lửa rồng; xong quay về canh giữ.
  · Đậu: hết vòng bay, xác suất 1 / (3 + số tinh thể còn) (≈ 7.7% → 33%) bay tới bệ cổng thoát, đáp lên ô cao nhất cột (0, 0). Sau 1.25 giây
    nếu có người trong 20 block quanh bệ → gầm và phun hơi thở 3 giây (đĩa hơi tím cao 1, rộng 5–6, vùng gây sát thương 3–4 block giữa,
    3 máu mỗi giây). Không có người gần bệ trong 5 giây → húc người gần nhất trong 150 block. Phun 4 lần, không thấy ai trong 150 block,
    hoặc bị đánh dồn > 50 máu khi đang đậu → cất cánh, về canh giữ.
- Cầu lửa rồng (wiki): 1 quả mỗi tinh thể bị phá + bắn định kỳ; không đánh bật được, chạm không gây sát thương mà để lại đám hơi tím trên
  mặt đất (6 máu mỗi giây, bỏ qua giáp, bị giảm bởi phù phép Bảo vệ), đám hơi to dần rồi tan.
- Tinh thể ender (wiki; texture jar entity/end_crystal/*): mỗi cột 1 cái trên đá nền + lửa; hồi máu rồng 1 máu mỗi 0.5 giây nếu rồng trong
  hộp 32 block quanh tinh thể (tinh thể gần nhất; tia trắng nối, block không chặn); bị đánh / bắn (kể cả đòn 0 sát thương) thì nổ sức 6
  (không gây cháy, khiên đỡ được, không phá block ngay dưới), rồng đang được hồi từ nó mất 10 máu; bị vụ nổ khác chạm thì biến mất không nổ.
  Chế (jar): 7 kính + mắt ender + nước mắt ma bay; đặt được trên obsidian / đá nền (2 ô trên trống); đặt ở Cõi Hư Không thì sinh lửa.
  Hình: khối kính ngoài cạnh 1, khối kính trong 0.875, lõi tím ~0.67, nhấp nhô và xoay.
- Rồng chết (wiki): bay về ô cao nhất cột (0, 0), bay lên chậm, tia sáng tỏa ra, tan biến trong 10 giây; từ giây 7.7 rơi XP (12000 lần đầu,
  500 các lần sau); giây 10: bệ thành cổng thoát (jar end_podium_active), trứng rồng trên đỉnh cột giữa (chỉ lần đầu), một cổng dịch chuyển.
- Gọi lại rồng (wiki): đặt 4 tinh thể lên giữa 4 cạnh bệ cổng thoát → tinh thể chiếu tia lần lượt tới đỉnh từng cột theo chiều kim đồng
  hồ, mỗi cột dựng lại (obsidian, song sắt, tinh thể; xóa block người chơi đặt trong 10 block quanh đỉnh; nổ ở đỉnh); xong tia hướng về
  (0, 128, 0), rồng sinh ra, 4 tinh thể nổ. Tổng 30.2 giây; phá 1 trong 4 tinh thể trước khi xong thì hủy. Trứng còn trên bệ thì biến mất.
- Cổng thoát: bước vào → về điểm hồi sinh ở thế giới chính (hoặc điểm hồi sinh thế giới). Không có màn hình kết thúc / bài thơ
  (người dùng chọn 2026-11-23).
- Cổng dịch chuyển (wiki; texture jar entity/end_portal/end_gateway_beam.png): 20 vị trí cố định trên vòng bán kính 96, y 75:
  x = ⌊96·cos(πk/10)⌋, z = ⌊96·sin(πk/10)⌋ (k = 1..20), thứ tự mở theo seed; mỗi lần hạ rồng mở thêm 1 (tối đa 20). Khối cổng nằm trong
  khung 12 đá nền (khe cao 1 → vào bằng ngọc ender, bơi, bò, hoặc bay cánh). Tia tím 10 giây khi sinh, 2 giây khi có người đi qua, tự lóe
  mỗi 2 phút.
  Lần đầu đi qua một cổng ở đảo chính → tạo cổng đôi ở quần đảo: kẻ đường từ gốc qua cổng dài 1024 block; chunk cuối đường có block cao hơn
  y 15 thì rút 16 block một (tới tối thiểu 768), không có thì kéo dài 16 block một (tới tối đa 1280); trong chunk tìm đá End ≥ y 30 có 2 ô
  trống phía trên, không có thì tạo đảo nhỏ ở y 75; chuyển tới block cao nhất trong ±16, cổng đặt cao hơn 10 block. Cổng đôi dẫn về cổng ở đảo
  chính. Chỗ đáp: tìm block đặc gần nhất trong 11×11 quanh cổng từ trên xuống, không có thì đáp 2 block trên cổng.
- Cổng về tự nhiên (jar end_gateway_return 1/700 chunk ở end_highlands, đích (100, 50, 0)): đưa về bệ obsidian (không xây lại bệ).
- Trứng rồng: bấm vào thì dịch chuyển ngẫu nhiên gần đó (chốt cách lấy đơn giản khi làm). Lệnh /summon ender_dragon (quản trị viên).

NGHIỆM THU 11c
- Lần đầu vào Cõi Hư Không có rồng bay vòng, thanh máu trùm; tinh thể trên cột chiếu tia hồi máu; bắn / đánh tinh thể thì nổ, rồng mất máu
  và lao tới bắn cầu lửa; 2 cột có lồng phải phá song sắt.
- Rồng húc / quạt cánh hất người, cầu lửa để lại đám hơi tím gây sát thương; thỉnh thoảng đáp xuống bệ phun hơi thở; đánh đầu đau hơn
  thân; bắn tên lúc rồng đậu thì tên bật ra; đánh dồn lúc đậu thì rồng bay lên.
- Hạ rồng: rồng bay lên tan biến, rơi rất nhiều XP, bệ cổng thoát sáng, trứng rồng trên đỉnh, một cổng dịch chuyển ở rìa đảo; đi vào cổng
  thoát về thế giới chính.
- Ném ngọc ender vào cổng dịch chuyển → sang quần đảo ngoài (~1000 block), bên đó có cổng về; 4 tinh thể trên bệ gọi lại rồng (cột dựng lại).

#### 11d — Thành phố End, tàu End, sò hư không, cánh bay

Nhập các mảnh công trình và texture từ `client.jar` người dùng cung cấp. Ghép mảnh theo seed của Voxel Survival. Thông số triển khai nằm trong DESIGN.md mục 11d.
> GHI CHÚ 2026-11-27 (người dùng chọn sau khi rà soát): bố cục ghép lại theo đúng thuật toán `EndCityPieces` trong `client.jar` (đệ quy nhà → tháp →
> cầu có bậc → nhà phụ / tháp lớn / tàu, sâu ≤ 8). Bản lưu Cõi Hư Không cũ chuyển một lần như 8h1 / 8h4: trong vùng thành phố cũ + mới lấy
> theo bộ sinh mới, giữ khối chứa còn đồ; ngoài vùng giữ nguyên ô đã sửa (`server/src/regenEndCity.ts`, END_WORLDGEN_VERSION 14 + 0x400).

- Thành phố End (jar structure_set end_cities: random_spread spacing 20 chunk, separation 11, salt 10387313; chỉ biome has_structure/
  end_city; wiki: theo lưới ô 20 chunk, ở đảo lớn vùng midlands / highlands, chỗ phẳng). Nhập 20 mẫu jar (structure/end_city: base_floor,
  base_roof, second_floor_1/2, second_roof, third_floor_1/2, third_roof, tower_base / piece / floor / top, fat_tower_base / middle / top,
  bridge_piece / end / gentle_stairs / steep_stairs, ship). Cách nối (wiki): tầng nền 3 tầng (tầng trên rộng hơn) → tháp nhỏ (rỗng, cầu thang
  xoắn tấm purpur) / tháp lớn (cầu thang xoắn đôi tấm purpur + que End); mỗi hướng của mỗi tháp 50% có cầu; mỗi cầu 12.5% có tàu (tối đa
  1 tàu / thành phố); phòng cờ (cờ tím treo ngoài, sò trên trần), phòng trống, phòng lớn có bậc nhảy, phòng kho (2 rương hoặc rương + rương
  ender). Ánh sáng chỉ từ que End. Giới hạn độ sâu đệ quy + số tầng theo mục chiều cao ở đầu Giai đoạn 11 (≤ y 125). Dùng lại công cụ đọc .nbt + đổi block của 7e.
- Tàu End (wiki): treo trước cuối một cây cầu, đuôi tàu quay về thành phố; boong chính, cột buồm có thang lên tổ quạ (~20 block), đầu rồng
  ở mũi tàu; lâu đuôi có giá ủ thuốc với 2 bình thuốc Hồi máu; khoang kho báu (sàn obsidian, 4 cửa sổ) có 2 rương + cánh bay trong khung
  vật phẩm; 3 sò hư không (boong, sau đuôi, khoang kho báu).
- Rương (jar end_city_treasure + wiki số lượng): 2–6 lượt — thỏi vàng 2–7 (15), thỏi sắt 4–8 (10), hạt củ dền 1–10 (5), kim cương 2–7 (5),
  yên (3), cúp / xẻng / kiếm / mũ / áo / quần / giày sắt có phù phép (3 mỗi món), cúp / xẻng / kiếm / giáp kim cương có phù phép (3 mỗi món),
  ngọc lục bảo 2–6 (2), giáp ngựa đồng / sắt / vàng / kim cương (1 mỗi món); giáo kim cương (game chưa có — bỏ); thêm 1 lượt khuôn trang trí
  giáp "spire" 1/15 (game chưa có trang trí giáp — bỏ).
- Sò hư không (wiki; skin jar entity/shulker/shulker*.png 16 màu, spark.png là đạn): máu 30; bám mặt đặc của block, không tự di chuyển; thỉnh
  thoảng hé vỏ 1–3 giây; người trong ~16 block thì mở hẳn và bắn đạn đuổi (bay theo trục X / Y / Z, vệt hạt trắng) mỗi 1–5.5 giây: trúng thì
  4 sát thương + Bay lên 10 giây (không tác dụng dưới nước / khi cưỡi); đạn bị đánh / bắn tên / khiên thì vỡ, chạm block thì vỡ. Vỏ đóng:
  giáp 20 và tên bật ra. Dưới nửa máu: mỗi lần bị đánh 20% dịch chuyển (5 lần thử trong khối 17×17×17, cần ô trống bám được và mở vỏ được).
  Bị đánh thì sò khác trong hộp 32×20×32 cùng nhắm kẻ đánh. Bị đạn sò trúng khi đang mở vỏ (và còn > nửa máu, dịch chuyển được) thì có
  thể nhân bản (100% − 20% mỗi sò khác trong 8 block). Không cháy vì lửa / dung nham. Không tự sinh lại. Rơi vỏ sò 50% (jar: +6.25% mỗi
  cấp cướp đoạt), 5 XP.
- Block / đồ: khối purpur, cột purpur, bậc / tấm purpur (quả chorus nổ → purpur), que End (que quỷ lửa + quả chorus nổ, phát sáng), hộp sò
  (2 vỏ sò + rương; 27 ô; phá ra giữ nguyên đồ bên trong; nhuộm 16 màu — texture jar, giao diện gui/container/shulker_box.png), đầu rồng
  (đội / đặt), kính tím (nếu chưa có), cờ tím (nếu có cờ), khung vật phẩm, giá ủ thuốc (có từ 11p; 2 bình Thuốc Hồi máu), rương ender
  (nếu chưa có), pháo hoa tên lửa.
- Cánh bay (wiki; jar item/elytra.png, elytra_broken.png, entity/equipment/wings/elytra.png): mặc ở ô áo; đang ở trên không nhấn nhảy thì
  xòe cánh lượn; hướng nhìn điều khiển hướng và góc; chúi xuống thì nhanh, ngóc lên thì chậm; ngoặt gắt mất tốc độ. Số: tốc độ tối thiểu
  ~7.2 block/giây (ngóc 30°), mất độ cao chậm nhất ~1.5 block/giây (ngóc 12–15°), nhìn ngang đi ~10 block mỗi 1 block độ cao; ngóc > 30° thì
  thất tốc, ~60° là rơi gây sát thương. Đâm tường: sát thương = 10 × (độ giảm vận tốc ngang, block/tick) − 3 (đâm trần không sao); đáp dốc
  > ~50° bị sát thương rơi. Khi lượn: hộp va chạm 0.6 khối ở chân. Chạm thang thì thôi lượn. Độ bền 432, mòn 1 mỗi giây lượn, còn 1 thì
  ngừng hoạt động (ảnh rách), không bao giờ vỡ hẳn; sửa ở đe bằng màng ma đêm (mỗi cái +108 = 25%) hoặc gộp 2 cánh. Phù phép (đe):
  Bền vững, Sửa chữa, Lời nguyền. Pháo hoa khi đang lượn: đẩy theo hướng nhìn 33.5 block/giây trong thời gian bay của pháo hoa, không tốn
  độ bền. CÓ pháo hoa (người dùng chọn 2026-11-23): pháo hoa tên lửa đơn giản — 1 giấy + 1–3 thuốc súng → 3 pháo hoa thời gian bay 1–3
  (không ngôi sao / hoa văn, nổ không sát thương); dùng trên đất thì bắn lên trời nổ hạt màu; dùng khi đang lượn thì đẩy.
- `/locate end_city`. Bản đồ `M` có nhãn thành phố, tàu và cổng End, hiện tọa độ và cho quản trị viên dịch chuyển tới khi đang ở cùng cõi.

NGHIỆM THU 11d
- /locate end_city tới thành phố purpur nhiều tháp, cầu nối, que End phát sáng, rương có đồ; một số có tàu treo với cánh bay trong khung,
  đầu rồng ở mũi, giá ủ thuốc ở lâu đuôi.
- Bản đồ `M` tìm thấy thành phố, tàu End và cổng. Nhấp đúp điểm tàu khi đang ở End tới được boong.
- Sò hư không bám tường, hé vỏ, bắn đạn bay vòng theo người; trúng thì bay lên 10 giây; đánh khi vỏ đóng gần như không mất máu, tên bật ra;
  dưới nửa máu hay dịch chuyển đi; rơi vỏ sò.
- Chế khối / cột / bậc / tấm purpur, que End, hộp sò (phá ra không mất đồ bên trong, nhuộm màu được).
- Mặc cánh bay, nhảy từ trên cao, nhấn Space thì lượn; nhìn xuống thì nhanh, nhìn lên thì chậm rồi thất tốc; đâm tường khi bay nhanh thì
  mất máu; cánh mòn 1 mỗi giây, còn 1 thì không lượn được; sửa bằng màng ma đêm ở đe.

#### 11e — Hơi thở rồng, thuốc đọng, tên tẩm thuốc, mọt hư không từ ngọc ender

(Người dùng chọn 2026-11-23: làm hệ thống thuốc trước (11p) và làm đủ phần này — không còn tùy chọn.)
- Hơi thở rồng (wiki): chai thủy tinh múc trong đám hơi tím của rồng (hơi thở khi đậu / đám cầu lửa) → bình hơi thở rồng; mỗi chai lấy đi
  1 ô của vùng gây sát thương. Ủ với thuốc ném → thuốc đọng (công thức jar, đã nhập ở 11p).
- Thuốc đọng (wiki): ném như thuốc ném; vỡ xong 1 giây mới tạo đám mây hạt màu bán kính 3, nhỏ dần về 0 trong 30 giây; ai đi vào (sau giây
  đầu) thì nhận hiệu ứng = 1/4 thời lượng thuốc uống (thuốc tức thì: 1/2 độ mạnh), mỗi lần như vậy đám mây nhỏ đi 0.5 block (bớt 5 giây);
  đứng trong mây có thể nhận lặp lại. Chai nước đọng: dập lửa, kẻ hư không / quỷ lửa mất 1 máu, không tạo mây.
- Tên tẩm thuốc: 8 mũi tên + 1 thuốc đọng → 8 tên tẩm (hiệu ứng 1/8 thời lượng thuốc uống — kiểm lại wiki Tipped Arrow khi làm); bắn trúng
  thì gây hiệu ứng (texture jar item/tipped_arrow_base / head tô màu).
- Ném ngọc ender có tỉ lệ sinh mọt hư không — làm nếu chưa có (lấy số ở wiki Ender Pearl khi làm).

NGHIỆM THU 11e
- Đứng trong đám hơi tím của rồng, dùng chai thủy tinh múc được bình hơi thở rồng; ủ với thuốc ném ra thuốc đọng.
- Ném thuốc đọng: đám mây màu trên mặt đất, đi vào thì có hiệu ứng (ngắn hơn uống), mây nhỏ dần rồi tan; thuốc đọng Hồi máu đứng trong
  mây hồi nhiều lần.
- Chế tên tẩm thuốc, bắn trúng sinh vật thì nó có hiệu ứng.

LỰA CHỌN đã chốt (người dùng, 2026-11-23):
1. Chiều cao: giữ thế giới cao 128, hạ cả Cõi Hư Không xuống (mục chiều cao ở đầu Giai đoạn 11).
2. Thuốc: làm hệ thống pha chế đầy đủ TRƯỚC (11p); hơi thở rồng + thuốc đọng + tên tẩm ở 11e.
3. Cánh bay: có pháo hoa tên lửa để đẩy khi lượn.
4. Hạ rồng lần đầu / đi cổng thoát: KHÔNG có màn hình kết thúc.
5. Thứ tự: 11a và 11b làm tách.
6. Rồng: cơ chế đầy đủ như game gốc (4 trạng thái, hơi thở, tinh thể hồi máu, giảm sát thương trừ đầu, gọi lại bằng 4 tinh thể).

LỰA CHỌN còn mở (hỏi khi bắt đầu 11p):
P1. Mai rùa / Thuốc Bậc thầy rùa: game chưa có rùa → ★ bỏ thuốc Bậc thầy rùa tới khi có rùa (bãi biển, trứng rùa, mai rùa) — hay làm rùa
    trong 11p.
P2. Thuốc Gió (que gió): game chưa có gió (breeze, phòng thử thách 8g) → ★ bỏ.

---

### Giai đoạn 12 — Mạch đá đỏ (redstone) (người dùng yêu cầu lên kế hoạch 2026-11-26)

> GHI CHÚ 2026-11-26: người dùng yêu cầu triển khai mạch đá đỏ và đã chốt cả sáu đề xuất R1–R6.
> Chia 12a → 12b → 12c → 12d → 12e (12f tùy chọn), mỗi phần người dùng test xong mới làm phần sau.
> Nguồn số liệu: (wiki) = minecraft.wiki bản Java (Redstone circuits, Redstone mechanics, Redstone Dust / Torch / Repeater /
> Comparator, Piston, Observer — đọc 2026-11-26); (tk) = hiểu biết về bản Java, KIỂM LẠI ở trang wiki của món đó khi làm.
> Thay MECHANICS mục 14 ("không làm mạch điện") — luật chi tiết ở MECHANICS mục 18.

Đã có trong game (không làm lại): quặng đá đỏ + bụi đá đỏ (11p, chỉ làm nguyên liệu), nút đá / gỗ, cần gạt, tấm áp lực đá / gỗ,
cửa sắt, cửa sập sắt (8h), TNT + châm ngòi (7b), vụ nổ (MECHANICS 16), khối nhầy + viên nhầy (11p), thạch anh Vực Lửa (10), khối đá
phát sáng, kiện rơm, cung, cầu lửa, xô nước / dung nham, thuốc ném, kéo; rương / lò / giá ủ / vạc / mỏ neo hồi sinh / khung vật phẩm /
thùng ủ phân / hộp sò (đọc được bằng bộ so sánh), cảm biến sculk (8h2), đường ray (chỉ trang trí ở hầm mỏ). Chưa có: cửa sập gỗ, cổng
rào, xe goòng, khối nhạc, bánh kem, máy hát, đồng / cột thu lôi, mọi món dưới đây.

Hiện trạng code cần thay: cửa sắt mở theo "nút / cần gạt / tấm đang bật trong bán kính 2 ô" (`shared/src/decor.ts` `refreshIronDoors`,
`SWITCHES.POWER_RANGE` ở `decorConstants.ts`), gọi rải rác ở `server/src/ticker.ts` và `shared/src/blockRules.ts`; bẫy TNT kim tự tháp
sa mạc dùng móc riêng `ticker.onPlate → explosions.trap` (7e, `server/src/realm.ts`). 12a thay cả hai bằng mạch thật (LỰA CHỌN R1) và
kiểm lại cửa sắt + nút đá ở pháo đài (11a, `strongholdPaint.ts` / `strongholdRooms.ts`) vẫn mở được.

#### Kiến trúc chung (làm ở 12a, dùng cho cả Giai đoạn 12)

- Server tính toàn bộ (server là nguồn sự thật); client chỉ vẽ theo id + meta nhận được. Mỗi cõi (realm) một bộ máy đá đỏ riêng.
- Code: `/shared/src/redstone/` (bảng thành phần, luật cấp điện, hàm tính dây — dùng chung cho công cụ thử), `/server/src/redstone/`
  (hàng đợi hẹn giờ, lan truyền cập nhật, nối vào `ticker.ts`). Mọi con số ở `/shared/src/redstoneConstants.ts`. File < 300 dòng.
- Thời gian: server chạy 20 tick/giây = đúng "tick game" của Minecraft; 1 tick đá đỏ = 2 tick game = 0.1 giây (wiki).
- Mức tín hiệu 0–15 (wiki); cơ cấu chỉ cần > 0, mức không đổi cách nó chạy. Cấp mạnh / yếu: khối đặc dẫn điện (khối đục đủ ô) được cấp
  MẠNH bởi đuốc / bộ lặp / bộ so sánh / nguồn gắn vào nó → cấp tiếp cho dây kề; chỉ bị dây cấp thì là cấp YẾU (không cấp tiếp cho dây,
  vẫn bật cơ cấu kề). Khối không dẫn: kính, lá, bậc, tấm, khối đá đỏ, quan sát viên, pít-tông (wiki).
- Dây (bụi đá đỏ): giảm 1 mỗi ô, tối đa 15 ô từ nguồn; cấp vào khối không giảm. Tính lại theo cả "mạng dây" một lượt (gom mạng dây nối
  nhau, lấy nguồn ngoài, lan BFS giảm dần, chỉ ghi ô đổi mức, rồi báo cơ cấu kề MỘT lần) — không đệ quy từng ô như bản gốc để tránh bão
  cập nhật. Kết quả mức điện như bản gốc; thứ tự cập nhật trong cùng tick là xác định (không theo vị trí như Java) — mạch dựa vào thứ tự
  cập nhật riêng của Java (một số mạch zero-tick) có thể chạy khác; gặp thì ghi lại.
- Cập nhật khối: đặt / phá / đổi trạng thái thành phần thì báo các ô kề (dây, đuốc: tới 2 ô theo khoảng cách taxicab — wiki); hàng đợi
  hẹn giờ theo tick có độ ưu tiên (bộ lặp trỏ vào bộ lặp / bộ so sánh đi trước — (tk)).
- Lưu: trạng thái nằm trong id + meta của block nên tự lưu. Hẹn giờ đang chờ KHÔNG lưu: chunk vừa tải thì quét các thành phần đá đỏ
  trong chunk và tính lại (như `releaseSwitches` hiện tại). Không đổi định dạng file lưu.
- Chunk chưa tải coi như không có điện; mạch chỉ chạy ở chunk đang được giữ quanh người chơi (như trồng trọt).
- Hiệu năng / mạng: thay đổi block đã gom theo tick (`server/src/sync.ts`). Giới hạn số cập nhật đá đỏ mỗi tick mỗi cõi — LỰA CHỌN R6.
  Client: đổi mức điện của dây / đuốc / bộ lặp không được dựng lại cả chunk mỗi 0.1 giây — vẽ các khối đá đỏ vào lưới riêng nhỏ của
  chunk (dựng lại rẻ) hoặc gộp dựng lại tối đa vài lần mỗi giây; đuốc đá đỏ / đèn dùng id riêng cho bản sáng / tắt (ánh sáng theo id).
- Meta 8 bit (id block 2 byte từ 11a). Dự kiến: dây bit 0–3 mức điện (hình nối tính từ ô kề lúc vẽ, như tấm kính); bộ lặp bit 0–1 hướng,
  2–3 độ trễ, 4 đang bật, 5 bị khóa; bộ so sánh bit 0–1 hướng, 2 chế độ trừ, 3 đang bật, 4–7 mức ra; pít-tông bit 0–2 hướng (6), 3 đã đẩy;
  quan sát viên bit 0–2 hướng, 3 đang phát; phễu bit 0–2 hướng ra, 3 bị khóa. Chốt khi làm.
- Gỡ lỗi: bảng thông số (F3) hiện mức điện + cấp mạnh / yếu của ô đang nhìn. Công cụ thử `scripts/test-redstone.ts` (`npm run test-redstone`):
  thế giới giả trong bộ nhớ, dựng từng mạch ở NGHIỆM THU, chạy N tick, so đầu ra — agent dùng để tự kiểm trước khi giao người dùng.
- Texture / icon từ client.jar (thêm vào `scripts/mc-texture-map.json`): redstone_dust_dot / line0 / line1 (xám, tô đỏ theo mức), redstone_torch
  (+ _off), redstone_block, redstone_lamp (+ _on), repeater (+ _on), comparator (+ _on), piston_top / top_sticky / side / bottom / inner,
  observer_front / back / back_on / side / top, hopper_top / outside / inside, dispenser_front (+ _vertical), dropper_front (+ _vertical),
  daylight_detector_top / inverted_top / side, target_top / side, tripwire_hook, tripwire, rương bẫy (entity/chest/trapped*), oak_trapdoor;
  icon item tương ứng; giao diện gui/container/hopper.png, dispenser.png.

#### 12a — Dây, đuốc, khối đá đỏ, đèn; nguồn và cơ cấu chạy bằng mạch thật

- Bụi đá đỏ đặt thành dây trên mặt trên khối đặc / kính / bậc-tấm úp ngược / đá phát sáng (wiki); nối dây kề và lên / xuống 1 bậc (khối
  dẫn điện ngay trên chỗ nối cắt đường xuống — wiki; qua khối không dẫn thì lên được, không xuống được). Dây đứng riêng mặc định hình chữ thập, cấp cả bốn phía. Có thể bấm chuột phải để đổi sang chấm chỉ cấp xuống dưới. Dây thẳng cấp theo hướng nối. Nước / dung nham tràn vào hoặc mất khối đỡ thì rơi ra bụi. Màu từ
  đỏ sẫm (0) tới đỏ tươi (15); hạt đỏ khi có điện.
- Đuốc đá đỏ (bụi + que): sáng 7; bật thì cấp 15 — MẠNH cho khối phía trên, yếu cho ô kề khác, không cấp cho khối nó gắn vào; tắt khi khối
  gắn vào có điện (NOT); đổi trạng thái sau 1 tick đá đỏ (wiki). Cháy hỏng: bị buộc tắt quá 8 lần trong 60 tick game (3 giây) thì tắt hẳn,
  bỏ qua thay đổi tới khi < 8 lần trong 60 tick gần nhất (có thể thử lại sau 160 tick — wiki); bốc khói. Không gắn dưới trần (wiki).
- Khối đá đỏ (9 bụi ↔ 1 khối): nguồn 15 luôn bật, không dẫn điện, đẩy được bằng pít-tông (12c).
- Đèn đá đỏ (4 bụi + khối đá phát sáng; _R_ / RGR / _R_): có điện thì sáng 15; tắt trễ 2 tick đá đỏ (tk).
- Nguồn có sẵn chuyển sang mạch thật (cấp 15, MẠNH cho khối gắn vào, yếu cho ô kề): cần gạt; nút đá 1 giây, nút gỗ 1.5 giây (giữ số trong
  `SWITCHES`), nút gỗ bị tên bắn trúng thì bật tới khi tên rơi (tk). Tấm áp lực: tấm đá — người chơi + sinh vật; tấm gỗ — mọi thực thể (cả
  vật phẩm, tên); thêm tấm vàng (nhẹ: mức = số thực thể, tối đa 15) và tấm sắt (nặng: mức = ⌈số / 10⌉, tối đa 15) — mỗi loại 2 thỏi (tk).
  Sinh vật đè tấm (hiện chỉ người chơi + vật phẩm).
- Cơ cấu nhận điện (cấp trực tiếp, từ khối được cấp kề, hoặc dây trỏ vào): cửa sắt, cửa sập sắt, cửa gỗ (vẫn mở tay được; điện đổi trạng
  thái khi mức đổi 0 ↔ > 0), TNT (có điện thì châm ngòi — bỏ móc `explosions.trap`, bẫy kim tự tháp chạy bằng tấm → khối → TNT như bản
  gốc), đèn. Cửa sập gỗ + cổng rào gỗ: LỰA CHỌN R4.
- Mạch kiểm (wiki Redstone circuits — Logic / Transmission / Clock / Memory, chỉ dùng dây + đuốc + khối): NOT, OR, NOR, AND (đuốc trước mỗi
  đầu vào NOR), NAND, XOR, XNOR; tháp đuốc truyền dọc (số đuốc chẵn); cầu thang dây; chốt RS từ 2 NOR; đồng hồ đuốc vòng lẻ (tự cháy hỏng).

NGHIỆM THU 12a
- Chế bụi → khối đá đỏ → lại 9 bụi; chế đuốc đá đỏ, đèn đá đỏ, tấm áp lực vàng / sắt.
- Rải dây 20 ô từ cần gạt: 15 ô đầu đỏ nhạt dần, từ ô 16 tắt; F3 hiện mức 15 → 1. Dây lên / xuống bậc; khối đặc đè lên chỗ nối cắt đường
  xuống; dây đi lên được qua kính.
- Cần gạt → dây → đèn sáng, gạt tắt thì đèn tắt; nút đá giữ 1 giây, nút gỗ 1.5 giây; tấm vàng: 1 người → mức 1, thả 15 vật phẩm → 15.
- Đuốc gắn vào khối: cấp điện khối đó thì đuốc tắt. Dựng OR, NOR, AND, NAND, XOR theo wiki → bảng chân trị đúng (công cụ thử + người chơi
  dựng lại 2–3 cổng). Chốt RS: bấm nút S thì đèn sáng và giữ, bấm R thì tắt. Đồng hồ 3 đuốc nhấp nháy rồi cháy hỏng, có khói.
- Cửa sắt chỉ mở khi điện tới thật (theo R1); cửa sắt + nút ở pháo đài vẫn mở. TNT nối cần gạt thì nổ; bẫy kim tự tháp vẫn nổ khi giẫm tấm.
  Thoát game rồi vào lại: đèn / cửa / đuốc đúng trạng thái.
- Một đồng hồ đuốc chạy liên tục bên cạnh không làm giật hình / trễ mạng thấy rõ.

#### 12b — Bộ lặp, bộ so sánh

- Bộ lặp (2 đuốc đá đỏ + bụi + 3 đá; T R T / S S S): đầu vào phía sau → ra 15 phía trước (cấp MẠNH khối trước); độ trễ 1–4 tick đá đỏ
  (chuột phải xoay vòng, bắt đầu 1); xung bật ngắn hơn độ trễ bị kéo dài bằng độ trễ, xung tắt ngắn hơn bị bỏ (wiki); một chiều. Khóa: bộ
  lặp / bộ so sánh đang bật trỏ vào cạnh thì khóa — giữ nguyên đầu ra, bỏ qua đầu vào (thanh chắn hiện trên mặt). Đặt được trên khối đặc,
  tấm / bậc úp ngược, kính, lò (wiki).
- Bộ so sánh (3 đuốc + thạch anh + 3 đá; _T_ / TQT / SSS): trễ 1 tick đá đỏ; chuột phải đổi chế độ (đèn trước sáng = trừ). So sánh: ra =
  sau nếu cả hai cạnh ≤ sau, ngược lại 0; Trừ: ra = max(sau − max(trái, phải), 0) (wiki). Cạnh chỉ nhận từ dây, bộ lặp, bộ so sánh, khối
  đá đỏ (wiki: "chỉ từ nguồn cấp mạnh" — kiểm lại khi làm). Đầu ra giữ mức (không về 15 như bộ lặp).
- Đọc khối phía sau (trực tiếp hoặc qua 1 khối dẫn điện, trừ khi khối đó được cấp 15 — wiki): khối chứa rỗng = 0; ngược lại ⌊1 + (tổng
  độ đầy các ô ÷ số ô) × 14⌋, độ đầy ô = số món ÷ chồng tối đa (wiki). Áp dụng: rương (cả rương đôi), lò nung, giá ủ, hộp sò, phễu / máy
  phân phát / máy thả / rương bẫy (12d). Khối khác (wiki): vạc 0–3, thùng ủ phân 0–8, mỏ neo hồi sinh (0 / 3 / 7 / 11 / 15), khung vật
  phẩm (rỗng 0, có đồ 1–8 theo góc xoay). Khối chứa đổi đồ → báo bộ so sánh trong 2 ô ngang (wiki).
- Mạch kiểm (wiki): đồng hồ bộ lặp (vòng bộ lặp + đuốc kích), đồng hồ bộ so sánh (trừ — tự giảm mức), kéo dài xung, rút ngắn xung, bắt
  cạnh lên / xuống / hai cạnh, khóa D (bộ lặp khóa), T flip-flop bằng bộ so sánh, bộ đếm / chia xung, bộ dò độ dài xung, đường dây dài
  > 15 ô có bộ lặp.

NGHIỆM THU 12b
- Chế + đặt bộ lặp, chuột phải đổi 1–4 vạch; dây 40 ô có bộ lặp mỗi 15 ô vẫn tới đèn cuối; bộ lặp chỉ truyền một chiều.
- Bộ lặp 4 vạch: bấm nút → đèn sáng trễ 0.4 giây. Bộ lặp bị bộ lặp khác khóa: đổi đầu vào không đổi đầu ra.
- Bộ so sánh: chế độ so sánh / trừ đúng công thức với các mức thử (công cụ thử + F3); rương: 1 món → 1, đầy 27 chồng → 15; lò có đồ ra mức
  đúng; vạc theo mực nước; xoay khung vật phẩm thì mức đổi.
- Đồng hồ bộ lặp nhấp nháy đều, không cháy hỏng; kéo dài xung (nút → đèn sáng lâu hơn); bắt cạnh lên chỉ nháy khi gạt bật; T flip-flop:
  mỗi lần bấm nút đèn đổi trạng thái.

#### 12c — Pít-tông, pít-tông dính, khối nhầy, quan sát viên

- Pít-tông (3 ván + 4 đá cuội + thỏi sắt + bụi; PPP / CIC / CRC), pít-tông dính (viên nhầy + pít-tông): đặt quay về hướng người nhìn (6
  hướng); có điện ở bất cứ mặt nào trừ mặt đầu → đẩy. Bắt đầu trễ 0–1 tick game, đẩy / rút mất 2 tick game (wiki); khối đang di chuyển
  trượt mượt trên client trong lúc đó.
- Đẩy tối đa 12 khối; không đẩy nếu có khối thứ 13, ra ngoài độ cao thế giới, hoặc gặp khối không đẩy được (wiki — bản game: đá nền, đá
  vỏ chai, đá vỏ chai khóc, bàn phù phép, rương ender, đá mài, đá nam châm, mỏ neo hồi sinh, lồng sinh quái, cổng Vực Lửa / End, khung cổng
  End, cổng dịch chuyển, cảm biến sculk / sculk gào / xúc tác sculk, pít-tông đang đẩy + đầu pít-tông). Khối có đồ (rương, lò, giá ủ, phễu...)
  không đẩy được (tk); khối "vỡ khi bị đẩy" (đuốc, hoa, dây, cửa, lá... — kiểm danh sách wiki Piston) rơi thành đồ.
- Pít-tông dính rút thì kéo khối trước đầu theo (không kéo khối không đẩy được). Khối nhầy dính các khối kề (không chéo) và kéo / đẩy theo;
  một khối dính không đẩy được thì pít-tông không đẩy (wiki). Khối mật ong: LỰA CHỌN R5.
- Đẩy thực thể: người chơi, sinh vật, vật phẩm trong đường đi bị đẩy theo (server dịch chuyển, dự đoán phía client chấp nhận — nối
  `server/src/movement.ts`); đứng trên khối nhầy bị đẩy lên thì bật cao.
- Kích hoạt từ ô phía trên (quasi-connectivity, chỉ Java): LỰA CHỌN R2.
- Quan sát viên (6 đá cuội + 2 bụi + thạch anh; CCC / RRQ / CCC): mặt "mắt" thấy khối phía trước đổi (đặt / phá / đổi trạng thái — cây lớn,
  cửa mở, dây đổi mức...) thì mặt sau phát xung MẠNH 15 trong 1 tick đá đỏ (wiki); không dẫn điện, không cắt dây; bị pít-tông đẩy thì phát xung.
- Pít-tông phát rung động cho sculk (đẩy 10 block_activate, rút 9 block_deactivate — sửa theo client.jar 2026-11-27), nối 8h2.
- Mạch kiểm (wiki — Piston circuits, Clock, Misc): cửa pít-tông 2×2, cầu ẩn, đồng hồ quan sát viên (2 quan sát viên nhìn nhau; quan sát
  viên nhìn pít-tông), BUD bằng quan sát viên, T flip-flop bằng pít-tông dính, máy bay khối nhầy + quan sát viên, trang trại mía tự động.

NGHIỆM THU 12c
- Pít-tông đẩy 12 khối được, 13 thì không; không đẩy được đá vỏ chai / đá nền; đẩy đuốc / hoa thì chúng rơi đồ.
- Pít-tông dính kéo khối về; khối nhầy kéo cả mảng; máy bay nhầy + quan sát viên bay đi và dừng ở khối không đẩy được.
- Cửa pít-tông 2×2 mở / đóng bằng nút; người đứng trước pít-tông bị đẩy lùi, không kẹt trong tường; đứng trên khối nhầy bị đẩy thì bật lên.
- Quan sát viên phát xung khi khối trước nó đổi (mía lớn → pít-tông chặt mía); 2 quan sát viên nhìn nhau thành đồng hồ nhanh.
- Chơi nhiều người: người thứ hai thấy pít-tông / khối trượt mượt, không nhảy giật.

#### 12d — Phễu, máy phân phát, máy thả, rương bẫy

- Phễu (5 thỏi sắt + rương; I_I / ICI / _I_): 5 ô; hướng ra xuống, hoặc vào cạnh khối được bấm khi đặt; mỗi 8 tick game (0.4 giây) đẩy 1 món
  vào khối chứa phía ra và hút 1 món từ khối chứa phía trên; hút vật phẩm rơi ngay trên; có điện thì khóa (ngừng) (wiki Hopper — kiểm số khi
  làm). Với lò: từ trên → ô nguyên liệu, từ cạnh → nhiên liệu, phễu dưới lò lấy thành phẩm; giá ủ tương tự (tk). Giao diện 5 ô.
- Máy phân phát (7 đá cuội + cung + bụi; CCC / CBC / CRC) và máy thả (7 đá cuội + bụi; CCC / C_C / CRC): 9 ô; 6 hướng; khi tín hiệu từ 0
  lên > 0 thì sau 4 tick game lấy ngẫu nhiên 1 ô có đồ (tk). Máy thả: nhả món ra (hoặc đẩy vào khối chứa phía trước). Máy phân phát dùng
  món: tên → bắn tên; cầu lửa → bắn; thuốc ném → ném; xô nước / dung nham → đổ (xô rỗng múc lại); TNT → TNT đang cháy ngòi; bật lửa → châm
  lửa; bột xương → bón; giáp → mặc cho người đứng trước; món khác → nhả như máy thả. Đối chiếu danh sách ở wiki Dispenser, bỏ món chưa có.
- Rương bẫy (rương + móc bẫy dây): như rương; có người mở thì phát điện = số người đang mở (tối đa 15), cấp MẠNH khối bên dưới (tk).
- Mạch kiểm (wiki): đồng hồ phễu (2 phễu đẩy qua lại + bộ so sánh), máy phân loại đồ (phễu + bộ so sánh + đuốc), lò nung tự động, máy bắn
  tên theo đồng hồ, khóa mã bằng khung vật phẩm (bộ so sánh đọc góc xoay).

> GHI CHÚ khi làm 12d (2026-11-28): số lấy từ client.jar bằng javap — HopperBlockEntity.MOVE_ITEM_SPEED 8, HOPPER_CONTAINER_SIZE 5,
> DispenserBlock.TRIGGER_DURATION 4, TrappedChestBlock (mức = số người mở, cấp mạnh xuống dưới), danh sách DispenseItemBehavior.
> Rương bẫy = rương thường thêm bit TRAPPED (dùng lại rương đôi, giao diện, lưu, bộ so sánh); số người mở lưu 3 bit nên tối đa mức 7.
> Móc bẫy dây thêm trước dưới dạng vật phẩm (chỉ để chế rương bẫy), đặt được ở 12e. Thùng ủ phân chưa nối phễu; pháo hoa, mọt, xe
> goòng, thuyền... trong máy phân phát thì nhả ra như máy thả. Sửa kèm (lỗi từ 12a): khối dẫn điện chỉ nhận tín hiệu trực tiếp như
> Level.getDirectSignalTo — khối đá đỏ, mặt bên đuốc, cần gạt / nút không gắn vào khối thì không cấp điện cho khối đó.

NGHIỆM THU 12d
- Phễu dưới rương chuyển đồ sang rương dưới ~2.5 món / giây; cấp điện thì phễu dừng; phễu hút đồ rơi phía trên; phễu nạp lò từ trên và từ
  cạnh, phễu dưới lò lấy thành phẩm.
- Máy phân phát nối nút: bắn tên, ném thuốc ném, đổ / múc nước, châm TNT, bón cây; máy thả nhả món; mỗi lần bấm chỉ dùng 1 món.
- Mở rương bẫy thì đèn bên dưới sáng. Đồng hồ phễu chạy đều; máy phân loại tách đúng 1 loại món vào rương riêng.

#### 12e — Cảm biến và nguồn còn lại

- Cảm biến ánh sáng ngày (3 kính + 3 thạch anh + 3 tấm gỗ; GGG / QQQ / WWW): mức ra theo ánh sáng trời tại ô và giờ trong ngày, 0 ban đêm /
  dưới mái; chuột phải đảo chiều (công thức chính xác: wiki Daylight Detector — dùng `dayTime.ts` + ánh sáng trời có sẵn).
- Khối mục tiêu (4 bụi + kiện rơm; _R_ / RHR / _R_): bị đạn trúng (tên, thuốc ném, cầu lửa... món có trong game) thì phát 1–15 theo độ gần
  tâm mặt trúng; tên giữ 20 tick game, đạn khác 8 tick (tk); dây luôn nối vào khối mục tiêu.
- Móc bẫy dây (thỏi sắt + que + ván → 2) + dây (đặt sợi chỉ): 2 móc quay vào nhau cách ≤ 40 ô nối bằng dây liền; thực thể chạm dây → cả hai
  móc phát 15 (MẠNH cho khối gắn), giữ tới khi rời dây + 10 tick game (tk); cắt dây bằng kéo thì không kích, phá thường thì kích một lần.
- Cảm biến sculk (đã có 8h2) phát điện khi nhận rung động: mức theo khoảng cách nguồn rung (wiki Sculk Sensor), giữ ~40 tick game; bộ so
  sánh đọc "tần số" rung động (1–15). Nối vào máy đá đỏ, không đổi phần rung động đã làm.
- Khối nhạc: LỰA CHỌN R3.
- Mạch kiểm (wiki): đèn đường tự bật ban đêm, bẫy dây bắn tên (móc bẫy dây + máy phân phát), bia tập bắn (khối mục tiêu + đèn), cửa mở khi
  nghe tiếng bước chân (cảm biến sculk + pít-tông).

NGHIỆM THU 12e
- Cảm biến ánh sáng ngày: mức tăng dần buổi sáng, cao nhất trưa, 0 ban đêm; đảo chiều thì ngược lại; đèn đường tự sáng khi trời tối.
- Bắn tên vào giữa khối mục tiêu → 15, gần rìa → mức thấp; đèn sáng ~1 giây.
- Bẫy dây giữa 2 móc: đi qua thì máy phân phát bắn tên; cắt dây bằng kéo không kích.
- Đi gần cảm biến sculk thì đèn nối với nó sáng; đi rón rén (Shift) thì không.

#### 12f — (Tùy chọn, hỏi sau 12e) Xe goòng và đường ray điện

- Xe goòng (thực thể cưỡi được, chạy trên đường ray có sẵn), đường ray điện (đẩy / phanh theo điện), đường ray dò (phát điện khi xe đi qua;
  bộ so sánh đọc xe có đồ), đường ray kích hoạt; xe chở rương / phễu / TNT. Là một hệ thống thực thể + vật lý riêng — chỉ làm khi người
  dùng yêu cầu; số liệu lấy ở wiki Minecart / Powered Rail khi làm.

LỰA CHỌN (người dùng chốt toàn bộ phương án ★ ngày 2026-11-26):
R1. Luật cũ "cửa sắt mở khi có nút / cần gạt trong bán kính 2 ô": ★ bỏ, theo đúng game gốc (điện phải tới cửa qua khối kề / dây / khối dẫn).
    Dữ liệu thế giới không đổi, nhưng cửa sắt người chơi đã xây với nút cách xa sẽ thôi mở (phải dời nút / nối dây) — hay giữ luật cũ song song.
R2. Kích hoạt từ ô phía trên (quasi-connectivity) cho pít-tông / máy phân phát / máy thả: ★ có như Java (nhiều mạch wiki — BUD, cửa pít-tông
    — dựa vào nó) — hay không (dễ hiểu hơn, giống Bedrock).
R3. Khối nhạc: người dùng đã chọn không âm thanh → ★ bỏ — hay làm chỉ hạt nốt nhạc + tín hiệu (không tiếng).
R4. Cửa sập gỗ + cổng rào gỗ (chưa có, hay dùng trong mạch cửa): ★ làm trong 12a — hay bỏ.
R5. Khối mật ong (cần ong / tổ ong — chưa có): ★ bỏ, chỉ khối nhầy — hay làm ong.
R6. Giới hạn hiệu năng: ★ tối đa 20 000 cập nhật đá đỏ mỗi tick mỗi cõi (vượt thì dời sang tick sau, log cảnh báo) — hay không giới hạn.
