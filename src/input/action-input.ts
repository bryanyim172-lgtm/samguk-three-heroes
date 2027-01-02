export type MoveVector = { x: number; y: number };

export class ActionInput {
  private readonly keys = new Set<string>();
  private touch: MoveVector = { x: 0, y: 0 };
  private previousPadAttack = false;
  private previousPadDodge = false;
  private previousPadSkill = false;

  constructor(private readonly onAttack: () => void, private readonly onDodge: () => void, private readonly onSkill: () => void = () => {}) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clear);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    this.keys.add(key);
    if (event.code === 'Space' || key === 'j') this.onAttack();
    if (key === 'shift' || key === 'k') this.onDodge();
    if (key === 'e' || key === 'q') this.onSkill();
  };

  private handleKeyUp = (event: KeyboardEvent): void => { this.keys.delete(event.key.toLowerCase()); };
  private clear = (): void => { this.keys.clear(); this.touch = { x: 0, y: 0 }; };

  setTouchMove(x: number, y: number): void { this.touch = { x, y }; }

  readMove(): MoveVector {
    let x = this.touch.x + (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
    let y = this.touch.y + (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) - (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0);
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const axisX = Math.abs(pad.axes[0] ?? 0) > 0.18 ? pad.axes[0] : 0;
      const axisY = Math.abs(pad.axes[1] ?? 0) > 0.18 ? pad.axes[1] : 0;
      x += axisX;
      y += axisY;
      const attack = !!pad.buttons[0]?.pressed;
      const dodge = !!pad.buttons[1]?.pressed;
      const skill = !!pad.buttons[2]?.pressed;
      if (attack && !this.previousPadAttack) this.onAttack();
      if (dodge && !this.previousPadDodge) this.onDodge();
      if (skill && !this.previousPadSkill) this.onSkill();
      this.previousPadAttack = attack;
      this.previousPadDodge = dodge;
      this.previousPadSkill = skill;
    } else {
      this.previousPadAttack = false;
      this.previousPadDodge = false;
      this.previousPadSkill = false;
    }
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clear);
  }
}
