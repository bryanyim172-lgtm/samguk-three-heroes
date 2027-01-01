export type PlayerCombatState = 'idle' | 'move' | 'attack' | 'dodge' | 'hit' | 'dead';

export class PlayerCombatSystem {
  state: PlayerCombatState = 'idle';
  stamina = 100;
  readonly maxStamina = 100;
  private stateTimer = 0;
  private attackCooldown = 0;
  private dodgeCooldown = 0;
  private skillCooldown = 0;
  private combo = 0;
  private comboWindow = 0;

  tick(dt: number): void {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt);
    this.stateTimer = Math.max(0, this.stateTimer - dt);
    if (this.stateTimer === 0 && (this.state === 'attack' || this.state === 'dodge' || this.state === 'hit')) {
      this.state = 'idle';
    }
    if (this.state !== 'dodge' && this.state !== 'dead') {
      this.stamina = Math.min(this.maxStamina, this.stamina + 18 * dt);
    }
  }

  setMoving(moving: boolean): void {
    if (this.state !== 'idle' && this.state !== 'move') return;
    this.state = moving ? 'move' : 'idle';
  }

  get comboStep(): number { return this.combo; }

  tryAttack(): number {
    if (this.attackCooldown > 0 || this.state === 'hit' || this.state === 'dodge' || this.state === 'dead') return 0;
    this.combo = this.comboWindow > 0 ? (this.combo % 3) + 1 : 1;
    this.comboWindow = 0.82;
    this.attackCooldown = this.combo === 3 ? 0.52 : 0.34;
    this.state = 'attack';
    this.stateTimer = 0.78;
    return [0, 18, 21, 27][this.combo];
  }

  trySkill(): number {
    if (this.skillCooldown > 0 || this.stamina < 45 || this.state === 'hit' || this.state === 'dodge' || this.state === 'dead') return 0;
    this.stamina -= 45;
    this.skillCooldown = 3.5;
    this.state = 'attack';
    this.stateTimer = 0.78;
    this.comboWindow = 0;
    return 30;
  }

  tryDodge(): boolean {
    if (this.dodgeCooldown > 0 || this.stamina < 30 || this.state === 'hit' || this.state === 'dead') return false;
    this.stamina -= 30;
    this.dodgeCooldown = 0.72;
    this.state = 'dodge';
    this.stateTimer = 0.36;
    return true;
  }

  receiveHit(): boolean {
    if (this.isInvulnerable() || this.state === 'hit' || this.state === 'dead') return false;
    this.state = 'hit';
    this.stateTimer = 0.5;
    this.comboWindow = 0;
    return true;
  }

  isInvulnerable(): boolean { return this.state === 'dodge'; }
  isDodging(): boolean { return this.state === 'dodge'; }

  revive(): void {
    this.state = 'idle';
    this.stateTimer = 0;
    this.stamina = this.maxStamina;
  }
}
