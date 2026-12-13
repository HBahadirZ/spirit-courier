import { ACTIONS, COUNTER, SPIRIT_TECHNIQUES } from '../content/actions';
import { sfx } from '../audio/sfx';
import type { EncounterDef, EnemyAttackDef, PlayerActionDef, PlayerActionId } from '../content/types';
import type { Courier } from '../player/courier';
import type { CameraRig } from '../render/cameraRig';
import type { Effects } from '../render/effects';
import type { Hud, MenuItem } from '../ui/hud';
import type { Input } from '../core/input';
import { add, has, type Progress } from '../core/save';
import type { EnemyActor } from './enemyActor';
import {
  PLAYER_MAX_POSTURE, PARRY_POSTURE_TO_ATTACKER, canAfford, earnsCounter, hitEnemy, judgePress,
  advancePhase, nextAttack, retryFloor, settleStagger, spend, strikePlayer, type DefenseKind, type DefenseOutcome,
  type PlayerCombat, type Windows,
} from './rules';

export interface DefensePress { kind: DefenseKind; simMs: number }

export interface EncounterHost {
  courier: Courier;
  rig: CameraRig;
  effects: Effects;
  hud: Hud;
  progress: Progress;
  windows: Windows;
  toScreen(x: number, y: number): { x: number; y: number };
  /** Defeat → back to the last sanctuary save. */
  returnToSanctuary(): void;
}

type Phase =
  | 'enter' | 'menu' | 'target' | 'act' | 'skip'
  | 'enemy' | 'transition' | 'counter' | 'victory' | 'exit' | 'defeat' | 'done';

interface StrikeState {
  markerMs: number;
  zoneStart: number;
  zoneEnd: number;
  attempt: DefensePress | null;
  outcome: DefenseOutcome | null;
  applied: boolean;
  /** the warning chime has sounded for this strike */
  rang: boolean;
}

const ENTER_MS = 1100;
const EXIT_MS = 900;
/** Boss phase change: a held beat between turns, never inside a defense window. */
const TRANSITION_MS = 2000;
const RING_LEAD_MS = 750;
const INK = '#302E34';
const SPIRIT = '#9FE3EA';
const GOLD = '#F1C76A';
const BLOOD = '#B5523E';
/** Hitstop lengths (GD-12 ~60 ms). The combat clock is frozen, so timing stays fair. */
const STOP = { hit: 60, heavy: 85, parry: 80, counter: 90, hurt: 50 };

const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

/**
 * One authored encounter (GD-07): staged in the same world, player acts first,
 * then each living enemy acts in stable order while the player reacts in real
 * time. Hit markers are compared against sim-time press stamps, never frames.
 */
export class Encounter {
  phase: Phase = 'enter';
  private phaseAt = 0;
  private now = 0;
  readonly player: PlayerCombat;
  private snapshot: { hp: number; energy: number };
  private fromX = 0;
  private enemyFromX: number[] = [];

  private menuLevel: 'root' | 'spirit' = 'root';
  private cursor = 0;
  private items: { id: PlayerActionId | 'spirit'; item: MenuItem }[] = [];
  private targetIdx = 0;

  private action: PlayerActionDef | null = null;
  private actStrike = 0;
  private actBolt = 0;

  private queue: number[] = [];
  private actorIdx = -1;
  private attack: EnemyAttackDef | null = null;
  private attackAt = 0;
  private strikes: StrikeState[] = [];
  private stunnedUntil = 0;
  private counterTarget = -1;
  private counterHit = false;

  private tutorialStep = 0;
  /** Combat-local clock = sim time minus accumulated hitstop. */
  private frozenTotal = 0;
  private freezeUntil = 0;
  private heldPresses: DefensePress[] = [];
  private firstParryShown = false;
  private introShown = false;
  private tipShown = false;
  private transitionIdx = -1;
  private pad = false;
  private input: Input | null = null;
  private promptShown = '';

  /** Defend prompt under the fight while a ring is closing (every enemy attack). */
  private defendPrompt(on: boolean): void {
    const text = on ? (this.input?.touchActive ? 'Jump to dodge  ·  Spirit to parry' : this.pad ? 'A dodge  ·  Y parry' : 'Space dodge  ·  Q parry') : '';
    if (text === this.promptShown) return;
    this.promptShown = text;
    this.host.hud.setPrompt(text || null);
  }

