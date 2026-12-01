// Một cõi trên server (Giai đoạn 10a): thế giới chính hoặc Vực Lửa chạy song song — mỗi cõi có thế giới, rương / lò, vật phẩm rơi,
// random tick + chất lỏng, di chuyển, đánh nhau, cung tên, vụ nổ, sinh vật và nơi lưu riêng. Chỉ thấy người chơi đang ở cõi đó.
// Phần dùng chung (tài khoản, người chơi, chat, ngày đêm + giường, nhà tự lưu) nằm ở Game.
import {
  ANCIENT_CITY_LOOT, ancientCitiesOf, B, CITY, EndCities, END_CITY_LOOT, fireworkDuration, BastionLocator, BlockEntities, DIM, NetherBiomes, DUNGEON_LOOT, FortressLocator, NET, netherSeed, STRUCTURE_LOOT, TerrainSampler, WITCH_HUT_LOOT, chunkKey, createItemEntity, dungeonChestAt, hutsIn,
  inSafeZone, isContainerBlock, structureLootAt, strongholdsOf, type MobKey, type NetPiston, type Rng, fxActive, EndTerrain,
} from "../../shared/src/index.js";
import { Actions } from "./actions.js";
import { useSpecialBlock } from "./anchors.js";
import { eyeLanded, fillFrame } from "./endFrames.js";
import { chorusTeleport, voidTick } from "./endWorld.js";
import { launchRocket } from "./endProjectiles.js";
import { Archery } from "./archery.js";
import type { ServerConfig } from "./config.js";
import { Combat } from "./combat.js";
import { Containers } from "./containers.js";
import { Explosions } from "./explosions.js";
import { isFencePost } from "./mobs/leashes.js";
import { VoidShells } from "./mobs/voidShells.js";
import { MobSystem } from "./mobs/mobSystem.js";
import { fxHurt } from "./mobs/mobEffects.js";
import { Movement } from "./movement.js";
import type { ServerPlayer } from "./player.js";
import { ServerItems } from "./serverItems.js";
import { ServerTicker } from "./ticker.js";
import { ServerWorld } from "./serverWorld.js";
import type { WorldStorage } from "./storage.js";
import { sendTick } from "./sync.js";
import { Clouds } from "./dragon/clouds.js";
import { useCrystalOrEgg } from "./dragon/crystalItem.js";
import { Dragons } from "./dragon/dragons.js";
import { EndFight } from "./dragon/endFight.js";
import { DeepDarkRegeneration, worldNeedsDeepDark } from "./regenDeepDark.js";
import { EndCityRegeneration, endNeedsCityRegen } from "./regenEndCity.js";
import { SculkSystem } from "./sculk/sculkSystem.js";
import { connectSculk } from "./sculk/connectSculk.js";
import { connectRedstone, tickRedstone } from "./redstone/realmRedstone.js";
import { connectMachines, type Machines } from "./redstone/machines.js";

export interface RealmHost {
  readonly cfg: ServerConfig;
  online(): ServerPlayer[];
  time(): number;
  respawnPos(p: ServerPlayer): { x: number; y: number; z: number };
  died(p: ServerPlayer): void;
  bed(p: ServerPlayer, x: number, y: number, z: number, cell: number): void;
}

export class Realm {
  readonly w: ServerWorld;
  readonly entities: BlockEntities;
  readonly items: ServerItems;
  readonly ticker: ServerTicker;
  readonly containers: Containers;
  readonly actions: Actions;
  readonly movement: Movement;
  readonly combat: Combat;
  readonly archery: Archery;
  readonly explosions: Explosions;
  readonly life: MobSystem;
  readonly sculk: SculkSystem;
  readonly clouds: Clouds; // (11c1) đám hơi tím của rồng
  readonly dragons: Dragons; // (11c1) rồng, tinh thể (mọi cõi — /summon)
  readonly fight: EndFight | null; // (11c1) trận đánh rồng (chỉ Cõi Hư Không)
  readonly pistonMotions: NetPiston[] = [];
  machines!: Machines; // (12d) phễu, máy phân phát / thả
  private readonly died: (p: ServerPlayer) => void;

