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
  private swingDuration = 0.78;
  private readonly attackPoseBones: Array<{ bone: THREE.Object3D; axis: THREE.Vector3; keys: Array<[number, number]> }> = [];
  private appliedAttackOffsets: Array<{ bone: THREE.Object3D; offset: THREE.Quaternion }> = [];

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

    // Resolve the complete humanoid chain once, allowing common rig-name variants.
    const findBone = (...names: string[]): THREE.Object3D | null => {
      for (const name of names) {
        const found = model.getObjectByName(name);
        if (found) return found;
      }
      return null;
    };
    const addPose = (names: string[], axis: THREE.Vector3, values: [number, number, number, number, number]): void => {
      const bone = findBone(...names);
      if (!bone || this.attackPoseBones.some((pose) => pose.bone === bone)) return;
      this.attackPoseBones.push({
        bone, axis,
        keys: [[0, values[0]], [0.18, values[1]], [0.46, values[2]], [0.74, values[3]], [1, values[4]]],
      });
    };

    // Hip and torso rotation establish a whole-body wind-up and turn.
    addPose(['Hips', 'Pelvis'], new THREE.Vector3(0, 1, 0), [0, -0.16, 0.28, 0.08, 0]);
    addPose(['Spine', 'Spine1'], new THREE.Vector3(0, 1, 0), [0, -0.22, 0.42, 0.12, 0]);
    addPose(['Torso', 'Spine2'], new THREE.Vector3(0, 0, 1), [0, -0.08, 0.16, 0.04, 0]);

    // Raise the sword behind the shoulder, then drive it diagonally downward.
    addPose(['UpperArm.R'], new THREE.Vector3(0, 0, 1), [0, -0.72, -2.05, -0.42, 0]);
    addPose(['LowerArm.R'], new THREE.Vector3(1, 0, 0), [0, 0.48, 1.42, 0.34, 0]);
    addPose(['Hand.R', 'Fist.R'], new THREE.Vector3(0, 1, 0), [0, -0.12, 0.2, 0.08, 0]);
    addPose(['Weapon.R'], new THREE.Vector3(0, 1, 0), [0, -0.28, 0.82, 0.18, 0]);

    // Counterbalance through both legs instead of leaving the feet rigid.
    addPose(['UpperLeg.L', 'Thigh.L'], new THREE.Vector3(1, 0, 0), [0, -0.12, 0.3, 0.08, 0]);
    addPose(['UpperLeg.R', 'Thigh.R'], new THREE.Vector3(1, 0, 0), [0, 0.08, -0.2, -0.04, 0]);
    addPose(['LowerLeg.L', 'Calf.L'], new THREE.Vector3(1, 0, 0), [0, 0.04, -0.12, -0.03, 0]);
    addPose(['LowerLeg.R', 'Calf.R'], new THREE.Vector3(1, 0, 0), [0, -0.03, 0.1, 0.02, 0]);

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
    this.swingDuration = 0.78;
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
    // Undo last frame's offsets before the mixer writes its animated pose.
    // This prevents rotations accumulating or gradually twisting the rig.
    for (const applied of this.appliedAttackOffsets) {
      applied.bone.quaternion.multiply(applied.offset.clone().invert());
    }
    this.appliedAttackOffsets.length = 0;

    this.mixer.update(dt);
    if (this.swingTimer < 0) return;

    this.swingTimer += dt;
    const progress = Math.min(1, this.swingTimer / this.swingDuration);
    const sample = (keys: Array<[number, number]>): number => {
      for (let i = 0; i < keys.length - 1; i += 1) {
        const [startTime, startValue] = keys[i];
        const [endTime, endValue] = keys[i + 1];
        if (progress > endTime) continue;
        const linear = THREE.MathUtils.clamp((progress - startTime) / (endTime - startTime), 0, 1);
        const eased = linear * linear * (3 - 2 * linear);
        return THREE.MathUtils.lerp(startValue, endValue, eased);
      }
      return keys[keys.length - 1][1];
    };

    // Four readable phases: wind-up, diagonal strike, follow-through, recovery.
    for (const pose of this.attackPoseBones) {
      const angle = sample(pose.keys);
      if (Math.abs(angle) < 0.0001) continue;
      const offset = new THREE.Quaternion().setFromAxisAngle(pose.axis, angle);
      pose.bone.quaternion.multiply(offset);
      this.appliedAttackOffsets.push({ bone: pose.bone, offset });
    }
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