  constructor(readonly def: EncounterDef, readonly enemies: EnemyActor[], private host: EncounterHost) {
    const p = host.progress;
    this.player = {
      hp: p.hp, maxHp: p.maxHp, energy: p.energy, maxEnergy: p.maxEnergy,
      posture: 0, staggered: false, guarding: false, heavyCooldown: 0,
    };
    this.snapshot = { hp: p.hp, energy: p.energy };
  }

  get finished(): boolean { return this.phase === 'done'; }

  start(simMs: number): void {
    const { courier, rig, hud } = this.host;
    this.now = simMs;
    this.fromX = courier.x;
    this.enemyFromX = this.enemies.map((e) => e.x);
    courier.scripted = true;
    courier.combatStance = true;
    for (const e of this.enemies) e.state = 'combat';
    rig.side = this.def.cameraSide;
    rig.focus = { x: this.focusX(), y: 0 };
    const xs = [this.def.playerStageX, ...this.def.enemies.map((e) => e.stageX)];
    rig.combatSpan = Math.max(...xs) - Math.min(...xs);
    rig.combatHeight = Math.max(2.4, ...this.enemies.map((e) => e.y + e.height));
    hud.setCombat(true);
    hud.setPrompt(null);
    for (const g of this.def.grantsOnStart ?? []) {
      if (!has(this.host.progress.unlocks, g)) {
        add(this.host.progress.unlocks, g);
        hud.say(`Learned ${ACTIONS[g as PlayerActionId]?.name ?? g}.`, 3);
      }
    }
    this.go('enter');
  }

  private focusX(): number {
    const xs = [this.def.playerStageX, ...this.def.enemies.map((e) => e.stageX)];
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  }

  private go(phase: Phase): void {
    if (phase !== 'enemy') this.defendPrompt(false);
    this.phase = phase;
    this.phaseAt = this.now;
  }

  private get t(): number { return this.now - this.phaseAt; }

  // ------------------------------------------------------------------ update

  /** Freeze the combat clock briefly on impact. */
  private hitstop(ms: number): void {
    this.freezeUntil = Math.max(this.freezeUntil, this.now + this.frozenTotal + ms);
  }

  get frozen(): boolean { return this.freezeUntil > this.now + this.frozenTotal; }

  update(dt: number, simMs: number, input: Input, presses: DefensePress[]): void {
    const { courier, rig } = this.host;
    if (simMs < this.freezeUntil) {
      // hitstop: everything holds; presses made now count at the frozen instant
      this.frozenTotal += dt * 1000;
      this.now = simMs - this.frozenTotal;
      courier.animSpeed = 0;
      for (const p of presses) this.heldPresses.push({ kind: p.kind, simMs: this.now });
      return;
    }
    courier.animSpeed = 1;
    this.pad = input.padActive;
    this.input = input;
    this.now = simMs - this.frozenTotal;
    if (this.heldPresses.length) {
      presses = [...this.heldPresses, ...presses];
      this.heldPresses = [];
    }
    presses = presses.map((p) => ({ kind: p.kind, simMs: Math.min(this.now, p.simMs - this.frozenTotal) }));
    for (const e of this.enemies) e.updatePurify(dt);

    switch (this.phase) {
      case 'enter': {
        const intro = this.def.intro;
        const hold = intro ? intro.holdMs : 0;
        if (intro && this.t < hold) {
          // cinematic intro: the camera turns in slowly while the guardian is named
          rig.combatBlend = ease(this.t / (hold + ENTER_MS));
          if (!this.introShown) {
            this.introShown = true;
            this.host.hud.say(intro.line, (hold + ENTER_MS) / 1000);
            this.host.rig.addShake(0.3);
          }
          break;
        }
        const k = ease((this.t - hold) / ENTER_MS);
        if (intro) rig.combatBlend = Math.max(rig.combatBlend, k);
        rig.combatBlend = k;
        courier.x = this.fromX + (this.def.playerStageX - this.fromX) * k;
        courier.facing = 1;
        this.enemies.forEach((e, i) => {
          e.x = this.enemyFromX[i] + (e.place.stageX - this.enemyFromX[i]) * k;
          e.facing = -1;
        });
        if (this.t - hold >= ENTER_MS) this.beginPlayerTurn();
        break;
      }
      case 'menu': this.updateMenu(input); break;
      case 'target': this.updateTarget(input); break;
      case 'act': this.updateAct(); break;
      case 'skip': if (this.t > 1000) this.beginEnemyPhase(); break;
      case 'enemy': this.updateEnemy(presses); break;
      case 'transition': {
        const e = this.enemies[this.transitionIdx];
        const k = Math.min(1, this.t / TRANSITION_MS);
        if (e) e.pose.lean = -0.25 * Math.sin(k * Math.PI);
        if (this.t >= TRANSITION_MS) this.startEnemyQueue();
        break;
      }
      case 'counter': this.updateCounter(); break;
      case 'victory':
        if (this.t > 600 && this.enemies.every((e) => e.state !== 'purifying')) this.go('exit');
        break;
      case 'exit': {
        rig.combatBlend = 1 - ease(this.t / EXIT_MS);
        if (this.t >= EXIT_MS) this.finish();
        break;
      }
      case 'defeat':
      case 'done':
        break;
    }
    this.refreshHud();
  }

