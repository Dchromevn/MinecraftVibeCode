import { report, setSuite } from "../tests/harness.js";

setSuite("Mạch đá đỏ 12a");
await import("../tests/redstone12a.test.js");
setSuite("Bộ lặp, bộ so sánh 12b");
await import("../tests/redstone12b.test.js");
setSuite("Pít-tông, khối nhầy và quan sát viên 12c");
await import("../tests/redstone12c.test.js");
setSuite("Phễu, máy phân phát, máy thả, rương bẫy 12d");
await import("../tests/redstone12d.test.js");
process.exitCode = report(true) ? 1 : 0;
