import type { Input } from './core/input';
import type { Stage } from './render/stage';
import type { Hud } from './ui/hud';
import { CameraRig } from './render/cameraRig';
import { Effects } from './render/effects';
import { PuzzleFeedback } from './world/puzzleFeedback';
import { Backdrop } from './world/backdrop';
import { Level } from './world/level';
import { Courier } from './player/courier';
import { Spirit } from './player/spirit';
import { EnemyActor } from './combat/enemyActor';
import { Encounter, type DefensePress } from './combat/encounter';
import { DEFAULT_WINDOWS, WIDE_WINDOWS, PLAYER_MAX_POSTURE } from './combat/rules';
import { ENEMIES } from './content/enemies';
import { CHAPTER_1 } from './content/chapter1';
import { RIBBONBANK } from './content/palettes';
import type { ChapterDef } from './content/types';
import { add, clearProgress, cloneProgress, has, loadProgress, newProgress, saveProgress, type Progress } from './core/save';

type Mode = 'title' | 'explore' | 'spirit' | 'combat' | 'memory' | 'chapterEnd';

const SETTINGS_KEY = 'spirit-courier.settings';
interface Settings { wideTiming: boolean; reducedMotion: boolean }

const INSPECT_RANGE = 3;
const INTERACT_RANGE = 1.4;

export class Game {
  private mode: Mode = 'title';
  private paused = false;
  private rig = new CameraRig();
  private effects = new Effects();
  private backdrop: Backdrop;
  private chapter: ChapterDef = CHAPTER_1;
  private progress: Progress;
  private level!: Level;
  private puzzles!: PuzzleFeedback;
  private courier: Courier;
  private spirit = new Spirit();
  private actors = new Map<string, EnemyActor[]>();
  private encounter: Encounter | null = null;
  private storySeen = new Set<string>();
  private time = 0;
  private settings: Settings;