  // ------------------------------------------------------------ player turn

  private beginPlayerTurn(): void {
    const p = this.player;
    p.guarding = false;
    this.host.courier.clearAnim();
    if (p.heavyCooldown > 0) p.heavyCooldown--;
    if (p.staggered) {
      p.staggered = false;
      this.host.courier.play('stagger', 1000);
      this.popOnCourier('Staggered — turn lost', 'hurt');
      this.go('skip');
      return;
    }
    this.menuLevel = 'root';
    this.cursor = 0;
    this.buildMenu();
    this.go('menu');
    if (this.def.tutorial && this.tutorialStep === 0) {
      this.tutorialStep = 1;
      this.host.hud.showTip('Your turn. Choose an action with W/S and E (or the mouse). Light Strike is free and reliable.', 7);
    } else if (this.def.tip && !this.tipShown) {
      this.tipShown = true;
      this.host.hud.showTip(this.def.tip, 8);
    }
  }

  private buildMenu(): void {
    const p = this.player;
    const unlocks = this.host.progress.unlocks;
    if (this.menuLevel === 'root') {
      const techniques = SPIRIT_TECHNIQUES.filter((id) => has(unlocks, id));
      this.items = [
        { id: 'light', item: { label: ACTIONS.light.name, enabled: true, detail: ACTIONS.light.description } },
        {
          id: 'heavy', item: {
            label: ACTIONS.heavy.name, enabled: p.heavyCooldown === 0,
            detail: ACTIONS.heavy.description, reason: 'Recovering from the heavy strike — ready next turn.',
          },
        },
        {
          id: 'spirit', item: {
            label: 'Spirit ▸', enabled: techniques.length > 0,
            detail: 'Spirit techniques channelled through the staff.', reason: 'No spirit techniques learned yet.',
          },
        },
        { id: 'guard', item: { label: ACTIONS.guard.name, enabled: true, detail: ACTIONS.guard.description } },
      ];
    } else {
      this.items = SPIRIT_TECHNIQUES.filter((id) => has(unlocks, id)).map((id) => {
        const a = ACTIONS[id];
        const ok = canAfford(p, a.energyCost);
        return {
          id, item: {
            label: a.name, enabled: ok, detail: a.description,
            cost: a.energyCost === 'all' ? 'all' : `${a.energyCost} ◆`,
            reason: a.energyCost === 'all' ? 'Needs full spirit energy. Parry to restore it.' : `Needs ${a.energyCost} spirit energy. Parry to restore it.`,
          },
        };
      });
    }
    this.cursor = Math.min(this.cursor, this.items.length - 1);
    this.showMenu();
  }

  private showMenu(): void {
    const { hud } = this.host;
    hud.onMenuHover = (i) => { this.cursor = i; this.showMenu(); };
    hud.onMenuPick = (i) => { if (this.phase === 'menu') { this.cursor = i; this.confirmMenu(); } };
    hud.showMenu(this.menuLevel === 'root' ? 'Your turn' : 'Spirit techniques · Q back', this.items.map((x) => x.item), this.cursor);
  }

  private updateMenu(input: Input): void {
    const n = this.items.length;
    if (input.wasPressed('up')) { this.cursor = (this.cursor + n - 1) % n; this.showMenu(); sfx.click(); }
    if (input.wasPressed('down')) { this.cursor = (this.cursor + 1) % n; this.showMenu(); sfx.click(); }
    if (input.wasPressed('interact') || input.wasPressed('confirm')) this.confirmMenu();
    else if ((input.wasPressed('project') || input.wasPressed('back')) && this.menuLevel === 'spirit') {
      this.menuLevel = 'root';
      this.cursor = 2;
      this.buildMenu();
    }
  }

