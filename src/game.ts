import type { Input } from './core/input';
import type { Stage } from './render/stage';
import type { Hud } from './ui/hud';
import { CameraRig } from './render/cameraRig';
import { Effects } from './render/effects';
import { PuzzleFeedback } from './world/puzzleFeedback';
import { Backdrop } from './world/backdrop';
import { Level } from './world/level';
import { Ending } from './world/ending';
import { TITLE_MARK, VIGNETTES } from './ui/vignettes';
import { Courier } from './player/courier';
import { Spirit } from './player/spirit';
import { EnemyActor } from './combat/enemyActor';
import { Encounter, type DefensePress } from './combat/encounter';
import { DEFAULT_WINDOWS, WIDE_WINDOWS, PLAYER_MAX_POSTURE } from './combat/rules';
import { enemyFor } from './content/enemies';
import { chapterById, FIRST_CHAPTER, THEME_PALETTE } from './content/chapters';
import type { ChapterDef, SwitchDef, ThemeId } from './content/types';
import { ACTIONS } from './content/actions';
import { sfx, type AmbienceName, type MusicName } from './audio/sfx';
import { add, clearProgress, cloneProgress, has, loadProgress, newProgress, saveProgress, type Progress } from './core/save';

type Mode = 'title' | 'explore' | 'spirit' | 'combat' | 'memory' | 'card' | 'chapterEnd' | 'ending' | 'credits';

const SETTINGS_KEY = 'spirit-courier.settings';
interface Settings { wideTiming: boolean; reducedMotion: boolean; volume: number; muted: boolean; music: number; effects: number }
const THEME_AMBIENCE: Record<ThemeId, AmbienceName> = { ribbonbank: 'amb_river', grove: 'amb_grove', crossing: 'amb_heights' };
const PATH_DUST: Record<ThemeId, string> = { ribbonbank: '#EFE4C8', grove: '#D6E0D2', crossing: '#F4EFF6' };
const THEME_MUSIC: Record<ThemeId, MusicName> = { ribbonbank: 'explore_ribbonbank', grove: 'explore_grove', crossing: 'explore_crossing' };

const INSPECT_RANGE = 3;
const INTERACT_RANGE = 1.4;

export class Game {
  private mode: Mode = 'title';
  private paused = false;
  /** seconds the skip key has been held during the ending */
  private skipHold = 0;
  private rig = new CameraRig();
  private effects = new Effects();
  private backdrop: Backdrop;
  private chapter: ChapterDef = chapterById(FIRST_CHAPTER);
  private progress: Progress;
  private level!: Level;
  private puzzles!: PuzzleFeedback;
  private courier: Courier;
  private spirit = new Spirit();
  private actors = new Map<string, EnemyActor[]>();
  private encounter: Encounter | null = null;
  private ending: Ending | null = null;
  private storySeen = new Set<string>();
  private time = 0;
  private settings: Settings;