  constructor(
    host: RealmHost, readonly dim: number, readonly seed: number, readonly storage: WorldStorage, rng: Rng,
    readonly safe: { x: number; z: number; r: number },
  ) {
    const players = (): ServerPlayer[] => this.players(host);
    this.w = new ServerWorld(seed, dim);
    this.entities = new BlockEntities(seed);
    if (dim === DIM.OVERWORLD) {
      const terrain = new TerrainSampler(seed); // (7b) rương nhà phù thủy / hầm quái, (7e) công trình
      this.entities.lootAt = (x, y, z) => ANCIENT_CITY_LOOT[ancientCitiesOf(terrain).chestAt(x, y, z) ?? ""] ??
        STRUCTURE_LOOT[structureLootAt(terrain, x, y, z) ?? strongholdsOf(terrain).chestAt(x, y, z) ?? ""] ?? // (11a) pháo đài
        (hutsIn(terrain, x, z, x, z).length ? WITCH_HUT_LOOT : dungeonChestAt(terrain, x, y, z) ? DUNGEON_LOOT : null);
    } else if (dim === DIM.NETHER) { // (10c) rương pháo đài Vực Lửa
      const ns = netherSeed(seed), forts = new FortressLocator(ns), biomes = new NetherBiomes(ns), bastions = new BastionLocator(ns, (x, z) => biomes.at(x, z));
      this.entities.lootAt = (x, y, z) => (forts.chestAt(x, y, z) ? STRUCTURE_LOOT.nether_bridge ?? null : STRUCTURE_LOOT[bastions.chestAt(x, y, z) ?? ""] ?? null); // (10d2) tàn tích
    }
    this.items = new ServerItems(this.w, rng);
    this.ticker = new ServerTicker(this.w, this.entities, this.items, rng, (x, y, z, cell) => {
      for (const p of players()) if (p.subs.has(chunkKey(x >> 4, z >> 4))) p.send({ t: "fall", x, y, z, cell });
    }, dim);
    this.containers = new Containers(this.w, this.entities);
    this.actions = new Actions(this.w, this.ticker, this.entities, this.containers, this.items);
    this.actions.dim = dim;
    this.died = (p) => host.died(p);
    this.movement = new Movement(this.w, this.ticker, this.actions, (p) => host.respawnPos(p), this.died, dim);
    const cfg = host.cfg;
    this.combat = new Combat(this.w, players, safe, cfg.pvp ?? true, (p) => host.died(p));
    this.archery = new Archery(this.w, players, this.combat, rng);
    this.explosions = new Explosions({
      w: this.w, ticker: this.ticker, entities: this.entities, containers: this.containers, items: this.items, combat: this.combat,
      mobs: () => this.life.mobs, online: players, safe, rng,
    });
    this.explosions.mobGriefing = cfg.mobGriefing ?? true;
    this.life = new MobSystem({
      w: this.w, items: this.items, combat: this.combat, archery: this.archery, explosions: this.explosions, rng, seed, safe,
      online: players, time: () => host.time(), containers: this.containers, dim,
    });
    // (11c1) rồng hư không, tinh thể ender, đám hơi; trận đánh ở Cõi Hư Không
    const setCell = (x: number, y: number, z: number, id: number, meta: number): void => this.ticker.acc.setCell(x, y, z, id, meta);
    const endTerrain = dim === DIM.END ? new EndTerrain(seed) : null;
    const ground = (x: number, z: number): number => {
      for (let y = 127; y > 0; y--) {
        const c = this.w.getCell(x, y, z);
        if (c < 0) return endTerrain ? Math.max(0, endTerrain.surfaceY(x, z, 80)) : 64;
        if (c !== 0) return y;
      }
      return 0;
    };
    this.clouds = new Clouds(this.combat, players);
    this.fight = dim === DIM.END ? new EndFight({
      w: this.w, mobs: () => this.life.mobs, players, seed, spawnDragon: (x, y, z) => this.dragons.spawnDragon(x, y, z),
      blast: (x, y, z, power) => this.explosions.explode(x, y, z, power, { by: "", grief: false }),
      setCell: (x, y, z, id, meta) => {
        const before = this.w.getCell(x, y, z) & 0xffff;
        if (before !== id && isContainerBlock(before)) {
          this.containers.closeAt(x, y, z);
          for (const s of this.entities.remove(x, y, z, before)) this.items.pop(s, x, y, z);
        }
        setCell(x, y, z, id, meta);
      },
    }) : null;
    if (this.fight) {
      const gates = this.fight.gateways, loaded = this.w.onChunkLoad;
      this.w.onChunkLoad = (cx, cz) => { loaded(cx, cz); gates.chunkLoaded(cx, cz); };
      this.archery.onGateway = (p, hit) => gates.travel(p, hit);
    }
    this.dragons = new Dragons({
      w: this.w, setCell, mobs: () => this.life.mobs, players, combat: this.combat, archery: this.archery, explosions: this.explosions, items: this.items,
      containers: this.containers, entities: this.entities, rng, dim, griefing: () => this.explosions.mobGriefing, clouds: this.clouds, ground, fight: this.fight,
    });
    const shells = new VoidShells(this.w, this.life.mobs, players, this.archery, this.combat, rng);
    this.archery.steerShell = (a, p) => shells.steer(a, p);
    this.life.mobs.special = {
      tick: m => m.def.key === "shulker" ? shells.tick(m) : this.dragons.tick(m),
      hurt: (m, a, src, o) => m.def.key === "shulker" ? shells.hurt(m, a, src, o) : this.dragons.hurt(m, a, src, o),
    };
    if (endTerrain) {
      const cities = new EndCities(endTerrain);
      this.entities.lootAt = (x,y,z) => cities.fixtureAt(x,y,z,B.CHEST) ? END_CITY_LOOT : null;
      this.entities.stockedBrew = (x,y,z) => cities.fixtureAt(x,y,z,B.BREWING_STAND);
      const loaded = this.w.onChunkLoad;
      this.w.onChunkLoad = (cx,cz) => { loaded(cx,cz); shells.populate(cx, cz, cities, this.life.spawner.structMobs); };
    }
    this.actions.onBed = (p, x, y, z, cell) => host.bed(p, x, y, z, cell);
    this.actions.onThrow = (p) => {
      const duration = fireworkDuration(p.inv.held?.item ?? "");
      if (!duration) { if (!this.life.riding.boost(p)) this.archery.throwHeld(p); return; }
      if (p.dead || p.state.rocketS > 0) return;
      if (p.state.gliding) { p.state.rocketS = duration; p.stateDirty = true; }
      else this.archery.add(launchRocket(p, duration));
      p.inv.takeHeld(1);
      p.invDirty = true;
    }; // (10b) cần câu nấm: kẻ lội tăng tốc
    this.movement.onSwing = (p) => this.archery.deflect(p);
    this.movement.onAte = (p, item) => void (item === "chorus_fruit" && chorusTeleport(this, p, rng)); // (11b) quả chorus
    this.combat.onHurtFx = (p) => fxHurt((fx) => fxActive(p.state, fx), p.x, p.y, p.z, this.life.fxSpawn); // (11p) Nhiễm mọt
    this.actions.onBroken = (p, id, x, y, z) => {
      if (id === B.INFESTED_STONE || id === B.INFESTED_STONE_BRICKS) this.life.infestedBroken(x, y, z); // (11a) gạch đá nhiễm mọt
      this.life.piglinAlarm(p, x, y, z, id); // (10d1) đào khối vàng gần người lợn
    };
    const eggFx = (x: number, y: number, z: number): void => { for (const o of players()) o.send({ t: "fx", kind: "portal", x, y, z }); };
    this.actions.onSpecial = (p, x, y, z, cell, sneaking) => useCrystalOrEgg({ w: this.w, setCell, mobs: () => this.life.mobs, players, items: this.items, rng, fx: eggFx }, p, x, y, z, cell, sneaking) ? undefined
      : (cell & 0xffff) === B.END_PORTAL_FRAME
      ? fillFrame(this.w, this.ticker.acc, () => host.online(), p, x, y, z, cell) // (11a) mắt ender vào khung cổng End
      : useSpecialBlock(p, x, y, z, cell, dim, this.w, this.explosions, (s) => this.items.throwFrom(s, p)); // (10d2) mỏ neo, đá nam châm
    const landed = this.archery.onLand; // (11a) mắt ender: rơi / vỡ; chỉ bay ở thế giới chính (về pháo đài gần nhất)
    this.archery.onLand = (a, x, y, z, p, m) => (a.kind === "eye" ? eyeLanded(this.items, players, a)
      : a.kind === "shell_bolt" ? shells.landed(a, x, y, z, p, m)
      : a.kind === "dragon_fireball" ? this.dragons.fireballLanded(x, y, z) : landed(a, x, y, z, p, m)); // (11c1) cầu lửa rồng: đám hơi
    if (dim === DIM.OVERWORLD) {
      const sh = strongholdsOf(new TerrainSampler(seed));
      this.archery.eyeTarget = (x, z) => sh.nearest(x, z);
    }
    this.actions.onOpen = (p, id, x, y, z) => this.life.piglinAlarm(p, x, y, z, id); // (10d1) mở rương gần người lợn
    this.actions.onTnt = (p, x, y, z) => this.explosions.prime(x, y, z, undefined, p.name);
    this.combat.onPvp = (a, v) => (this.life.mobs.rally(v, a), this.life.mobs.rally(a, v));
    this.actions.onFence = (p, x, y, z, id) => isFencePost(id) && this.life.leashes.useFence(p, x, y, z); // (7d)
    this.actions.onFish = (key, x, y, z) => void (this.life.mobs.spawn(key as MobKey, x, y, z).persistent = true);
    this.actions.canEdit = (p, x, z) => { // vùng an toàn: người thường không sửa block quanh điểm hồi sinh
      if (p.admin || !inSafeZone(x + 0.5, z + 0.5, safe)) return true;
      if (performance.now() - p.noticeAt > 3000) {
        p.noticeAt = performance.now();
        p.send({ t: "chat", kind: "error", key: "safeZone", args: [] });
      }
      return false;
    };
    this.sculk = new SculkSystem(this.w, players, () => this.life.mobs.list, rng);
    connectSculk(this, players, rng);
    connectRedstone(this, players);
    this.machines = connectMachines(this, players, rng);
  }