  private confirmMenu(): void {
    sfx.click(true);
    const sel = this.items[this.cursor];
    if (!sel || !sel.item.enabled) return;
    if (sel.id === 'spirit') {
      this.menuLevel = 'spirit';
      this.cursor = 0;
      this.buildMenu();
      return;
    }
    const action = ACTIONS[sel.id];
    this.action = action;
    this.host.hud.showMenu(null);
    const living = this.livingIdx();
    if (action.damageType && living.length > 1) {
      this.targetIdx = living[0];
      this.go('target');
      this.host.hud.showTip('Choose a target with A/D, confirm with E. Q to go back.', 4);
      return;
    }
    this.targetIdx = living[0] ?? 0;
    this.beginAct();
  }

  private updateTarget(input: Input): void {
    const living = this.livingIdx();
    let k = living.indexOf(this.targetIdx);
    if (input.wasPressed('left') || input.wasPressed('up')) k = (k + living.length - 1) % living.length;
    if (input.wasPressed('right') || input.wasPressed('down')) k = (k + 1) % living.length;
    this.targetIdx = living[k];
    if (input.wasPressed('interact') || input.wasPressed('confirm')) { this.host.hud.hideTip(); this.beginAct(); }
    else if (input.wasPressed('project') || input.wasPressed('back')) { this.host.hud.hideTip(); this.go('menu'); this.showMenu(); }
  }

  private beginAct(): void {
    const a = this.action!;
    const p = this.player;
    if (a.id === 'guard') {
      p.guarding = true;
      this.popOnCourier('Guarding', 'info');
    }
    if (a.energyCost !== 0) spend(p, a.energyCost);
    if (a.cooldownTurns > 0) p.heavyCooldown = a.cooldownTurns + 1;
    const first = a.strikes[0]?.atMs ?? a.durationMs * 0.5;
    const kind = a.id === 'guard' ? 'guard' : a.id === 'heavy' ? 'heavy' : a.spirit ? 'cast' : 'light';
    this.host.courier.play(kind, a.durationMs, first);
    this.actStrike = 0;
    this.actBolt = 0;
    if (a.id === 'guard') sfx.play('dodge', { rate: 0.7, vol: 0.6 });
    if (a.id === 'passage_of_souls') {
      sfx.play('passage');
      sfx.duck(2.5);
      this.host.hud.say('Every ribbon on the road answers at once.', 2.2);
      this.host.effects.pulse(this.host.courier.x, this.host.courier.y + 1.2, GOLD, 3.5, 1.2);
    }
    this.go('act');
  }

