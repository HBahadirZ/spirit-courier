import { sfx } from '../audio/sfx';
/** DOM HUD: resources, prompts, subtitles, feedback, combat menu, overlays. */

export interface MenuItem {
  label: string;
  detail?: string;
  enabled: boolean;
  reason?: string;
  cost?: string;
}

export interface OverlayButton { label: string; onClick: () => void }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, parent?: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

/** Keyboard wording → standard controller wording, longest phrases first. */
const PAD_WORDS: [string, string][] = [
  ['A / D to walk · Space to jump', 'Stick to walk · A to jump'],
  ['W or Space to climb · S to let go', 'A to climb · down to let go'],
  ['Choose an action with W/S and E (or the mouse)', 'Choose an action with the d-pad and X'],
  ['Choose a target with A/D, confirm with E. Q to go back.', 'Choose a target with the d-pad, confirm with X. B to go back.'],
  ['Space to dodge, or Q to parry', 'A to dodge, or Y to parry'],
  ['Hold E', 'Hold X'],
  ['E — ', 'X — '],
  ['(Q)', '(Y)'],
  ['Q to project', 'Y to project'],
  ['Q to return', 'Y to return'],
];

/** Keyboard wording → on-screen button wording, longest phrases first. */
const TOUCH_WORDS: [string, string][] = [
  ['A / D to walk · Space to jump', 'Hold ◀ ▶ to walk · tap Jump to jump'],
  ['W or Space to climb · S to let go', 'Jump to climb · ▼ to let go'],
  ['Choose an action with W/S and E (or the mouse)', 'Tap an action'],
  ['Choose a target with A/D, confirm with E. Q to go back.', 'Choose a target with ◀ ▶, confirm with Act. Spirit goes back.'],
  ['Space to dodge, or Q to parry', 'Jump to dodge, or Spirit to parry'],
  ['Hold E', 'Hold Act'],
  ['E — ', 'Act — '],
  ['(Q)', '(Spirit)'],
  ['Q to project', 'Spirit to project'],
  ['Q to return', 'Spirit to return'],
];

export class Hud {
  private root: HTMLDivElement;
  private resources: HTMLDivElement;
  private hpFill: HTMLDivElement;
  private hpText: HTMLSpanElement;
  private postureRow: HTMLDivElement;
  private postureFill: HTMLDivElement;
  private pips: HTMLDivElement;
  private prompt: HTMLDivElement;
  private subtitle: HTMLDivElement;
  private tip: HTMLDivElement;
  private menu: HTMLDivElement;
  private menuTitle: HTMLDivElement;
  private menuList: HTMLDivElement;
  private menuReason: HTMLDivElement;
  private enemyPanel: HTMLDivElement;
  private popLayer: HTMLDivElement;
  private overlay: HTMLDivElement;
  private overlayCard: HTMLDivElement;
  private mode: HTMLDivElement;
  private subtitleTimer = 0;
  private tipTimer = 0;
  onMenuPick: ((index: number) => void) | null = null;
  onMenuHover: ((index: number) => void) | null = null;

  constructor() {
    this.root = el('div', 'hud-root', document.body);

    this.resources = el('div', 'res', this.root);
    const hpRow = el('div', 'res-row', this.resources);
    el('span', 'res-label', hpRow).textContent = 'Life';
    const hpBar = el('div', 'bar hp', hpRow);
    this.hpFill = el('div', 'fill', hpBar);
    this.hpText = el('span', 'res-num', hpRow);
    const enRow = el('div', 'res-row', this.resources);
    el('span', 'res-label', enRow).textContent = 'Spirit';
    this.pips = el('div', 'pips', enRow);
    this.postureRow = el('div', 'res-row', this.resources);
    el('span', 'res-label', this.postureRow).textContent = 'Posture';
    const pBar = el('div', 'bar posture', this.postureRow);
    this.postureFill = el('div', 'fill', pBar);

    this.mode = el('div', 'mode', this.root);

    this.prompt = el('div', 'prompt', this.root);
    this.subtitle = el('div', 'subtitle', this.root);
    this.tip = el('div', 'tip', this.root);

    this.menu = el('div', 'menu', this.root);
    this.menuTitle = el('div', 'menu-title', this.menu);
    this.menuList = el('div', 'menu-list', this.menu);
    this.menuReason = el('div', 'menu-reason', this.menu);

    this.enemyPanel = el('div', 'enemies', this.root);
    this.popLayer = el('div', 'pops', this.root);

    this.overlay = el('div', 'overlay', this.root);
    this.overlayCard = el('div', 'card', this.overlay);

    this.showMenu(null);
    this.setCombat(false);
    this.hideOverlay();
  }

