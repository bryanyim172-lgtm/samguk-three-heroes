import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export class WarriorVisual {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private activeName = '';
  private activeLoop = true;
  private readonly rightUpperArm: THREE.Object3D | null;
  private readonly rightLowerArm: THREE.Object3D | null;
  private readonly rightWeapon: THREE.Object3D | null;
  private swingTimer = -1;
  private swingDuration = 0.52;

  constructor(model: THREE.Object3D, clips: THREE.AnimationClip[], targetHeight: number, tint?: number) {
    const bounds = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.001, bounds.max.y - bounds.min.y);
    const scale = targetHeight / height;
    const center = bounds.getCenter(new THREE.Vector3());
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    if (tint !== undefined) {
      const tintColor = new THREE.Color(tint);
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const applyTint = (source: THREE.Material): THREE.Material => {
          const material = source.clone();
          const colorMaterial = material as THREE.Material & { color?: THREE.Color };
          colorMaterial.color?.lerp(tintColor, 0.24);
          return material;
        };
        object.material = Array.isArray(object.material)
          ? object.material.map(applyTint)
          : applyTint(object.material);
        object.castShadow = true;
        object.receiveShadow = true;
      });
    } else {
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
    }
    this.root.add(model);
    // Keep direct references to the weapon arm so attacks remain visibly readable
    // even on devices where a glTF animation clip is delayed or partially skipped.
    this.rightUpperArm = model.getObjectByName('UpperArm.R') ?? null;
    this.rightLowerArm = model.getObjectByName('LowerArm.R') ?? null;
    this.rightWeapon = model.getObjectByName('Weapon.R') ?? null;
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
  }

  play(name: string, loop = true): void {
    const next = this.actions.get(name);
    if (!next) return;
    const previous = this.actions.get(this.activeName);
    // One-shot attacks must restart even when the same combo animation is
    // selected again after the previous swing has finished.
    if (this.activeName === name && this.activeLoop === loop && loop) return;
    // Stop any stale fade/weight state before replaying a one-shot clip.
    // This also makes repeated taps on the same combo clip restart reliably.
    next.stop();
    next.reset();
    next.enabled = true;
    next.paused = false;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(1);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    if (previous && previous !== next) {
      next.crossFadeFrom(previous, 0.07, false).play();
    } else {
      next.play();
    }
    this.activeName = name;
    this.activeLoop = loop;
  }

  playAttack(comboStep: number): void {
    this.swingTimer = 0;
    this.swingDuration = comboStep % 3 === 0 ? 0.62 : 0.52;
    const pattern = comboStep % 2 === 0 ? /^sword_attack2$/i : /^sword_attack$/i;
    const name = [...this.actions.keys()].find((candidate) => pattern.test(candidate));
    if (!name) {
      this.playForState('attack');
      return;
    }

    // Attack clips animate the whole rig. Stop the locomotion/idle action
    // completely so its arm tracks cannot blend over the sword swing.
    for (const action of this.actions.values()) action.stop();
    const attack = this.actions.get(name)!;
    attack.reset();
    attack.enabled = true;
    attack.paused = false;
    attack.setEffectiveWeight(1);
    attack.setEffectiveTimeScale(1);
    attack.setLoop(THREE.LoopOnce, 1);
    attack.clampWhenFinished = true;
    attack.play();
    this.activeName = name;
    this.activeLoop = false;
  }

  attachToBone(object: THREE.Object3D, boneName: string): boolean {
    this.root.updateWorldMatrix(true, true);
    const bone = this.root.getObjectByName(boneName);
    if (!bone) return false;
    bone.attach(object);
    return true;
  }

  setWeaponColor(color: number): void {
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !/warrior_sword/i.test(object.name)) return;
      const tint = (source: THREE.Material): THREE.Material => {
        const material = source.clone() as THREE.MeshStandardMaterial;
        // The source sword uses a pale texture/vertex colors that can mask
        // material.color. Use a clean metallic material so equipment rarity
        // is unmistakable on mobile as well as desktop.
        material.map = null;
        material.vertexColors = false;
        material.color.setHex(color);
        material.metalness = 0.82;
        material.roughness = 0.28;
        material.needsUpdate = true;
        return material;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(tint)
        : tint(object.material);
    });
  }

  playForState(state: 'idle' | 'move' | 'attack' | 'dodge' | 'hit' | 'dead'): void {
    const patterns: Record<typeof state, RegExp[]> = {
      idle: [/idle|stand|breath/i],
      move: [/run|walk|move/i],
      attack: [/sword_attack/i, /punch|slash|swing|attack/i],
      dodge: [/dodge|roll|evade/i],
      hit: [/recievehit|receivehit|hurt|damage|hit/i],
      dead: [/death|die|dead/i],
    };
    const candidates = patterns[state];
    for (const pattern of candidates) {
      const name = [...this.actions.keys()].find((candidate) => pattern.test(candidate) && !/^idle_/i.test(candidate));
      if (name) {
        this.play(name, state === 'idle' || state === 'move');
        return;
      }
    }
    if (state !== 'dead') {
      const idle = [...this.actions.keys()].find((name) => /idle|stand|breath/i.test(name));
      if (idle) this.play(idle, true);
    }
  }

  update(dt: number): void {
    this.mixer.update(dt);
    if (this.swingTimer < 0) return;
    this.swingTimer += dt;
    const progress = Math.min(1, this.swingTimer / this.swingDuration);
    // Fast wind-up and follow-through, with a clear central strike pose.
    const envelope = Math.sin(Math.PI * progress);
    const applySwing = (bone: THREE.Object3D | null, axis: THREE.Vector3, amount: number): void => {
      if (!bone) return;
      const offset = new THREE.Quaternion().setFromAxisAngle(axis, amount * envelope);
      bone.quaternion.multiply(offset);
    };
    // Exaggerate the local rig rotation: the source clip's arm travel is too
    // subtle at the camera distance used by the mobile game.
    applySwing(this.rightUpperArm, new THREE.Vector3(0, 0, 1), -2.15);
    applySwing(this.rightLowerArm, new THREE.Vector3(1, 0, 0), 1.55);
    applySwing(this.rightWeapon, new THREE.Vector3(0, 1, 0), 1.05);
    if (progress >= 1) this.swingTimer = -1;
  }
}

export class WarriorVisualFactory {
  private constructor(
    private readonly scene: THREE.Object3D,
    private readonly clips: THREE.AnimationClip[],
  ) {}

  static async load(url: string): Promise<WarriorVisualFactory> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new WarriorVisualFactory(gltf.scene, gltf.animations);
  }

  create(height: number, tint?: number): WarriorVisual {
    return new WarriorVisual(clone(this.scene), this.clips, height, tint);
  }
}