  private updateAct(): void {
    const a = this.action!;
    const { courier } = this.host;
    const target = this.enemies[this.targetIdx];
    const t = this.t;
    // staff lunge or spirit cast pose
    if (a.lunge && target) {
      // dash in during the wind-up, strike, then step back
      const reach = target.x - 2.0 - this.def.playerStageX;
      const firstAt = a.strikes[0].atMs;
      const out = ease(t / (firstAt * 0.8));
      const back = ease((t - (a.durationMs - 300)) / 300);
      courier.poseOffset.x = reach * (out - back);
    }
    // spirit bolts leave the staff head shortly before each impact
    if (a.spirit && target) {
      const travel = a.id === 'passage_of_souls' ? 420 : 200;
      while (this.actBolt < a.strikes.length && t >= a.strikes[this.actBolt].atMs - travel) {
        this.actBolt++;
        if (a.id !== 'passage_of_souls') sfx.play('bolt', { vary: 2, vol: a.id === 'spirit_barrage' ? 0.7 : 1 });
        const fx = this.host.effects;
        const sx = courier.x + 0.7, sy = courier.y + 2.0;
        const tx = target.x - 0.3, ty = target.centreY;
        const col = a.id === 'soul_fracture' ? GOLD : SPIRIT;
        const n = a.id === 'passage_of_souls' ? 9 : 1;
        for (let i = 0; i < n; i++) fx.bolt(sx, sy + (i - (n - 1) / 2) * 0.25, tx, ty, col, travel / 1000, n > 1 ? 0.6 : 1);
      }
    }
    while (this.actStrike < a.strikes.length && t >= a.strikes[this.actStrike].atMs) {
      const s = a.strikes[this.actStrike++];
      if (target && target.alive && a.damageType) {
        const dealt = hitEnemy(target.combat, a.damageType, s.hp, s.posture);
        target.hitFlash();
        target.pose.flinch = 1;
        const big = a.id === 'heavy' || a.id === 'passage_of_souls';
        if (a.id === 'soul_fracture') sfx.play('stagger', { rate: 1.15 });
        else if (a.id === 'heavy') sfx.play('heavy', { vary: 1 });
        else if (a.spirit) sfx.play('hit', { rate: 1.3, vol: 0.6, vary: 2 });
        else sfx.play('hit', { vary: 2 });
        this.host.rig.addShake(big ? 1 : 0.4);
        this.hitstop(big ? STOP.heavy : STOP.hit);
        const fx = this.host.effects;
        const hx = target.x - 0.3, hy = target.centreY;
        if (a.id === 'soul_fracture') {
          // the stance cracks: gold shards and a hard ring
          fx.burst(hx, hy, GOLD, 18, 7, 0, 0.2);
          fx.slash(hx, hy, 1, GOLD, 1.5, 1.2);
          fx.slash(hx, hy, -1, GOLD, 1.3, 0.4);
          fx.pulse(hx, hy, GOLD, 2.2, 0.5);
        } else if (a.id === 'passage_of_souls') {
          fx.burst(hx, hy, SPIRIT, 30, 8, 0, 0.24);
          fx.burst(hx, hy, GOLD, 20, 5, 0, 0.18);
          fx.pulse(hx, hy, SPIRIT, 4.5, 1.1);
          fx.pulse(hx, hy, GOLD, 3, 0.8);
        } else if (a.spirit) {
          fx.burst(hx, hy, SPIRIT, a.id === 'spirit_barrage' ? 7 : 12, 5, 1);
          fx.pulse(hx, hy, SPIRIT, a.id === 'spirit_barrage' ? 1.1 : 1.6);
        } else {
          fx.burst(hx, hy, INK, big ? 16 : 10, big ? 6.5 : 5, 1);
          fx.slash(hx - 0.2, hy + 0.1, 1, '#FFF6E0', big ? 1.7 : 1.3, big ? -0.6 : -0.3);
        }
        const mult = target.def.multipliers[a.damageType];
        this.popAt(target.x, target.centreY + 0.6, `${dealt.hp}${mult > 1 ? ' !' : mult < 1 ? ' ·resisted' : ''}`, 'dmg');
        if (!target.alive) {
          sfx.play('purify', { delay: 0.12 });
          target.startPurify();
          this.host.effects.pulse(target.x, target.centreY, GOLD, 2.8, 1.2);
          this.host.effects.burst(target.x, target.centreY, GOLD, 18, 3, 0, 0.16);
          if (this.livingIdx().length === 0) return this.victory();
        }
      }
    }
    for (const e of this.enemies) e.pose.flinch = Math.max(0, e.pose.flinch - 0.08);
    if (t >= a.durationMs) {
      courier.poseOffset.x = 0;
      courier.poseOffset.y = 0;
      courier.poseOffset.lean = 0;
      if (a.id !== 'guard') courier.clearAnim();
      for (const e of this.enemies) {
        if (e.alive && settleStagger(e.combat, e.def.maxPosture)) this.staggerPop(e);
      }
      this.beginEnemyPhase();
    }
  }

  // ------------------------------------------------------------- enemy turn

  private beginEnemyPhase(): void {
    // boss phase changes happen here: after the player's action, before any strike
    for (const i of this.livingIdx()) {
      const e = this.enemies[i];
      const next = advancePhase(e.combat);
      if (next) {
        this.transitionIdx = i;
        e.setRing(null);
        this.host.hud.say(next.line, TRANSITION_MS / 1000 + 1.5);
        sfx.play('phase');
        sfx.duck(3);
        this.host.rig.addShake(0.7);
        this.host.effects.pulse(e.x, e.centreY, '#9FE3EA', 4, 1.2);
        this.host.effects.burst(e.x, e.centreY, '#302E34', 24, 6, 0, 0.2);
        this.popAt(e.x, e.centreY + 1.6, 'The guardian changes', 'info');
        this.go('transition');
        return;
      }
    }
    this.startEnemyQueue();
  }

  private startEnemyQueue(): void {
    this.queue = this.livingIdx();
    this.go('enemy');
    this.nextEnemy();
    if (this.def.tutorial && this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.host.hud.showTip('Enemy turn. When the gold ring closes: Space to dodge, or Q to parry (tighter timing, restores spirit).', 8);
    }
  }