  players(host: { online(): ServerPlayer[] }): ServerPlayer[] {
    return host.online().filter((p) => p.dim === this.dim);
  }

  /** Nạp chunk, rương / lò, vật phẩm, sinh vật đã lưu. true = có chunk vừa chuyển sang bộ sinh mới (lưu ngay). */
  load(): boolean {
    const chunks = this.storage.loadAllChunks();
    const ents = this.storage.loadEntities();
    const previous = this.storage.loadWorld()?.worldgen;
    const dark = this.dim === DIM.OVERWORLD && worldNeedsDeepDark(previous, chunks) ?
      new DeepDarkRegeneration(this.w.seed, chunks, ents, previous) : undefined;
    const cityRegen = this.dim === DIM.END && endNeedsCityRegen(ents) ? new EndCityRegeneration(this.w.seed, chunks, ents) : undefined;
    const converted = this.w.loadSaved(chunks, dark, cityRegen);
    dark?.finish(this.w, ents);
    cityRegen?.finish(this.w, ents); // (11d) bố cục Thành phố End theo EndCityPieces của jar
    this.entities.load(ents.blocks);
    this.life.load(ents);
    this.fight?.load(ents.endFight); // (11c1)
    for (const it of ents.items) {
      const e = createItemEntity(it.stack, it.x, it.y, it.z, 0, 0, 0, 0);
      e.age = it.age;
      this.items.list.push(e);
    }
    return converted > 0 || !!dark || !!cityRegen;
  }