  update(dt: number): void {
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitle.classList.remove('show');
    }
    if (this.tipTimer > 0) {
      this.tipTimer -= dt;
      if (this.tipTimer <= 0) this.tip.classList.remove('show');
    }
  }

  setResources(hp: number, maxHp: number, energy: number, maxEnergy: number, posture: number, maxPosture: number): void {
    this.hpFill.style.width = `${(100 * hp) / maxHp}%`;
    this.hpText.textContent = `${hp}/${maxHp}`;
    if (this.pips.childElementCount !== maxEnergy) {
      this.pips.innerHTML = '';
      for (let i = 0; i < maxEnergy; i++) el('div', 'pip', this.pips);
    }
    Array.from(this.pips.children).forEach((c, i) => c.classList.toggle('on', i < energy));
    this.postureFill.style.width = `${(100 * posture) / maxPosture}%`;
    this.postureFill.parentElement!.classList.toggle('near', posture / maxPosture >= 0.75);
  }

  setCombat(on: boolean): void {
    this.root.classList.toggle('in-combat', on);
    this.postureRow.style.display = on ? '' : 'none';
    if (!on) this.enemyPanel.innerHTML = '';
  }

  setMode(text: string): void {
    this.mode.textContent = this.keys(text);
    this.mode.classList.toggle('show', text.length > 0);
  }

  setPrompt(text: string | null): void {
    this.prompt.textContent = text ? this.keys(text) : '';
    this.prompt.classList.toggle('show', !!text);
  }

  say(text: string, seconds = 4): void {
    this.subtitle.textContent = text;
    this.subtitle.classList.add('show');
    this.subtitleTimer = seconds;
  }

  /** Set once on-screen touch controls appear: key names in tips become button names. */
  touchMode = false;

  /** Set while a controller is the active input: key names become pad buttons. */
  padMode = false;

  private keys(text: string): string {
    const table = this.touchMode ? TOUCH_WORDS : this.padMode ? PAD_WORDS : null;
    return table ? table.reduce((t, [k, v]) => t.split(k).join(v), text) : text;
  }

  /** Paper wash that lifts off a new chapter, with its number and name set large. */
  chapterCard(num: number, name: string): void {
    const old = this.root.querySelector('.chapter-card');
    old?.remove();
    const card = el('div', 'chapter-card', this.root);
    el('div', 'cc-num', card).textContent = `Chapter ${['One', 'Two', 'Three', 'Four'][num - 1] ?? num}`;
    el('div', 'cc-name', card).textContent = name;
    card.addEventListener('animationend', (e) => { if (e.target === card) card.remove(); });
  }

  showTip(text: string, seconds = 6): void {
    this.tip.textContent = this.keys(text);
    this.tip.classList.add('show');
    this.tipTimer = seconds;
  }

  hideTip(): void { this.tipTimer = 0; this.tip.classList.remove('show'); }

  /** Floating feedback at a screen position (pixels). */
  pop(text: string, sx: number, sy: number, cls = ''): void {
    const p = el('div', `pop ${cls}`, this.popLayer);
    p.textContent = text;
    p.style.left = `${sx}px`;
    p.style.top = `${sy}px`;
    setTimeout(() => p.remove(), 1100);
  }

  showMenu(title: string | null, items: MenuItem[] = [], cursor = 0): void {
    if (title === null) {
      this.menu.classList.remove('show');
      return;
    }
    this.menu.classList.add('show');
    this.menuTitle.textContent = title;
    this.menuList.innerHTML = '';
    items.forEach((it, i) => {
      const b = el('button', 'menu-item', this.menuList);
      b.type = 'button';
      if (!it.enabled) b.classList.add('disabled');
      if (i === cursor) b.classList.add('active');
      const name = el('span', 'mi-name', b);
      name.textContent = it.label;
      if (it.cost) el('span', 'mi-cost', b).textContent = it.cost;
      b.addEventListener('mouseenter', () => this.onMenuHover?.(i));
      b.addEventListener('click', (e) => { e.preventDefault(); this.onMenuPick?.(i); });
    });
    const cur = items[cursor];
    this.menuReason.textContent = cur ? (cur.enabled ? cur.detail ?? '' : cur.reason ?? '') : '';
  }

  setEnemies(list: { name: string; hp: number; maxHp: number; posture: number; maxPosture: number; weakness: string | null; targeted: boolean; active: boolean; staggered: boolean }[]): void {
    this.enemyPanel.innerHTML = '';
    for (const e of list) {
      const row = el('div', 'enemy', this.enemyPanel);
      if (e.targeted) row.classList.add('targeted');
      if (e.active) row.classList.add('active');
      const head = el('div', 'enemy-head', row);
      el('span', 'enemy-name', head).textContent = e.name + (e.staggered ? ' · staggered' : '');
      const w = el('span', `weak ${e.weakness ?? 'unknown'}`, head);
      w.textContent = e.weakness === 'physical' ? 'Weak: staff' : e.weakness === 'spiritual' ? 'Weak: spirit' : 'Weakness ?';
      const hb = el('div', 'bar hp', row);
      el('div', 'fill', hb).style.width = `${(100 * e.hp) / e.maxHp}%`;
      const pb = el('div', 'bar posture', row);
      el('div', 'fill', pb).style.width = `${(100 * e.posture) / e.maxPosture}%`;
      if (!e.staggered && e.posture / e.maxPosture >= 0.75) pb.classList.add('near');
    }
  }

  /** `art` is trusted inline SVG authored in src/ui/vignettes.ts. */
  showOverlay(title: string, body: string, buttons: OverlayButton[], cls = '', art?: string): void {
    this.overlay.className = `overlay show ${cls}`;
    this.overlayCard.innerHTML = art ?? '';
    el('h2', '', this.overlayCard).textContent = title;
    if (body) {
      for (const para of body.split('\n')) el('p', '', this.overlayCard).textContent = para;
    }
    const row = el('div', 'buttons', this.overlayCard);
    buttons.forEach((b, i) => {
      const btn = el('button', '', row);
      btn.type = 'button';
      btn.textContent = b.label;
      btn.addEventListener('click', (e) => { e.preventDefault(); sfx.click(true); b.onClick(); });
      if (i === 0) setTimeout(() => btn.focus(), 0);
    });
  }

  /** Controller / keyboard navigation for overlay buttons: move focus by `dir`. */
  moveOverlayFocus(dir: 1 | -1): void {
    const btns = [...this.overlayCard.querySelectorAll('button')];
    if (!btns.length) return;
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    btns[(i + dir + btns.length) % btns.length].focus();
    sfx.click();
  }

  /** Press the focused overlay button (or the first one). */
  activateOverlay(): void {
    const btns = [...this.overlayCard.querySelectorAll('button')];
    const focused = btns.find((b) => b === document.activeElement) ?? btns[0];
    focused?.click();
  }

  hideOverlay(): void { this.overlay.className = 'overlay'; }
  get overlayOpen(): boolean { return this.overlay.classList.contains('show'); }
}