  constructor(private stage: Stage, private input: Input, private hud: Hud) {
    const pal = RIBBONBANK;
    this.backdrop = new Backdrop(stage, pal);
    this.courier = new Courier();
    stage.scene.add(this.backdrop.root, this.courier.view, this.spirit.view, this.spirit.tetherLine, this.effects.root);
    this.settings = loadSettings();
    this.rig.reducedMotion = this.settings.reducedMotion;
    this.progress = loadProgress() ?? newProgress(this.chapter.id, this.chapter.spawnX);
    this.loadChapter(cloneProgress(this.progress));
    this.showTitle();
    window.addEventListener('blur', () => this.autoPause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
  }

  // ------------------------------------------------------------ lifecycle

  private loadChapter(p: Progress): void {
    this.progress = p;
    if (this.level) {
      this.stage.scene.remove(this.level.root, this.level.spiritRoot);
      this.level.dispose();
    }
    for (const list of this.actors.values()) for (const a of list) this.stage.scene.remove(a.view);
    this.actors.clear();
    this.encounter = null;

    this.level = new Level(this.chapter, RIBBONBANK, this.progress);
    this.stage.scene.add(this.level.root, this.level.spiritRoot);
    this.puzzles = new PuzzleFeedback(this.chapter, this.level, this.effects, this.rig, this.hud);
    for (const enc of this.chapter.encounters) {
      if (has(p.resolved, enc.id)) continue;
      const list = enc.enemies.map((pl) => new EnemyActor(ENEMIES[pl.enemy], pl, RIBBONBANK.ink));
      list.forEach((a) => {
        a.inspected = has(p.flags, `inspect.${enc.id}`);
        this.stage.scene.add(a.view);
      });
      this.actors.set(enc.id, list);
    }
    this.spirit.release();
    this.setSpiritView(false);
    this.courier.scripted = false;
    this.courier.place(p.spawnX, p.spawnY);
    this.rig.combatBlend = 0;
    this.rig.snap(p.spawnX, 0);
    this.hud.setCombat(false);
    this.hud.showMenu(null);
    this.hud.setMode('');
  }

  private showTitle(): void {
    this.mode = 'title';
    const saved = loadProgress();
    const buttons = [];
    if (saved) buttons.push({ label: 'Continue', onClick: () => this.begin(false) });
    buttons.push({ label: saved ? 'New journey' : 'Begin', onClick: () => this.begin(true) });
    this.hud.showOverlay('Spirit Courier', 'A courier of lost souls follows his sister\'s ribbons toward a crossing that has closed.\nKeyboard: A/D move · Space jump · E interact · Q project spirit · Esc pause', buttons, 'title');
  }

  private begin(fresh: boolean): void {
    if (fresh) {
      clearProgress();
      this.storySeen.clear();
      this.loadChapter(newProgress(this.chapter.id, this.chapter.spawnX));
    } else {
      this.loadChapter(loadProgress() ?? newProgress(this.chapter.id, this.chapter.spawnX));
      // a continued game should not replay the opening lines
      for (const s of this.chapter.story) if (s.atX < this.progress.spawnX) this.storySeen.add(s.id);
    }
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'explore';
  }

  returnToSanctuary(): void {
    this.loadChapter(loadProgress() ?? newProgress(this.chapter.id, this.chapter.spawnX));
    this.input.flush();
    this.mode = 'explore';
  }

  // ---------------------------------------------------------------- pause

  private autoPause(): void {
    if (!this.paused && (this.mode === 'explore' || this.mode === 'spirit' || this.mode === 'combat') && !this.hud.overlayOpen) {
      this.setPaused(true);
    }
  }

  private setPaused(on: boolean): void {
    this.paused = on;
    this.input.flush();
    if (!on) { this.hud.hideOverlay(); return; }
    const s = this.settings;
    this.hud.showOverlay('Paused', '', [
      { label: 'Resume', onClick: () => this.setPaused(false) },
      { label: `Timing windows: ${s.wideTiming ? 'Wide' : 'Standard'}`, onClick: () => { s.wideTiming = !s.wideTiming; saveSettings(s); this.setPaused(true); } },
      { label: `Camera shake: ${s.reducedMotion ? 'Off' : 'On'}`, onClick: () => { s.reducedMotion = !s.reducedMotion; this.rig.reducedMotion = s.reducedMotion; saveSettings(s); this.setPaused(true); } },
      { label: 'Restart from sanctuary', onClick: () => { this.paused = false; this.hud.hideOverlay(); this.returnToSanctuary(); } },
    ]);
  }

  // --------------------------------------------------------------- update

  update(dt: number, simMs: number): void {
    this.input.beginStep();
    this.hud.update(dt);
    if (this.input.wasPressed('pause') && this.mode !== 'title' && (this.paused || !this.hud.overlayOpen)) {
      this.setPaused(!this.paused);
      return;
    }
    if (this.paused) return;
    this.time += dt;

    switch (this.mode) {
      case 'explore': this.updateExplore(dt, simMs); break;
      case 'spirit': this.updateSpirit(dt); break;
      case 'combat': this.updateCombat(dt, simMs); break;
      case 'memory':
        if (this.input.wasPressed('interact') || this.input.wasPressed('confirm')) this.closeMemory();
        break;
      default: break;
    }
  }

  private updateExplore(dt: number, simMs: number): void {
    const c = this.courier;
    const p = this.progress;
    if (this.rig.revealing) {
      // hold the player still while the camera shows what changed
      c.freeze();
      this.level.update(dt, c.box);
      this.patrol(dt);
      this.hud.setPrompt(null);
      return;
    }
    c.update(dt, this.input, this.level);
    this.level.update(dt, c.box);
    this.patrol(dt);
    this.puzzles.update(dt, c.x, true);

    let prompt: string | null = null;

    // sanctuary
    for (const s of this.chapter.sanctuaries) {
      if (Math.abs(c.x - s.x) < INTERACT_RANGE && c.grounded) {
        prompt = 'E — Rest at the cairn';
        if (this.input.wasPressed('interact')) this.rest(s.id, s.x);
      }
    }

    // projection
    if (this.input.wasPressed('project')) {
      if (c.canProject) {
        this.enterSpirit();
        return;
      }
      prompt = 'Stand still on solid ground to project';
    }

    // encounters trigger in physical form only
    for (const enc of this.chapter.encounters) {
      if (has(p.resolved, enc.id) || !this.actors.has(enc.id)) continue;
      if (c.x >= enc.triggerX && c.grounded) {
        this.startEncounter(enc.id, simMs);
        return;
      }
    }

    // story and tutorial prompts
    for (const s of this.chapter.story) {
      if (!this.storySeen.has(s.id) && c.x >= s.atX) {
        this.storySeen.add(s.id);
        this.hud.say(s.text, s.seconds ?? 4);
      }
    }
    if (!prompt) {
      const m = this.chapter.prompts.find((pm) => c.x >= pm.atX && c.x < pm.untilX && !this.promptDone(pm.id));
      if (m) prompt = m.text;
    }
    this.hud.setPrompt(prompt);
    this.hud.setResources(p.hp, p.maxHp, p.energy, p.maxEnergy, 0, PLAYER_MAX_POSTURE);

    if (c.x >= this.chapter.exitX) this.chapterEnd();
  }

  private promptDone(id: string): boolean {
    const p = this.progress;
    if (id === 'push') return this.level.gateSolved || this.level.blockOnPlate();
    if (id === 'project') return this.level.bridgeActive;
    if (id === 'inspect') return has(p.flags, 'inspect.enc01') || has(p.resolved, 'enc01');
    if (id === 'inspect2') return has(p.flags, 'inspect.enc02') || has(p.resolved, 'enc02');
    return false;
  }

  private patrol(dt: number): void {
    for (const list of this.actors.values()) for (const a of list) a.updatePatrol(dt);
  }

  private enterSpirit(): void {
    const c = this.courier;
    c.freeze();
    this.spirit.project(c.x, c.y, c.facing);
    this.setSpiritView(true);
    this.mode = 'spirit';
    this.hud.setMode('SPIRIT · Q to return');
    this.hud.setPrompt(null);
  }

  private leaveSpirit(): void {
    this.spirit.release();
    this.setSpiritView(false);
    this.mode = 'explore';
    this.hud.setMode('');
  }

  private setSpiritView(on: boolean): void {
    this.stage.spiritVeil.visible = on;
    this.level.setSpiritView(on);
    for (const list of this.actors.values()) for (const a of list) a.setWeaknessVisible(on);
  }

  private updateSpirit(dt: number): void {
    const s = this.spirit;
    if (this.rig.revealing) {
      this.level.update(dt, this.courier.box);
      this.puzzles.update(dt, this.courier.x, false);
      return;
    }
    s.update(dt, this.input, this.level);
    this.level.update(dt, this.courier.box);
    this.patrol(dt);
    this.puzzles.update(dt, this.courier.x, true);
    if (this.input.wasPressed('project')) { this.leaveSpirit(); return; }

    const sc = s.centre();
    let prompt: string | null = null;

    // anchor (PUZ-02)
    const a = this.chapter.anchor;
    if (!this.level.bridgeActive && Math.hypot(sc.x - a.x, sc.y - a.y) < INTERACT_RANGE) {
      prompt = 'E — Wake the anchor';
      if (this.input.wasPressed('interact')) {
        this.level.activateFlag(a.flag);
        this.level.setSpiritView(true);
        this.rig.addShake(0.4);
        this.hud.say('The anchor wakes. A bridge of old ribbon settles over the water.', 4);
      }
    }

    // memories (PUZ-06)
    for (const m of this.chapter.memories) {
      if (Math.hypot(sc.x - m.x, sc.y - m.y) < INTERACT_RANGE) {
        prompt = has(this.progress.memories, m.id) ? 'E — Recall the memory' : 'E — Touch the memory';
        if (this.input.wasPressed('interact')) this.openMemory(m.id);
      }
    }

    // pre-combat inspection (GD-07): reading the weakness persists for the fight
    for (const [encId, list] of this.actors) {
      for (const actor of list) {
        if (actor.inspected || actor.state !== 'patrol') continue;
        if (Math.hypot(sc.x - actor.x, sc.y - actor.centreY) < INSPECT_RANGE) {
          actor.inspected = true;
          add(this.progress.flags, `inspect.${encId}`);
          actor.setWeaknessVisible(true);
          this.hud.say(`${actor.def.name}: ${actor.def.weaknessHint}`, 6);
        }
      }
    }

    if (!prompt && s.distanceFromBody() > 7.2) prompt = 'The tether is at its limit';
    this.hud.setPrompt(prompt);
  }

  private rest(id: string, x: number): void {
    const p = this.progress;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    p.spawnX = x;
    p.spawnY = 0;
    this.level.markSanctuaryUsed(id);
    const ok = saveProgress(p);
    this.hud.say(ok ? 'Rested. Life and spirit restored — progress saved.' : 'Rested. (Saving is unavailable in this browser.)', 3.5);
  }

  private openMemory(id: string): void {
    const m = this.chapter.memories.find((x) => x.id === id)!;
    add(this.progress.memories, id);
    this.mode = 'memory';
    this.hud.setPrompt(null);
    this.hud.showOverlay(m.title, m.text, [{ label: 'Continue', onClick: () => this.closeMemory() }], 'memory');
  }

  private closeMemory(): void {
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'spirit';
  }

  private chapterEnd(): void {
    this.mode = 'chapterEnd';
    this.hud.setPrompt(null);
    const p = this.progress;
    p.spawnX = this.chapter.exitX - 2;
    saveProgress(p);
    const memories = `${p.memories.length} of ${this.chapter.memories.length} memories found.`;
    this.hud.showOverlay('Chapter 1 — Ribbonbank', `The ribbons climb toward the Veiled Grove.\n${memories}\nThis is the greybox vertical slice; Chapter 2 is next.`, [
      { label: 'Play again', onClick: () => this.begin(true) },
    ]);
  }

  // --------------------------------------------------------------- combat

  private startEncounter(id: string, simMs: number): void {
    const def = this.chapter.encounters.find((e) => e.id === id)!;
    const enemies = this.actors.get(id)!;
    this.encounter = new Encounter(def, enemies, {
      courier: this.courier,
      rig: this.rig,
      effects: this.effects,
      hud: this.hud,
      progress: this.progress,
      windows: this.settings.wideTiming ? WIDE_WINDOWS : DEFAULT_WINDOWS,
      toScreen: (x, y) => this.stage.toScreen(x, y),
      returnToSanctuary: () => this.returnToSanctuary(),
    });
    this.mode = 'combat';
    this.hud.setPrompt(null);
    this.input.flush();
    this.encounter.start(simMs);
  }

  private updateCombat(dt: number, simMs: number): void {
    const enc = this.encounter!;
    // convert this step's presses to sim-time stamps (frame-rate independent)
    const wallNow = performance.now();
    const presses: DefensePress[] = [];
    for (const st of this.input.stamps()) {
      if (st.action !== 'jump' && st.action !== 'project') continue;
      const at = Math.min(simMs, Math.max(simMs - 120, simMs - (wallNow - st.time)));
      presses.push({ kind: st.action === 'jump' ? 'dodge' : 'parry', simMs: at });
    }
    // scripted courier: only advances its animation clock and interpolation history
    this.courier.update(dt, this.input, this.level);
    for (const list of this.actors.values()) for (const e of list) e.prevX = e.x;
    enc.update(dt, simMs, this.input, presses);
    if (enc.finished) {
      const id = enc.def.id;
      for (const a of this.actors.get(id) ?? []) this.stage.scene.remove(a.view);
      this.actors.delete(id);
      this.encounter = null;
      this.mode = 'explore';
      this.input.flush();
    }
  }

  // --------------------------------------------------------------- render

  render(alpha: number, frameDt: number): void {
    const t = this.time;
    const frozen = this.encounter?.frozen ?? false;
    if (!this.paused && !frozen) this.effects.update(frameDt);
    this.courier.syncView(alpha, t, frameDt);
    if (this.spirit.active) this.spirit.syncView(alpha, t);
    for (const list of this.actors.values()) for (const a of list) a.syncView(alpha, t);
    const target = this.mode === 'spirit'
      ? { x: this.spirit.x, y: this.spirit.y, facing: 0 }
      : { x: this.courier.x, y: this.courier.y, facing: this.courier.facing };
    if (this.encounter) this.rig.focus = { x: this.rig.focus.x, y: 0 };
    this.rig.update(this.paused ? 0 : frameDt, target);
    this.rig.apply(this.stage.camera);
    this.backdrop.update(this.stage.camera.position.x, t, this.rig.combatBlend);
    this.stage.render();
  }
}

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    return { wideTiming: !!s.wideTiming, reducedMotion: !!s.reducedMotion };
  } catch {
    return { wideTiming: false, reducedMotion: false };
  }
}

function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