  /** Lưu chunk đã sửa (nền: không chặn luồng chính) + rương / vật phẩm / sinh vật. Trả về số chunk đã lưu. */
  save(background: boolean): number {
    const chunks = this.w.takeSaves();
    if (background) void this.storage.saveChunksAsync(chunks);
    else this.storage.saveChunks(chunks);
    const items = this.items.list.map((e) => ({ stack: e.stack, x: e.x, y: e.y, z: e.z, age: e.age }));
    this.storage.saveEntities({ blocks: this.entities.all(), items, ...this.life.save(), ...(this.fight ? { endFight: this.fight.save() } : {}),
      ...(this.dim === DIM.END ? { endCityLayout: CITY.LAYOUT_VERSION } : {}) });
    return chunks.length;
  }

  /** Một tick của cõi (cõi không có người chơi: chunk gỡ hết, gần như không tốn gì). */
  tick(host: { online(): ServerPlayer[] }, tickNo: number, beforeLife: () => void): void {
    const all = this.players(host);
    const centers = all.map((p) => ({ cx: Math.floor(p.x / 16), cz: Math.floor(p.z / 16) }));
    this.w.updateLoaded(centers);
    this.w.updateLight();
    this.ticker.tick(centers);
    this.items.step(1 / NET.SERVER_TICK_RATE, all);
    this.containers.tick(tickNo);
    this.combat.record(all); // vị trí 1 giây gần nhất cho bù trễ khi đánh
    this.archery.tick();
    tickRedstone(this, all);
    voidTick(all, this.died); // (11b) rơi khỏi đáy thế giới
    this.explosions.tick();
    beforeLife();
    this.fight?.tick(); // (11c1) sinh rồng, tinh thể trên cột
    this.life.tick();
    this.sculk.tick();
    this.clouds.tick();
    sendTick(all, this.w.takeChanges(), this.movement, this.items, (p) => {
      this.archery.sync(p);
      this.life.mobs.sync(p);
    }, this.entities, this.pistonMotions.splice(0));
  }
}