  private nextEnemy(): void {
    this.actorIdx = this.queue.shift() ?? -1;
    this.attack = null;
    if (this.actorIdx < 0) return this.endEnemyPhase();
    const e = this.enemies[this.actorIdx];
    if (!e.alive) return this.nextEnemy();
    if (e.combat.staggered) {
      e.combat.staggered = false;
      this.stunnedUntil = this.now + 900;
      this.popAt(e.x, e.centreY + 1, 'Reeling — skips its turn', 'info');
      return;
    }
    this.attack = e.def.attacks[nextAttack(e.combat)];
    this.attackAt = this.now;
    const w = this.host.windows;
    this.strikes = this.attack.strikes.map((s, i, arr) => {
      const marker = this.attackAt + s.atMs;
      const prev = i === 0 ? this.attackAt + 200 : this.attackAt + arr[i - 1].atMs + w.dodgeMs;
      return { markerMs: marker, zoneStart: prev, zoneEnd: marker + w.dodgeMs, attempt: null, outcome: null, applied: false, rang: false };
    });
    this.popAt(e.x, e.centreY + 1.2, this.attack.name, 'info');
  }

  private updateEnemy(presses: DefensePress[]): void {
    const { courier } = this.host;
    if (this.actorIdx < 0) return;
    const e = this.enemies[this.actorIdx];
    if (!this.attack) {
      if (this.now >= this.stunnedUntil) this.nextEnemy();
      return;
    }

    // one resolved attempt per strike: the first press inside its zone counts
    for (const press of presses) {
      const s = this.strikes.find((st) => !st.attempt && press.simMs >= st.zoneStart && press.simMs <= st.zoneEnd);
      if (!s) continue;
      s.attempt = press;
      s.outcome = judgePress(press.kind, press.simMs - s.markerMs, this.host.windows);
    }

    // poses and ring for the next unresolved strike
    const pending = this.strikes.find((s) => !s.applied && s.markerMs > this.now);
    if (pending) {
      const toImpact = pending.markerMs - this.now;
      e.setRing(toImpact <= RING_LEAD_MS ? 1 - toImpact / RING_LEAD_MS : null, toImpact <= this.host.windows.dodgeMs);
      this.defendPrompt(toImpact <= RING_LEAD_MS);
      if (toImpact <= RING_LEAD_MS && !pending.rang) {
        pending.rang = true;
        sfx.play('telegraph', { rate: e.def.phases?.length ? 0.8 : 1 });
      }
      const wind = toImpact < 550 ? 1 - toImpact / 550 : 0;
      e.pose.lean = -0.3 * wind;
      e.pose.arm = -2.0 * ease(wind * 1.4);
    } else {
      e.setRing(null);
      this.defendPrompt(false);
      e.pose.lean *= 0.85;
      e.pose.arm *= 0.85;
    }
    // lunge toward the courier for 250 ms after each impact
    const lastImpact = Math.max(-Infinity, ...this.strikes.filter((s) => s.markerMs <= this.now).map((s) => s.markerMs));
    const sinceImpact = this.now - lastImpact;
    e.pose.x = sinceImpact < 250 ? -0.9 : e.pose.x * 0.85;
    if (sinceImpact < 160) e.pose.arm = 0.5;

    // apply strikes once their outcome is known
    for (const s of this.strikes) {
      if (s.applied) continue;
      const decided = s.attempt !== null;
      if (this.now < s.markerMs) break;
      if (!decided && this.now < s.zoneEnd) break;
      s.applied = true;
      const outcome = s.outcome ?? 'fail';
      s.outcome = outcome;
      const strikeDef = this.attack.strikes[this.strikes.indexOf(s)];
      const r = strikePlayer(this.player, strikeDef, outcome);
      e.setRing(null);
      const fx = this.host.effects;
      const cx = courier.x + 0.6, cy = courier.y + 1.4;
      if (this.attack.id === 'stomp' || this.attack.id === 'gate_fall' || this.attack.id === 'toll') {
        // heavy ground strikes throw radial dust and shake the frame whatever the outcome
        const gx = e.x - 0.9, dust = e.def.floating ? '#CFE9F0' : '#A89878';
        fx.burst(gx, 0.15, dust, 14, 5, 0, 0.3);
        fx.burst(gx, 0.15, dust, 6, 3, -1, 0.16);
        this.host.rig.addShake(0.6);
      }
      if (outcome === 'parry') {
        e.combat.posture = Math.min(e.def.maxPosture, e.combat.posture + PARRY_POSTURE_TO_ATTACKER);
        this.popOnCourier(r.energyGain ? 'PARRY  +1 ◆' : 'PARRY', 'parry');
        courier.play('parry', 260);
        sfx.play('parry', { vary: 1 });
        this.input?.rumble(0.6, 0.15, 90);
        fx.burst(cx + 0.3, cy, GOLD, 10, 6, 0.5, 0.16);
        fx.spark(cx + 0.35, cy, GOLD);
        fx.pulse(cx + 0.3, cy, GOLD, 1.4, 0.35);
        this.hitstop(STOP.parry);
        this.host.rig.addShake(0.5);
        if (this.def.tutorial && !this.firstParryShown) {
          this.firstParryShown = true;
          this.host.hud.showTip('Parry restores spirit energy. Parry every strike of one attack to earn a free counter.', 6);
        }
      } else if (outcome === 'dodge') {
        this.popOnCourier('DODGE', 'dodge');
        courier.play('dodge', 320);
        sfx.play('dodge', { vary: 2 });
        fx.afterimage(courier.view, '#E8DCC4', 1.2);
        courier.poseOffset.x = -0.9;
        fx.burst(courier.x, courier.y + 0.1, '#A89878', 6, 2.5, -1, 0.14);
      } else {
        this.popOnCourier(`-${r.hpLoss}${this.player.guarding ? ' (guarded)' : ''}`, 'hurt');
        if (!this.player.guarding) courier.play('hit', 380);
        sfx.play('hurt', { vol: this.player.guarding ? 0.6 : 1, rate: this.player.guarding ? 1.2 : 1, vary: 1 });
        this.input?.rumble(0.3, this.player.guarding ? 0.25 : 0.7, this.player.guarding ? 110 : 200);
        fx.burst(cx, cy, this.player.guarding ? INK : BLOOD, this.player.guarding ? 6 : 10, 4.5, -1, 0.18);
        if (this.player.guarding) fx.guardArc(cx + 0.15, cy - 0.35, 1, '#E8DCC4');
        this.hitstop(STOP.hurt);
        this.host.rig.addShake(0.8);
        if (this.player.hp <= 0) return this.defeat();
      }
    }
    courier.poseOffset.x *= 0.9;
    courier.poseOffset.lean *= 0.88;

    const last = this.attack.strikes[this.attack.strikes.length - 1];
    if (this.strikes.every((s) => s.applied) && this.now >= this.attackAt + last.atMs + this.attack.recoverMs) {
      e.pose.lean = 0;
      e.pose.x = 0;
      e.pose.arm = 0;
      const outcomes = this.strikes.map((s) => s.outcome ?? 'fail');
      if (earnsCounter(outcomes) && e.alive) {
        this.counterTarget = this.actorIdx;
        this.counterHit = false;
        courier.play('counter', 700, 230);
        this.go('counter');
        this.popOnCourier('COUNTER', 'parry');
        return;
      }
      if (settleStagger(e.combat, e.def.maxPosture)) this.staggerPop(e);
      this.nextEnemy();
    }
  }