  constructor(private stage: Stage, private input: Input, private hud: Hud) {
    this.backdrop = new Backdrop(stage, THEME_PALETTE[this.chapter.theme], this.chapter.theme);
    this.courier = new Courier();
    stage.scene.add(this.backdrop.root, this.courier.view, this.spirit.view, this.spirit.tetherLine, this.effects.root);
    this.settings = loadSettings();
    this.rig.reducedMotion = this.settings.reducedMotion;
    sfx.setVolume(this.settings.volume);
    sfx.setMuted(this.settings.muted);
    sfx.setMusicVolume(this.settings.music);
    sfx.setSfxVolume(this.settings.effects);
    this.progress = loadProgress() ?? newProgress(FIRST_CHAPTER, chapterById(FIRST_CHAPTER).spawnX);
    this.loadChapter(cloneProgress(this.progress));
    this.showTitle();
    window.addEventListener('blur', () => this.autoPause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
  }

  // ------------------------------------------------------------ lifecycle

  private loadChapter(p: Progress): void {
    this.progress = p;
    const ch = chapterById(p.chapter);
    if (ch.theme !== this.chapter.theme) {
      this.stage.scene.remove(this.backdrop.root);
      this.backdrop.dispose();
      this.backdrop = new Backdrop(this.stage, THEME_PALETTE[ch.theme], ch.theme);
      this.stage.scene.add(this.backdrop.root);
    }
    this.stage.setSky(THEME_PALETTE[ch.theme].sky);
    this.chapter = ch;
    sfx.ambience(THEME_AMBIENCE[ch.theme]);
    sfx.setMusic(THEME_MUSIC[ch.theme]);
    sfx.surface = ch.theme === 'grove' ? 'moss' : ch.theme === 'crossing' ? 'stone' : 'earth';
    const pal = THEME_PALETTE[ch.theme];
    if (this.level) {
      this.stage.scene.remove(this.level.root, this.level.spiritRoot);
      this.level.dispose();
    }
    for (const list of this.actors.values()) for (const a of list) { this.stage.scene.remove(a.view); a.dispose(); }
    this.actors.clear();
    this.encounter = null;
    if (this.ending) {
      this.stage.scene.remove(this.ending.root);
      this.ending.dispose();
      this.ending = null;
    }
    if (ch.ending) {
      this.ending = new Ending(ch.ending, pal.ink);
      this.ending.setOpen(has(p.resolved, ch.ending.after));
      this.stage.scene.add(this.ending.root);
    }
    this.rig.wide = 0;
    this.stage.setDawn(0);

    this.level = new Level(this.chapter, pal, this.progress);
    this.stage.scene.add(this.level.root, this.level.spiritRoot);
    this.puzzles = new PuzzleFeedback(this.level, this.effects, this.rig, this.hud);
    for (const enc of this.chapter.encounters) {
      if (has(p.resolved, enc.id)) continue;
      const list = enc.enemies.map((pl) => new EnemyActor(enemyFor(pl), pl, pal.ink));
      list.forEach((a) => {
        a.inspected = has(p.flags, `inspect.${enc.id}`);
        this.stage.scene.add(a.view);
      });
      this.actors.set(enc.id, list);
    }
    this.spirit.release();
    this.courier.kneeling = false;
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
    this.hud.showOverlay('Spirit Courier', 'A courier of lost souls follows his sister\'s ribbons toward a crossing that has closed.\nKeyboard: A/D move · Space jump · E interact · Q project spirit · Esc pause\nController: stick move · A jump · X interact · Y project spirit · Start pause', buttons, 'title', TITLE_MARK);
  }

  private begin(fresh: boolean): void {
    if (fresh) {
      clearProgress();
      this.storySeen.clear();
      this.loadChapter(this.freshProgress());
      this.hud.chapterCard(this.chapter.number, this.chapter.name);
    } else {
      this.loadChapter(loadProgress() ?? this.freshProgress());
      // a continued game should not replay the opening lines
      for (const s of this.chapter.story) if (s.atX < this.progress.spawnX) this.storySeen.add(s.id);
      this.hud.chapterCard(this.chapter.number, this.chapter.name);
    }
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'explore';
  }

  private freshProgress(): Progress {
    return newProgress(FIRST_CHAPTER, chapterById(FIRST_CHAPTER).spawnX);
  }

  returnToSanctuary(): void {
    this.loadChapter(loadProgress() ?? this.freshProgress());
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
    sfx.setPaused(on);
    if (!on) { this.hud.hideOverlay(); return; }
    const s = this.settings;
    const canHint = this.mode === 'explore' || this.mode === 'spirit';
    this.hud.showOverlay('Paused', '', [
      { label: 'Resume', onClick: () => this.setPaused(false) },
      ...(canHint ? [{ label: 'Hint', onClick: () => this.askHint() }] : []),
      { label: `Timing windows: ${s.wideTiming ? 'Wide' : 'Standard'}`, onClick: () => { s.wideTiming = !s.wideTiming; saveSettings(s); this.setPaused(true); } },
      { label: `Camera shake: ${s.reducedMotion ? 'Off' : 'On'}`, onClick: () => { s.reducedMotion = !s.reducedMotion; this.rig.reducedMotion = s.reducedMotion; saveSettings(s); this.setPaused(true); } },
      { label: `Volume: ${s.muted ? 'Muted' : `${Math.round(s.volume * 100)}%`}`, onClick: () => this.cycleVolume() },
      ...(sfx.hasMusic ? [{ label: `Music: ${Math.round(s.music * 100)}%`, onClick: () => this.cycleLevel('music') }] : []),
      { label: `Effects: ${Math.round(s.effects * 100)}%`, onClick: () => this.cycleLevel('effects') },
      { label: 'Restart from sanctuary', onClick: () => { this.paused = false; this.hud.hideOverlay(); this.returnToSanctuary(); } },
    ], 'pause');
  }

  /** Volume steps 100 → 80 → 60 → 40 → 20 → muted → 100. */
  private cycleVolume(): void {
    const s = this.settings;
    if (s.muted) { s.muted = false; s.volume = 1; }
    else if (s.volume <= 0.21) s.muted = true;
    else s.volume = Math.round((s.volume - 0.2) * 10) / 10;
    sfx.setVolume(s.volume);
    sfx.setMuted(s.muted);
    saveSettings(s);
    this.setPaused(true);
    sfx.click(true);
  }

  /** Music / effects steps 100 → 80 → … → 0 → 100. */
  private cycleLevel(which: 'music' | 'effects'): void {
    const s = this.settings;
    s[which] = s[which] <= 0.01 ? 1 : Math.round((s[which] - 0.2) * 10) / 10;
    sfx.setMusicVolume(s.music);
    sfx.setSfxVolume(s.effects);
    saveSettings(s);
    this.setPaused(true);
    sfx.click(true);
  }

  private askHint(): void {
    this.setPaused(false);
    if (!this.puzzles.requestHint(this.courier.x)) {
      this.hud.showTip('Nothing here needs solving. Follow the ribbons onward — east, toward the light.', 6);
    }
  }

  // --------------------------------------------------------------- update

  update(dt: number, simMs: number): void {
    this.input.beginStep();
    this.hud.padMode = this.input.padActive;
    this.hud.update(dt);
    if (this.input.wasPressed('pause') && this.mode !== 'title' && (this.paused || !this.hud.overlayOpen)) {
      this.setPaused(!this.paused);
      return;
    }
    // overlays (title, pause, defeat, credits) are driven by d-pad / stick / W-S and E or A
    if (this.hud.overlayOpen && this.mode !== 'memory' && this.mode !== 'card') {
      const i = this.input;
      if (i.wasPressed('up') || i.wasPressed('left')) this.hud.moveOverlayFocus(-1);
      else if (i.wasPressed('down') || i.wasPressed('right')) this.hud.moveOverlayFocus(1);
      else if (i.wasPressed('interact') || i.wasPressed('confirm') || (i.padActive && i.wasPressed('jump'))) {
        i.flush();
        this.hud.activateOverlay();
        return;
      }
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
      case 'card':
        if (this.input.wasPressed('interact') || this.input.wasPressed('confirm')) this.closeCard();
        break;
      case 'ending': this.updateEnding(dt); break;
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
    if (c.landedHard > 0) {
      // a hard landing kicks up a low fan of dust either side of the feet
      const k = c.landedHard, dust = PATH_DUST[this.chapter.theme];
      this.effects.dust(c.x, c.y, dust, k);
      c.landedHard = 0;
    }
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

    // story milestones: unlocks and permanent increases, once, before any rest (beat sheet)
    for (const m of this.chapter.milestones) {
      if (c.x >= m.atX && !has(p.flags, `ms.${m.id}`)) {
        this.grantMilestone(m.id);
        return;
      }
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
      const m = this.chapter.prompts.find((pm) => c.x >= pm.atX && c.x < pm.untilX && !(pm.doneWhen && this.level.holds(pm.doneWhen)));
      if (m) prompt = m.text;
    }
    this.hud.setPrompt(prompt);
    this.hud.setResources(p.hp, p.maxHp, p.energy, p.maxEnergy, 0, PLAYER_MAX_POSTURE);

    const zone = this.chapter.scenic?.find((z) => c.x >= z.fromX && c.x < z.toX);
    this.rig.wide = zone && !this.encounter ? zone.wide : 0;
    const end = this.chapter.ending;
    if (end && this.ending && has(p.resolved, end.after) && c.x >= end.triggerX && c.grounded) {
      this.startEnding();
      return;
    }
    if (c.x >= this.chapter.exitX) this.chapterEnd();
  }

  // --------------------------------------------------------------- ending

  private startEnding(): void {
    this.mode = 'ending';
    this.hud.setPrompt(null);
    this.hud.setResources(this.progress.hp, this.progress.maxHp, this.progress.energy, this.progress.maxEnergy, 0, PLAYER_MAX_POSTURE);
    this.courier.freeze();
    this.input.flush();
    this.ending!.start();
    sfx.setMusic('ending');
    this.skipHold = 0;
    this.hud.showTip('Hold E to skip the ending', 4);
    // the journey is complete: a later Continue lands back at the last sanctuary, so keep the save as is
  }

  private updateEnding(dt: number): void {
    // hold (not tap) so a stray press left over from walking in never skips it
    this.skipHold = this.input.isHeld('interact') || this.input.isHeld('confirm') ? this.skipHold + dt : 0;
    if (this.skipHold > 0.8) {
      this.hud.hideTip();
      this.showCredits();
      return;
    }
    const done = this.ending!.update(dt, { courier: this.courier, rig: this.rig, effects: this.effects, stage: this.stage, hud: this.hud });
    this.level.update(dt, this.courier.box);
    if (done) this.showCredits();
  }

  private showCredits(): void {
    sfx.play('purify', { rate: 0.8 });
    this.mode = 'credits';
    const p = this.progress;
    let found = 0;
    let total = 0;
    for (const id of ['c1', 'c2', 'c3']) {
      const ch = chapterById(id);
      total += ch.memories.length;
      found += ch.memories.filter((m) => has(p.memories, m.id)).length;
    }
    this.hud.showOverlay('Spirit Courier', [
      'Mara crossed at dawn. The ribbons stay tied along the river for whoever walks it next.',
      `Memories gathered: ${found} of ${total}.`,
      'Made in five days for OpenGame Jam #1.',
      'Built with Three.js · sound effects made with ElevenLabs.',
      'Thank you for playing.',
    ].join('\n'), [
      { label: 'Play again', onClick: () => this.begin(true) },
    ], 'title credits', TITLE_MARK);
  }

  private patrol(dt: number): void {
    for (const list of this.actors.values()) for (const a of list) a.updatePatrol(dt);
  }

  private enterSpirit(): void {
    const c = this.courier;
    c.freeze();
    c.kneeling = true;
    this.spirit.project(c.x, c.y, c.facing, this.level);
    sfx.play('spirit_out');
    this.setSpiritView(true);
    this.mode = 'spirit';
    this.hud.setMode('SPIRIT · Q to return');
    this.hud.setPrompt(null);
  }

  private leaveSpirit(): void {
    this.spirit.release();
    this.courier.kneeling = false;
    sfx.play('spirit_in');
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

    // spirit switches: anchors, shrine latches, crossing seals (PUZ-02/03/04/05)
    for (const sw of this.chapter.switches) {
      if (this.level.flag(sw.flag) || Math.hypot(sc.x - sw.x, sc.y - sw.y) >= INTERACT_RANGE) continue;
      prompt = sw.prompt;
      if (this.input.wasPressed('interact')) this.activateSwitch(sw);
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
    sfx.play('rest');
    sfx.duck(2);
    this.courier.play('bow', 900);
    this.effects.risingRing(x, 1.6, '#F1C76A');
    const ok = saveProgress(p);
    this.hud.say(ok ? 'Rested. Life and spirit restored — progress saved.' : 'Rested. (Saving is unavailable in this browser.)', 3.5);
  }

  private openMemory(id: string): void {
    const m = this.chapter.memories.find((x) => x.id === id)!;
    add(this.progress.memories, id);
    this.mode = 'memory';
    sfx.play('memory');
    this.hud.setPrompt(null);
    this.hud.showOverlay(m.title, m.text, [{ label: 'Continue', onClick: () => this.closeMemory() }], 'memory', VIGNETTES[m.id]);
  }

  private closeMemory(): void {
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'spirit';
  }

  private activateSwitch(sw: SwitchDef): void {
    this.level.activateFlag(sw.flag);
    sfx.play('anchor');
    this.level.setSpiritView(true);
    this.rig.addShake(0.4);
    this.hud.say(sw.line, 4);
    this.puzzles.onSwitch(sw);
  }

  /** Apply a story milestone once: unlocks plus max HP/energy, raising current values by the gain. */
  private grantMilestone(id: string): void {
    const m = this.chapter.milestones.find((x) => x.id === id)!;
    const p = this.progress;
    add(p.flags, `ms.${m.id}`);
    for (const u of m.unlocks) add(p.unlocks, u);
    if (m.maxHp) { p.maxHp += m.maxHp; p.hp += m.maxHp; }
    if (m.maxEnergy) { p.maxEnergy += m.maxEnergy; p.energy += m.maxEnergy; }
    const lines = [m.text];
    for (const u of m.unlocks) lines.push(`Learned ${ACTIONS[u].name}: ${ACTIONS[u].description}`);
    if (m.maxHp) lines.push(`Maximum life +${m.maxHp}.`);
    if (m.maxEnergy) lines.push(`Maximum spirit energy +${m.maxEnergy}.`);
    this.courier.freeze();
    this.mode = 'card';
    this.hud.setPrompt(null);
    this.effects.pulse(this.courier.x, this.courier.y + 1.2, '#F1C76A', 3, 1.2);
    this.hud.showOverlay(m.title, lines.join('\n'), [{ label: 'Continue', onClick: () => this.closeCard() }], 'memory');
  }

  private closeCard(): void {
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'explore';
  }

  private chapterEnd(): void {
    this.mode = 'chapterEnd';
    this.hud.setPrompt(null);
    this.courier.freeze();
    const ch = this.chapter;
    const p = this.progress;
    const found = ch.memories.filter((m) => has(p.memories, m.id)).length;
    const memories = ch.memories.length ? `${found} of ${ch.memories.length} memories found here.` : '';
    const title = `Chapter ${ch.number} — ${ch.name}`;
    if (ch.next) {
      this.hud.showOverlay(title, [ch.exitText, memories].filter(Boolean).join('\n'), [
        { label: 'Continue', onClick: () => this.enterNextChapter() },
      ], 'memory');
    } else {
      this.hud.showOverlay(title, [ch.exitText, memories].filter(Boolean).join('\n'), [
        { label: 'Play again', onClick: () => this.begin(true) },
      ], 'title');
    }
  }

  /** Chapter transitions keep state in memory with no refill; the next sanctuary saves (beat sheet). */
  private enterNextChapter(): void {
    const next = chapterById(this.chapter.next!);
    const p = cloneProgress(this.progress);
    p.chapter = next.id;
    p.spawnX = next.spawnX;
    p.spawnY = 0;
    this.loadChapter(p);
    this.hud.hideOverlay();
    this.input.flush();
    this.mode = 'explore';
    this.hud.chapterCard(next.number, next.name);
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
    sfx.setMusic(enemies.some((e) => e.def.phases?.length) ? 'boss' : 'combat');
    this.rig.wide = 0;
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
      for (const a of this.actors.get(id) ?? []) { this.stage.scene.remove(a.view); a.dispose(); }
      this.actors.delete(id);
      this.encounter = null;
      if (this.ending && this.chapter.ending?.after === id && has(this.progress.resolved, id)) this.ending.setOpen(true);
      this.mode = 'explore';
      sfx.setMusic(THEME_MUSIC[this.chapter.theme]);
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
    this.ending?.sync(t);
    const target = this.mode === 'spirit'
      ? { x: this.spirit.x, y: this.spirit.y, facing: 0 }
      : this.mode === 'title'
        // title: look up the river with the courier small on the left, drifting slowly
        ? { x: this.courier.x + 3.5 + Math.sin(t * 0.12) * 0.6, y: this.courier.y, facing: 1 }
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
    const volume = typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : 0.8;
    const lvl = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
    return { wideTiming: !!s.wideTiming, reducedMotion: !!s.reducedMotion, volume, muted: !!s.muted, music: lvl(s.music, 0.7), effects: lvl(s.effects, 1) };
  } catch {
    return { wideTiming: false, reducedMotion: false, volume: 0.8, muted: false, music: 0.7, effects: 1 };
  }
}

function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
