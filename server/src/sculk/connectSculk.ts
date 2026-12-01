import { SCULK, VIBRATION as V, type Rng } from "../../../shared/src/index.js";
import type { ServerPlayer } from "../player.js";
import type { Realm } from "../realm.js";
import { summonFromShrieker } from "./wardenSpawn.js";

export function connectSculk(r: Realm, players: () => ServerPlayer[], rng: Rng): void {
  const s = r.sculk;
  const v = s.vibrations, mobs = r.life.mobs, wardens = mobs.warden;
  v.wardenNear = at => wardens.near(at, SCULK.WARDEN_BLOCK_RADIUS);
  v.summonWarden = at => summonFromShrieker(r.w, mobs, at, rng);
  v.onSound = (sound, frequency) => wardens.hear(sound, frequency, (a, b) => v.blocked(a, b), (at, fx) => v.visual(at, fx));
  r.actions.onVibration = (p, at, f, id) => s.block(at, f, p, id);
  r.containers.onVibration = (p, at, opened) => s.block(at, opened ? V.OPEN : V.CLOSE, p);
  r.movement.onMoved = p => s.movement(p, p.state.onGround, p.state.inWater, p);
  r.movement.onShieldRelease = p => s.emit(p, V.SHOOT_OR_FINISH, p);
  const eat = r.movement.onAte;
  r.movement.onAte = (p, item) => { s.emit(p, V.CONSUME, p); eat(p, item); };
  const hit = r.combat.onHurtFx;
  r.combat.onHurtFx = (p, by) => { if (by !== "mob:warden") s.emit(p, V.HURT, players().find(o => o.name === by)); hit(p, by); };
  r.life.onVibration = (m, frequency, source) => s.emit(m, frequency, source ?? undefined, undefined,
    m.warden ? false : { from: source ?? (m.dead ? undefined : m) });
  r.life.onMobXp = (m, xp) => s.catalysts.absorb(m, xp);
  r.life.onTeleport = p => s.emit(p, V.TELEPORT, p);
  r.archery.onLaunch = a => s.emit(a, V.SHOOT_OR_FINISH, players().find(p => p.id === a.owner), undefined, false);
  r.archery.onImpact = (a, at) => {
    const player = players().find(p => p.id === a.owner);
    const from = player ?? mobs.list.find(m => m.id === a.mobOwner);
    s.emit(at, V.LAND, player, undefined, { from, projectileOrigin: a.origin ?? at });
  };
  r.explosions.onBlast = (at, by) => s.emit(at, V.DEATH_OR_BLAST, players().find(p => p.name === by));
  const plate = r.ticker.onPlate;
  r.ticker.onPlate = (x, y, z) => {
    const p = players().find(o => !o.dead && Math.abs(o.x - x - 0.5) <= 0.8 && Math.abs(o.y - y) < 0.3 && Math.abs(o.z - z - 0.5) <= 0.8);
    s.block({ x, y, z }, V.OPEN, p);
    plate(x, y, z);
  };
}