  private updateCounter(): void {
    const { courier } = this.host;
    const target = this.enemies[this.counterTarget];
    const t = this.t;
    const reach = target.x - 2.0 - this.def.playerStageX;
    courier.poseOffset.x = reach * (ease(t / 200) - ease((t - 450) / 250));
    if (!this.counterHit && t >= 230) {
      this.counterHit = true;
      const d = hitEnemy(target.combat, 'physical', COUNTER.hp, COUNTER.posture);
      target.hitFlash();
      target.pose.flinch = 1;
      this.host.rig.addShake(1);
      this.hitstop(STOP.counter);
      sfx.play('heavy', { rate: 1.1 });
      this.host.effects.burst(target.x - 0.3, target.centreY, GOLD, 16, 6.5, 1);
      this.host.effects.slash(target.x - 0.5, target.centreY + 0.1, 1, GOLD, 1.7, -0.5);
      this.popAt(target.x, target.centreY + 0.6, `${d.hp}`, 'dmg');
      if (!target.alive) {
        sfx.play('purify', { delay: 0.12 });
        target.startPurify();
        this.host.effects.pulse(target.x, target.centreY, GOLD, 2.8, 1.2);
        this.host.effects.burst(target.x, target.centreY, GOLD, 18, 3, 0, 0.16);
        if (this.livingIdx().length === 0) return this.victory();
      }
    }
    if (t >= 700) {
      courier.poseOffset.x = 0;
      if (target.alive && settleStagger(target.combat, target.def.maxPosture)) this.staggerPop(target);
      this.go('enemy');
      this.nextEnemy();
    }
  }

  private endEnemyPhase(): void {
    if (settleStagger(this.player, PLAYER_MAX_POSTURE)) {
      this.popOnCourier('Posture broken!', 'hurt');
      this.host.effects.stagger(this.host.courier.x, this.host.courier.y + 2.1, '#C9503C');
      sfx.play('stagger', { rate: 0.8 });
      this.host.courier.play('stagger', 1000);
    }
    this.beginPlayerTurn();
  }

  // ------------------------------------------------------------ resolution

  private staggerPop(e: EnemyActor): void {
    this.popAt(e.x, e.centreY + 1, 'Staggered!', 'parry');
    this.host.effects.stagger(e.x, e.y + e.height + 0.35, GOLD);
    sfx.play('stagger');
    this.input?.rumble(0.5, 0.5, 160);
  }

  private victory(): void {
    const { courier, hud } = this.host;
    courier.poseOffset.x = courier.poseOffset.y = courier.poseOffset.lean = 0;
    hud.showMenu(null);
    hud.hideTip();
    for (const e of this.enemies) e.setRing(null);
    this.go('victory');
    hud.say(this.def.victoryLine ?? (this.enemies.length > 1 ? 'Released. Go on, all of you.' : 'Released. Go on — the river remembers the way.'), 3.5);
  }

  private finish(): void {
    const { courier, progress, hud, rig } = this.host;
    rig.combatBlend = 0;
    courier.combatStance = false;
    courier.clearAnim();
    courier.animSpeed = 1;
    add(progress.resolved, this.def.id);
    progress.hp = this.player.hp;
    progress.energy = this.player.energy;
    courier.scripted = false;
    courier.place(courier.x, courier.y);
    hud.setCombat(false);
    this.go('done');
  }

  private defeat(): void {
    const { hud } = this.host;
    hud.showMenu(null);
    hud.hideTip();
    for (const e of this.enemies) e.setRing(null);
    this.go('defeat');
    sfx.play('defeat');
    sfx.duck(4, 0.2);
    hud.showOverlay('The thread slips', 'Try again with your strength partly gathered, or return to the last sanctuary.', [
      { label: 'Retry encounter', onClick: () => this.retry() },
      { label: 'Return to sanctuary', onClick: () => { hud.hideOverlay(); this.host.returnToSanctuary(); } },
    ]);
  }

  /** Restore the pre-encounter snapshot without replaying the intro. */
  retry(): void {
    const { hud, courier } = this.host;
    hud.hideOverlay();
    // a retry never strands a player who arrived nearly spent (GD-07: losing teaches, it doesn't trap)
    const floor = retryFloor(this.player.maxHp, this.player.maxEnergy);
    Object.assign(this.player, {
      hp: Math.max(this.snapshot.hp, floor.hp), energy: Math.max(this.snapshot.energy, floor.energy), posture: 0,
      staggered: false, guarding: false, heavyCooldown: 0,
    });
    this.enemies.forEach((e) => {
      e.reset();
      e.x = e.prevX = e.place.stageX;
      e.pose.x = e.pose.lean = e.pose.flinch = 0;
    });
    courier.x = this.def.playerStageX;
    courier.poseOffset.x = courier.poseOffset.y = courier.poseOffset.lean = 0;
    this.beginPlayerTurn();
  }

  // -------------------------------------------------------------- helpers

  private livingIdx(): number[] {
    return this.enemies.map((e, i) => (e.alive ? i : -1)).filter((i) => i >= 0);
  }

  private popAt(x: number, y: number, text: string, cls: string): void {
    const s = this.host.toScreen(x, y);
    this.host.hud.pop(text, s.x, s.y, cls);
  }

  private popOnCourier(text: string, cls: string): void {
    const c = this.host.courier;
    this.popAt(c.x, c.y + 2.6, text, cls);
  }

  private refreshHud(): void {
    const p = this.player;
    const { hud } = this.host;
    hud.setResources(p.hp, p.maxHp, p.energy, p.maxEnergy, p.posture, PLAYER_MAX_POSTURE);
    const activeIdx = this.phase === 'enemy' ? this.actorIdx : -1;
    hud.setEnemies(this.enemies.filter((e) => e.state !== 'gone').map((e) => ({
      name: e.def.name,
      hp: e.combat.hp, maxHp: e.def.maxHp,
      posture: e.combat.posture, maxPosture: e.def.maxPosture,
      weakness: e.inspected ? e.def.weakness : null,
      targeted: this.phase === 'target' && this.enemies.indexOf(e) === this.targetIdx,
      active: this.enemies.indexOf(e) === activeIdx,
      staggered: e.combat.staggered,
    })));
  }
}
