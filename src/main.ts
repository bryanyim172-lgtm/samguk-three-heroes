import * as THREE from 'three';
import './style.css';
import { PlayerCombatSystem } from './combat/player-combat';
import { ActionInput } from './input/action-input';
import { CombatAudio } from './audio/combat-audio';
import { WarriorVisual, WarriorVisualFactory } from './characters/warrior-visual';

type Enemy = { group: THREE.Group; hp: number; maxHp: number; alive: boolean; hitFlash: number; deathTimer: number; telegraph: THREE.Mesh; attackWindup: number; attackCooldown: number; isBoss: boolean; fallbackParts: THREE.Object3D[]; visual?: WarriorVisual; visualState: string };
const root = document.querySelector<HTMLDivElement>('#game')!;
const animationTestMode = new URLSearchParams(window.location.search).get('animtest') === '1';
let testOrbitAngle = 0;
let testAutoPlaying = false;
const testButtons: HTMLButtonElement[] = [];
let testAutoTimer = 0;
let testClipIndex = 0;
let testStatus: HTMLElement | null = null;
let testLog: HTMLElement | null = null;
const diagnosticLines: string[] = [];
function addDiagnostic(message: string, detail?: unknown): void {
  const extra = detail instanceof Error ? `${detail.name}: ${detail.message}${detail.stack ? `\\n${detail.stack}` : ''}` : detail === undefined ? '' : typeof detail === 'string' ? detail : JSON.stringify(detail);
  const line = `[${new Date().toISOString()}] ${message}${extra ? `\\n${extra}` : ''}`;
  diagnosticLines.push(line);
  if (diagnosticLines.length > 80) diagnosticLines.shift();
  if (testLog) testLog.textContent = diagnosticLines.join('\\n\\n');
  console.warn('[Animation test]', message, detail ?? '');
}
window.addEventListener('error', (event) => addDiagnostic('브라우저 오류', { message: event.message, file: event.filename, line: event.lineno, column: event.colno, error: event.error instanceof Error ? event.error.stack : String(event.error ?? '') }));
window.addEventListener('unhandledrejection', (event) => addDiagnostic('처리되지 않은 Promise 오류', event.reason instanceof Error ? event.reason : String(event.reason)));
let testAutoButton: HTMLButtonElement | null = null;
const testClips = ['Sword_Attack', 'Sword_Attack2'];
if (animationTestMode) {
  document.querySelector<HTMLElement>('.hud')!.style.display = 'none';
  document.querySelector<HTMLElement>('.bottom-ui')!.style.display = 'none';
  document.querySelectorAll<HTMLElement>('.overlay').forEach((panel) => { panel.hidden = true; panel.style.display = 'none'; });
  document.querySelector<HTMLElement>('#toast')!.style.display = 'none';
}
const hpBar = document.querySelector<HTMLElement>('#hp-bar')!;
const hpText = document.querySelector<HTMLElement>('#hp-text')!;
const xpBar = document.querySelector<HTMLElement>('#xp-bar')!;
const levelText = document.querySelector<HTMLElement>('#level-text')!;
const staminaBar = document.querySelector<HTMLElement>('#stamina-bar')!;
const enemyCount = document.querySelector<HTMLElement>('#enemy-count')!;
const questTitle = document.querySelector<HTMLElement>('#quest-title')!;
const bossPanel = document.querySelector<HTMLElement>('#boss-panel')!;
const bossBar = document.querySelector<HTMLElement>('#boss-bar')!;
const bossName = document.querySelector<HTMLElement>('#boss-name')!;
const resultOverlay = document.querySelector<HTMLElement>('#result-overlay')!;
const hubOverlay = document.querySelector<HTMLElement>('#hub-overlay')!;
const briefingOverlay = document.querySelector<HTMLElement>('#briefing-overlay')!;
const inventoryOverlay = document.querySelector<HTMLElement>('#inventory-overlay')!;
const inventorySummary = document.querySelector<HTMLElement>('#inventory-summary')!;
const inventoryList = document.querySelector<HTMLElement>('#inventory-list')!;
const hubStats = document.querySelector<HTMLElement>('#hub-stats')!;
const hubGear = document.querySelector<HTMLElement>('#hub-gear')!;
const toast = document.querySelector<HTMLElement>('#toast')!;
const overlay = document.querySelector<HTMLElement>('#start-overlay')!;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9bb6b1); scene.fog = new THREE.Fog(0x9bb6b1,24,75);
const camera = new THREE.PerspectiveCamera(48,1,.1,120); camera.position.set(0,8,12); let cameraShake=0;
const renderer = new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power',alpha:false}); renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.1; root.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe7f1e9,0x59634a,2)); const sun=new THREE.DirectionalLight(0xffe1ad,2.5); sun.position.set(-8,16,9); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-22; sun.shadow.camera.right=22; sun.shadow.camera.top=22; sun.shadow.camera.bottom=-22; scene.add(sun);
const mat=(color:number,roughness=1)=>new THREE.MeshStandardMaterial({color,roughness,flatShading:true}); const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),mat(0x71845b)); ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
function box(parent:THREE.Object3D,w:number,h:number,d:number,color:number,x:number,y:number,z:number){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function tree(x:number,z:number,s=1){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12*s,.18*s,.8*s,5),mat(0x765038));trunk.position.y=.4*s;trunk.castShadow=true;g.add(trunk);const a=new THREE.Mesh(new THREE.ConeGeometry(.75*s,1.8*s,5),mat(0x355d3d));a.position.y=1.55*s;a.castShadow=true;g.add(a);const b=new THREE.Mesh(new THREE.ConeGeometry(.53*s,1.35*s,5),mat(0x52734a));b.position.y=2.05*s;b.castShadow=true;g.add(b);}
for(let i=0;i<34;i++){const x=(Math.random()-.5)*44,z=(Math.random()-.5)*42;if(Math.abs(x)>5||Math.abs(z)>5)tree(x,z,.7+Math.random()*.6);} for(let i=0;i<7;i++){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(.45+Math.random()*.5),mat(0x777c70));r.position.set((Math.random()-.5)*35,.25,(Math.random()-.5)*35);r.castShadow=true;scene.add(r);}
for(let x=-5;x<=5;x+=1.25){box(scene,.16,1.3,.18,0x755238,x,.65,-8);box(scene,.9,.12,.24,0x9c7044,x,.95,-8);} box(scene,12,.25,.5,0x68452f,0,1.35,-8); for(const x of [-6,6]){box(scene,.65,2.7,.65,0x795337,x,1.35,-8);const roof=new THREE.Mesh(new THREE.ConeGeometry(.75,.65,4),mat(0x873c2d));roof.position.set(x,3,-8);roof.rotation.y=Math.PI/4;scene.add(roof);}
const player=new THREE.Group();scene.add(player);const body=new THREE.Group();player.add(body);const tunic=new THREE.Mesh(new THREE.CylinderGeometry(.38,.48,.95,6),mat(0x315c82));tunic.position.y=1.05;tunic.castShadow=true;body.add(tunic);const head=new THREE.Mesh(new THREE.SphereGeometry(.28,7,6),mat(0xe5b98d));head.position.y=1.72;head.castShadow=true;body.add(head);const helmet=new THREE.Mesh(new THREE.ConeGeometry(.34,.36,5),mat(0x9d4935));helmet.position.y=2.02;helmet.castShadow=true;body.add(helmet);const legs:THREE.Mesh[]=[];for(const x of [-.19,.19]){const l=new THREE.Mesh(new THREE.BoxGeometry(.2,.55,.22),mat(0x3c4147));l.position.set(x,.28,0);l.castShadow=true;body.add(l);legs.push(l);}const arm=new THREE.Mesh(new THREE.BoxGeometry(.17,.7,.18),mat(0xe5b98d));arm.position.set(.43,1.12,0);arm.rotation.z=-.35;arm.castShadow=true;body.add(arm);const blade=new THREE.Mesh(new THREE.BoxGeometry(.09,.85,.12),mat(0xd7d8d3,.45));blade.position.set(.53,.92,-.25);blade.rotation.z=-.3;blade.castShadow=true;body.add(blade);const shadow=new THREE.Mesh(new THREE.CircleGeometry(.48,12),new THREE.MeshBasicMaterial({color:0x1a2118,transparent:true,opacity:.28}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;player.add(shadow);
const equipmentVisual=new THREE.Group();player.add(equipmentVisual);
const armorVisual=new THREE.Group();equipmentVisual.add(armorVisual);
const weaponVisual=new THREE.Group();equipmentVisual.add(weaponVisual);
function makeEquipmentMesh(geometry:THREE.BufferGeometry,color:number,x:number,y:number,z:number,rz=0):THREE.Mesh{const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.42,flatShading:true}));mesh.position.set(x,y,z);mesh.rotation.z=rz;mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
const armorChest=makeEquipmentMesh(new THREE.BoxGeometry(.76,.68,.24),0x536b79,0,1.12,.25);
const armorLeft=makeEquipmentMesh(new THREE.BoxGeometry(.27,.25,.3),0x71818a,-.43,1.43,.2,-.18);
const armorRight=makeEquipmentMesh(new THREE.BoxGeometry(.27,.25,.3),0x71818a,.43,1.43,.2,.18);
const armorSkirt=makeEquipmentMesh(new THREE.BoxGeometry(.78,.22,.28),0x354b5b,0,.72,.22);
armorVisual.add(armorChest,armorLeft,armorRight,armorSkirt);
const swordGrip=makeEquipmentMesh(new THREE.BoxGeometry(.11,.32,.11),0x60412c,.53,.82,.3,-.16);
const swordGuard=makeEquipmentMesh(new THREE.BoxGeometry(.42,.09,.13),0x9b9b91,.53,1.0,.3,-.16);
const swordBlade=makeEquipmentMesh(new THREE.BoxGeometry(.16,.86,.055),0xc9d0d2,.53,1.45,.3,-.16);
const swordPommel=makeEquipmentMesh(new THREE.SphereGeometry(.09,6,5),0xb28a4b,.53,.62,.3);
weaponVisual.add(swordGrip,swordGuard,swordBlade,swordPommel);
function refreshPlayerEquipment():void{
 const legendaryArmor=armorName==='황건적 장수의 갑옷';
 const legendaryWeapon=weaponName==='황건적 장수의 철검';
 const armorMat=armorChest.material as THREE.MeshStandardMaterial;
 armorMat.color.setHex(legendaryArmor?0x9a7438:0x536b79);
 armorMat.metalness=legendaryArmor?.72:.42;
 (armorLeft.material as THREE.MeshStandardMaterial).color.setHex(legendaryArmor?0xd0a94e:0x71818a);
 (armorRight.material as THREE.MeshStandardMaterial).color.setHex(legendaryArmor?0xd0a94e:0x71818a);
 (armorSkirt.material as THREE.MeshStandardMaterial).color.setHex(legendaryArmor?0x62472b:0x354b5b);
 (swordBlade.material as THREE.MeshStandardMaterial).color.setHex(legendaryWeapon?0xf0cf72:0xc9d0d2);
 (swordGuard.material as THREE.MeshStandardMaterial).color.setHex(legendaryWeapon?0xd6a83d:0x9b9b91);
 swordBlade.scale.set(legendaryWeapon?1.18:1,legendaryWeapon?1.12:1,1);
 armorVisual.visible=true;weaponVisual.visible=!warriorVisual;if(warriorVisual)warriorVisual.setWeaponColor(legendaryWeapon?0xf0cf72:0xc9d0d2);
}
let warriorVisual: WarriorVisual | null = null;
let warriorVisualState = '';
let enemyVisualFactory: WarriorVisualFactory | null = null;
function playTestClip(name: string): void {
  if (!warriorVisual) return;
  if (!warriorVisual.playClipOnce(name)) {
    if (testStatus) testStatus.textContent = `클립을 찾을 수 없음: ${name}`;
    return;
  }
  const info = warriorVisual.getAnimationInfo(name);
  if (testStatus && info) {
    testStatus.textContent = `${name}  ·  ${info.duration.toFixed(2)}초  ·  ${info.jointCount}개 관절 / ${info.trackCount}개 트랙`;
  }
}
function mountAnimationTestPanel(): void {
  const panel = document.createElement('section');
  Object.assign(panel.style, { position: 'fixed', zIndex: '9999', top: 'max(10px, env(safe-area-inset-top))', left: '10px', right: '10px', padding: '12px', border: '2px solid #d7bd80', borderRadius: '12px', background: 'rgba(17,27,24,.97)', color: '#fff4dc', font: '12px system-ui, sans-serif', boxShadow: '0 5px 24px #0008', pointerEvents: 'auto', maxHeight: '42vh', overflowY: 'auto' });
  const heading = document.createElement('div');
  heading.textContent = '전투 애니메이션 점검';
  heading.style.cssText = 'font-weight:800;font-size:14px;margin-bottom:6px';
  testStatus = document.createElement('div');
  testStatus.textContent = '캐릭터 모델 불러오는 중...';
  testStatus.style.cssText = 'color:#e7cb8c;margin-bottom:10px;min-height:18px';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:7px';
  const addButton = (label: string, action: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'border:1px solid #d7bd80;border-radius:8px;padding:9px 11px;background:#34483d;color:#fff4dc;font-weight:700;font-size:12px';
    button.addEventListener('click', action);
    button.disabled = true;
    button.style.opacity = '.55';
    testButtons.push(button);
    controls.append(button);
    return button;
  };
  addButton('베기 1 재생', () => { testAutoPlaying = false; if (testAutoButton) testAutoButton.textContent = '자동 재생 시작'; playTestClip(testClips[0]); });
  addButton('베기 2 재생', () => { testAutoPlaying = false; if (testAutoButton) testAutoButton.textContent = '자동 재생 시작'; playTestClip(testClips[1]); });
  testAutoButton = addButton('자동 재생 중지', () => {
    testAutoPlaying = !testAutoPlaying;
    testAutoButton!.textContent = testAutoPlaying ? '자동 재생 중지' : '자동 재생 시작';
    if (testAutoPlaying) { testClipIndex = 0; testAutoTimer = 0; }
  });
  addButton('시점 45° 회전', () => { testOrbitAngle += Math.PI / 4; });
  addButton('정면 시점', () => { testOrbitAngle = Math.PI; });
  const logHeading = document.createElement('div');
  logHeading.textContent = '진단 로그';
  logHeading.style.cssText = 'font-weight:800;margin:12px 0 5px';
  testLog = document.createElement('pre');
  testLog.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:18vh;overflow:auto;margin:0 0 8px;padding:8px;border-radius:7px;background:#0b100e;color:#d8e5d8;font:10px/1.45 monospace';
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.textContent = '진단 로그 복사';
  copyButton.style.cssText = 'border:1px solid #d7bd80;border-radius:8px;padding:9px 11px;background:#725b2c;color:#fff4dc;font-weight:800;font-size:12px';
  copyButton.addEventListener('click', async () => {
    const text = diagnosticLines.join('\\n\\n') || '진단 로그가 없습니다.';
    try {
      await navigator.clipboard.writeText(text);
      copyButton.textContent = '복사 완료!';
    } catch {
      const area = document.createElement('textarea');
      area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.append(area); area.select();
      const copied = document.execCommand('copy'); area.remove();
      copyButton.textContent = copied ? '복사 완료!' : '복사 실패: 로그를 길게 눌러 복사';
    }
    window.setTimeout(() => { copyButton.textContent = '진단 로그 복사'; }, 1800);
  });
  panel.append(heading, testStatus, controls, logHeading, testLog, copyButton);
  addDiagnostic('테스트 패널 시작', { page: location.href, userAgent: navigator.userAgent, baseURI: document.baseURI });
  document.body.append(panel);
}
if (animationTestMode) mountAnimationTestPanel();
addDiagnostic('모델 로딩 시작', { modelUrl: new URL('./assets/quaternius-warrior.gltf', document.baseURI).href });
WarriorVisualFactory.load('./assets/quaternius-warrior.gltf').then((factory) => {
  addDiagnostic('모델 로딩 성공', { animations: factory.animationNames });
  enemyVisualFactory = factory;
  for (const enemy of enemies) attachEnemyVisual(enemy);
  warriorVisual = factory.create(2.05, 0x315c82);
  player.add(warriorVisual.root);
  warriorVisual.attachToBone(armorVisual, 'Torso');
  body.visible = false;
  refreshPlayerEquipment();
  warriorVisual.playForState('idle');
  warriorVisualState = 'idle';
  if (animationTestMode) {
    testButtons.forEach((button) => { button.disabled = false; button.style.opacity = '1'; });
    testAutoPlaying = true;
    testClipIndex = 1;
    testAutoTimer = 1.25;
    playTestClip(testClips[0]);
  }
}).catch((error: unknown) => {
  console.warn('Warrior model could not be loaded; using the built-in fallback.', error);
  addDiagnostic('모델 로딩 실패', error instanceof Error ? error : String(error));
  if (animationTestMode && testStatus) testStatus.textContent = '모델 로딩 실패. 아래 진단 로그를 복사해 보내주세요.';
});
const enemies:Enemy[]=[];
const combatEffects: { mesh: THREE.Mesh; life: number; duration: number }[] = [];
function spawnCombatEffect(position: THREE.Vector3, color: number, size: number, vertical = false): void {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(.55, .045, 5, 22), material);
  mesh.position.copy(position);
  if (!vertical) mesh.rotation.x = Math.PI / 2;
  mesh.scale.setScalar(size);
  scene.add(mesh);
  combatEffects.push({ mesh, life: .28, duration: .28 });
}
function attachEnemyVisual(enemy: Enemy): void {
  if (!enemyVisualFactory || enemy.visual) return;
  enemy.visual = enemyVisualFactory.create(2.05, enemy.isBoss ? 0x5b2028 : 0x963b32);
  if (enemy.isBoss) enemy.visual.setWeaponColor(0xd6a83d);
  enemy.group.add(enemy.visual.root);
  for (const part of enemy.fallbackParts) part.visible = false;
  enemy.visual.playForState('idle');
  enemy.visualState = 'idle';
}
function makeBandit(x:number,z:number,isBoss=false):Enemy{const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const t=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.85,6),mat(0x874537));t.position.y=.98;t.castShadow=true;g.add(t);const h=new THREE.Mesh(new THREE.SphereGeometry(.25,7,6),mat(0xd5a77f));h.position.y=1.58;h.castShadow=true;g.add(h);const c=new THREE.Mesh(new THREE.ConeGeometry(.3,.28,5),mat(0x3c3932));c.position.y=1.84;g.add(c);const s=new THREE.Mesh(new THREE.BoxGeometry(.08,.65,.1),mat(0xc5c7c2));s.position.set(.38,.85,-.1);s.rotation.z=-.4;g.add(s);box(g,.8,.08,.08,0x302c28,0,2.12,0);const fill=box(g,.76,.055,.085,0xc34e3d,0,2.13,.02);(g as any).hpFill=fill;const telegraph=new THREE.Mesh(new THREE.RingGeometry(.48,.78,18),new THREE.MeshBasicMaterial({color:0xff553d,transparent:true,opacity:.8,side:THREE.DoubleSide}));telegraph.rotation.x=-Math.PI/2;telegraph.position.y=.035;telegraph.visible=false;g.add(telegraph);const maxHp=isBoss?220:35;if(isBoss){g.scale.setScalar(1.85);t.material=mat(0x5b2830);h.material=mat(0xb87965);c.material=mat(0x251f25);s.material=mat(0xd7b46c);}g.userData.baseScaleY=g.scale.y;
const e: Enemy={group:g,hp:maxHp,maxHp,alive:true,hitFlash:0,deathTimer:0,telegraph,attackWindup:0,attackCooldown:0,isBoss,fallbackParts:[t,h,c,s],visualState:''};enemies.push(e);attachEnemyVisual(e);return e;} [[-3,-3],[2,-4],[4,1],[-4,3],[0,-6]].forEach(([x,z])=>makeBandit(x,z));
let hp=100,maxHp=100,xp=0,level=1,started=false,toastTimer=0,missionStage=0,missionFinished=false,boss:Enemy|null=null,attackBonus=0,defense=0,weaponName='보급 철검',armorName='훈련용 갑옷';
const lootItems: {name:string;type:string;description:string;obtained:boolean}[]=[{name:'보급 철검',type:'무기',description:'공격 보정 없음 · 기본 장비',obtained:true},{name:'훈련용 갑옷',type:'방어구',description:'방어 보정 없음 · 기본 장비',obtained:true},{name:'황건적 장수의 철검',type:'무기',description:'공격력 +4',obtained:false},{name:'황건적 장수의 갑옷',type:'방어구',description:'방어력 +2',obtained:false}];const combat=new PlayerCombatSystem();const combatAudio=new CombatAudio();const clock=new THREE.Clock();function say(m:string){toast.textContent=m;toast.classList.add('show');toastTimer=1.8;}function refreshInventory(){inventorySummary.textContent='Lv. '+level+' · 공격 보정 +'+attackBonus+' · 방어력 +'+defense;inventoryList.replaceChildren();for(const item of lootItems){if(!item.obtained)continue;const row=document.createElement('div');row.className='inventory-item';const info=document.createElement('div');const name=document.createElement('b');name.textContent=item.name;const detail=document.createElement('small');detail.textContent=item.type+' · '+item.description;info.append(name,detail);const equipped=item.name===weaponName||item.name===armorName;const action=document.createElement('button');action.className='inventory-state';action.type='button';action.textContent=equipped?'장착 중':'장착';action.disabled=equipped;action.addEventListener('click',()=>{if(item.type==='무기'){weaponName=item.name;attackBonus=item.name==='황건적 장수의 철검'?4:0;}else{armorName=item.name;defense=item.name==='황건적 장수의 갑옷'?2:0;}refreshPlayerEquipment();refreshInventory();refreshHub();updateHud();save();say(item.name+' 장착 완료');});row.append(info,action);inventoryList.append(row);}}
function showScreen(target:HTMLElement|null){for(const panel of [overlay,hubOverlay,inventoryOverlay,briefingOverlay,resultOverlay]){const active=panel===target;panel.hidden=!active;panel.style.display=active?'grid':'none';}}function refreshHub(){hubStats.textContent='Lv. '+level+'  ·  체력 '+hp+'/'+maxHp+'  ·  공격 보정 +'+attackBonus+'  ·  방어 '+defense;hubGear.textContent='무기: '+weaponName+'  /  방어구: '+armorName;refreshInventory();const missionButton=document.querySelector<HTMLButtonElement>('#open-briefing')!;missionButton.textContent=missionFinished?'제1장 토벌 완료':'황건적 토벌 임무';missionButton.disabled=missionFinished;}
function startNewGame(){
  started=false;hp=100;maxHp=100;xp=0;level=1;missionStage=0;missionFinished=false;attackBonus=0;defense=0;weaponName='보급 철검';armorName='훈련용 갑옷';lootItems[2].obtained=false;lootItems[3].obtained=false;boss=null;refreshPlayerEquipment();
  for(const enemy of enemies){scene.remove(enemy.group);}
  enemies.length=0;
  [[-3,-3],[2,-4],[4,1],[-4,3],[0,-6]].forEach(([x,z])=>makeBandit(x,z));
  player.position.set(0,0,0);player.rotation.set(0,0,0);body.rotation.set(0,0,0);combat.revive();
  showScreen(hubOverlay);
  updateHud();refreshHub();save();say('새 게임을 시작합니다. 첫 임무를 준비하세요!');
}

function updateHud(){hpBar.style.width=hp/maxHp*100+'%';hpText.textContent=hp+' / '+maxHp;staminaBar.style.width=combat.stamina+'%';xpBar.style.width=xp+'%';levelText.textContent='Lv. '+level;enemyCount.textContent=missionStage===2&&boss?.alive?'우두머리 생존':'남은 적 '+enemies.filter(e=>e.alive&&!e.isBoss).length;questTitle.textContent=missionStage===0?'제1파 · 황건적 잔당 토벌':missionStage===1?'제2파 · 증원군 격퇴':missionStage===2?'우두머리 · 황건적 장수 처치':'임무 완료';if(boss&&boss.alive){bossPanel.hidden=false;bossBar.style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';bossName.textContent='황건적 장수';}else bossPanel.hidden=true;}
function applyDamage(target:Enemy,damage:number){combatAudio.play('hit');target.hitFlash=.5;cameraShake=Math.max(cameraShake,target.isBoss?.13:.085);spawnCombatEffect(target.group.position.clone().add(new THREE.Vector3(0,1.05,0)),0xffd27a,.62,true);target.hp-=damage;if(target.hp<=0){target.alive=false;target.deathTimer=.5;target.visual?.playForState('dead');spawnCombatEffect(target.group.position.clone().add(new THREE.Vector3(0,.8,0)),0xe8c36f,.9,true);xp+=target.isBoss?180:35;say(target.isBoss?'황건적 장수 격파! 경험치 +180':'황건적 격퇴! 경험치 +35');if(xp>=100){const gained=Math.floor(xp/100);xp%=100;level+=gained;maxHp+=10*gained;hp=maxHp;say('레벨 상승! Lv. '+level);}if(target.isBoss){combatAudio.play('victory');missionFinished=true;missionStage=3;weaponName='황건적 장수의 철검';armorName='황건적 장수의 갑옷';attackBonus=4;defense=2;lootItems[2].obtained=true;lootItems[3].obtained=true;refreshPlayerEquipment();showScreen(resultOverlay);}else{advanceMissionIfCleared();}}else{const fill=(target.group as any).hpFill as THREE.Mesh;const ratio=Math.max(0,target.hp/target.maxHp);fill.scale.x=ratio;fill.position.x=-(1-ratio)*.38;say('명중!');}updateHud();refreshHub();save();}
function advanceMissionIfCleared(){if(!started||missionFinished)return;const regularAlive=enemies.some(e=>e.alive&&!e.isBoss);if(regularAlive)return;if(missionStage===0){missionStage=1;[[-4,-5],[-1,-6],[2,-5],[5,-3]].forEach(([x,z])=>makeBandit(x,z));say('증원군이 몰려옵니다! 제2파를 막아내세요.');updateHud();refreshHub();save();return;}if(missionStage===1){missionStage=2;boss=makeBandit(0,-5,true);bossName.textContent='황건적 장수';say('황건적 장수가 나타났습니다! 공격을 피하고 빈틈을 노리세요.');updateHud();refreshHub();save();}}
function attack(){if(!started)return;const baseDamage=combat.tryAttack();if(baseDamage===0)return;let target:Enemy|undefined,best=2.25;for(const e of enemies){if(!e.alive)continue;const d=player.position.distanceTo(e.group.position);if(d<best){best=d;target=e;}}if(target){const direction=target.group.position.clone().sub(player.position);player.rotation.y=Math.atan2(direction.x,direction.z);}combatAudio.play('swing');warriorVisual?.playAttack(combat.comboStep);warriorVisualState='attack';const slashPosition=new THREE.Vector3(0,1.05,.78).applyQuaternion(player.quaternion).add(player.position);spawnCombatEffect(slashPosition,0xd9e8f5,1.05,true);if(!warriorVisual){body.rotation.y=-.85;setTimeout(()=>body.rotation.y=0,170);}if(target)applyDamage(target,baseDamage+attackBonus);else say('사거리 안에 적이 없습니다');}
function skill(){if(!started)return;const targets=enemies.filter(e=>e.alive&&player.position.distanceTo(e.group.position)<=4.4);if(!targets.length){say('청룡참! 범위 안에 적이 없습니다.');return;}const power=combat.trySkill();if(power===0){say('기력이 부족하거나 기술이 재사용 대기 중입니다.');return;}const nearest=targets.reduce((best,target)=>player.position.distanceTo(target.group.position)<player.position.distanceTo(best.group.position)?target:best,targets[0]);const direction=nearest.group.position.clone().sub(player.position);player.rotation.y=Math.atan2(direction.x,direction.z);combatAudio.play('skill');warriorVisual?.playAttack(2);warriorVisualState='attack';spawnCombatEffect(new THREE.Vector3(player.position.x,.12,player.position.z),0x69c9ff,3.1);if(!warriorVisual)body.rotation.y=-.85;for(const target of targets)applyDamage(target,power+attackBonus);say('청룡참 발동! '+targets.length+'명 타격');}
function dodge(){if(started&&combat.tryDodge())combatAudio.play('dodge');}
document.querySelector('#attack')!.addEventListener('pointerdown',e=>{e.preventDefault();attack();});document.querySelector('#dodge')!.addEventListener('pointerdown',e=>{e.preventDefault();dodge();});document.querySelector('#skill')!.addEventListener('pointerdown',e=>{e.preventDefault();skill();});const input=new ActionInput(attack,dodge,skill);
const joy=document.querySelector<HTMLElement>('#joystick')!,stick=document.querySelector<HTMLElement>('#stick')!;let joyPointer:number|null=null;function setJoy(e:PointerEvent){const r=joy.getBoundingClientRect();let dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;const len=Math.hypot(dx,dy),max=38;if(len>max){dx=dx/len*max;dy=dy/len*max;}input.setTouchMove(dx/max,dy/max);stick.style.transform='translate('+dx+'px,'+dy+'px)';}joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);setJoy(e);});joy.addEventListener('pointermove',e=>{if(joyPointer===e.pointerId)setJoy(e);});function endJoy(e:PointerEvent){if(joyPointer===e.pointerId){joyPointer=null;input.setTouchMove(0,0);stick.style.transform='translate(0,0)';}}joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);
document.querySelector<HTMLButtonElement>('#new-game-start')!.onclick=()=>{showScreen(null);startNewGame();};
document.querySelector<HTMLButtonElement>('#start')!.onclick=()=>{showScreen(hubOverlay);refreshHub();};
document.querySelector<HTMLButtonElement>('#return-base')!.onclick=()=>{started=false;showScreen(hubOverlay);refreshHub();save();};
document.querySelector<HTMLButtonElement>('#open-inventory')!.onclick=()=>{refreshInventory();showScreen(inventoryOverlay);say('장비와 전리품을 열었습니다.');};
document.querySelector<HTMLButtonElement>('#close-inventory')!.onclick=()=>{showScreen(hubOverlay);refreshHub();};
document.querySelector('#rest')!.addEventListener('click',()=>{hp=maxHp;combat.revive();say('휴식을 마쳤습니다. 체력과 기력을 회복했습니다.');updateHud();refreshHub();save();});
document.querySelector<HTMLButtonElement>('#open-briefing')!.onclick=()=>{showScreen(briefingOverlay);};
document.querySelector<HTMLButtonElement>('#new-game')!.onclick=()=>{startNewGame();};
document.querySelector<HTMLButtonElement>('#deploy')!.onclick=()=>{showScreen(null);started=true;say('황건적 토벌을 시작합니다. 제1파를 격퇴하세요!');};function resize(){const w=root.clientWidth,h=root.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}window.addEventListener('resize',resize);resize();
let saveTimer=0;function save(){const d={version:3,hp,xp,level,missionStage,missionFinished,attackBonus,defense,weaponName,armorName,player:{x:player.position.x,z:player.position.z},ownedItems:lootItems.filter(item=>item.obtained).map(item=>item.name),defeated:enemies.map((e,i)=>!e.alive?i:-1).filter(i=>i>=0)};try{localStorage.setItem('three-heroes-save',JSON.stringify(d));}catch{}}function load(){try{const raw=localStorage.getItem('three-heroes-save');if(!raw)return;const d=JSON.parse(raw);if(typeof d.level==='number'){level=Math.max(1,d.level);xp=Math.max(0,d.xp||0);attackBonus=Number(d.attackBonus)||0;defense=Number(d.defense)||0;weaponName=typeof d.weaponName==='string'?d.weaponName:'보급 철검';armorName=typeof d.armorName==='string'?d.armorName:'훈련용 갑옷';if(Array.isArray(d.ownedItems)){for(const item of lootItems)item.obtained=d.ownedItems.includes(item.name);}else{lootItems[2].obtained=weaponName==='황건적 장수의 철검';lootItems[3].obtained=armorName==='황건적 장수의 갑옷';}maxHp=100+(level-1)*10;hp=Math.min(d.hp||maxHp,maxHp);player.position.set(d.player?.x||0,0,d.player?.z||0);missionStage=Math.max(0,Math.min(3,Number(d.missionStage)||0));if(missionStage>=1)[[-4,-5],[-1,-6],[2,-5],[5,-3]].forEach(([x,z])=>makeBandit(x,z));if(missionStage>=2)boss=makeBandit(0,-5,true);const defeated=Array.isArray(d.defeated)?d.defeated:(typeof d.defeated==='number'?Array.from({length:d.defeated},(_,i)=>i):[]);for(const i of defeated){const e=enemies[Number(i)];if(e){e.alive=false;e.group.visible=false;}}missionFinished=missionStage===3||!!d.missionFinished;refreshPlayerEquipment();if(missionFinished){missionStage=3;resultOverlay.hidden=true;resultOverlay.style.display='none';}updateHud();refreshHub();}}catch{}}load();updateHud();refreshHub();if('serviceWorker'in navigator&&import.meta.env.PROD){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}
function frame(){const dt=Math.min(clock.getDelta(),.05);if(animationTestMode){if(warriorVisual){if(testAutoPlaying){testAutoTimer-=dt;if(testAutoTimer<=0){playTestClip(testClips[testClipIndex%testClips.length]);testClipIndex++;testAutoTimer=1.25;}}warriorVisual.update(dt);}const radius=4.8;camera.position.set(player.position.x+Math.sin(testOrbitAngle)*radius,2.5,player.position.z+Math.cos(testOrbitAngle)*radius);camera.lookAt(player.position.x,1.0,player.position.z);renderer.render(scene,camera);return;}combat.tick(dt);if(warriorVisual){const nextState=combat.state;const canInterruptAttack=nextState==='hit'||nextState==='dead'||nextState==='dodge';if((!warriorVisual.isAttackPlaying||canInterruptAttack)&&nextState!==warriorVisualState){warriorVisual.playForState(nextState);warriorVisualState=nextState;}warriorVisual.update(dt);}staminaBar.style.width=combat.stamina+'%';toastTimer=Math.max(0,toastTimer-dt);if(toastTimer===0)toast.classList.remove('show');for(let i=combatEffects.length-1;i>=0;i--){const effect=combatEffects[i];effect.life=Math.max(0,effect.life-dt);const progress=1-effect.life/effect.duration;effect.mesh.scale.setScalar(effect.mesh.scale.x+dt*2.8);(effect.mesh.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-progress);if(effect.life===0){scene.remove(effect.mesh);effect.mesh.geometry.dispose();(effect.mesh.material as THREE.Material).dispose();combatEffects.splice(i,1);}}const move=input.readMove();let mx=move.x,my=move.y;const mag=Math.hypot(mx,my);combat.setMoving(mag>.08);const speed=combat.isDodging()?11:5.2;player.position.x=THREE.MathUtils.clamp(player.position.x+mx*speed*dt,-18,18);player.position.z=THREE.MathUtils.clamp(player.position.z+my*speed*dt,-18,15);if(mag>.08){body.rotation.y=Math.atan2(mx,my);player.rotation.y=Math.atan2(mx,my);legs[0].rotation.x=Math.sin(performance.now()*.012)*.55;legs[1].rotation.x=-legs[0].rotation.x;}else{legs[0].rotation.x=THREE.MathUtils.damp(legs[0].rotation.x,0,8,dt);legs[1].rotation.x=THREE.MathUtils.damp(legs[1].rotation.x,0,8,dt);}for(const e of enemies){if(!e.alive){if(e.deathTimer>0){e.deathTimer=Math.max(0,e.deathTimer-dt);const ratio=Math.max(.04,e.deathTimer/.5);e.group.scale.y=(e.group.userData.baseScaleY||1)*ratio;e.group.position.y=(1-ratio)*.35;if(e.visual)e.visual.update(dt);if(e.deathTimer===0)e.group.visible=false;}continue;}e.hitFlash=Math.max(0,e.hitFlash-dt);e.attackCooldown=Math.max(0,e.attackCooldown-dt);const delta=player.position.clone().sub(e.group.position),dist=delta.length();if(e.attackWindup>0){e.attackWindup=Math.max(0,e.attackWindup-dt);if(e.attackWindup===0){e.telegraph.visible=false;if(dist<=1.8){if(combat.receiveHit()){combatAudio.play('hurt');cameraShake=Math.max(cameraShake,.18);hp=Math.max(0,hp-Math.max(1,12-defense));delta.normalize();player.position.addScaledVector(delta,.55);say('적의 공격에 피격!');updateHud();if(hp===0){hp=maxHp;player.position.set(0,0,5);combat.revive();say('쓰러졌습니다. 훈련장 입구에서 재정비합니다.');updateHud();}}else if(combat.isInvulnerable()){say('회피 성공!');}}}}else if(dist>1.25&&dist<16){delta.normalize();e.group.position.addScaledVector(delta,dt*1.65);e.group.rotation.y=Math.atan2(delta.x,delta.z);}else if(dist<=1.25&&e.attackCooldown===0){e.attackWindup=.58;e.attackCooldown=1.25;e.telegraph.visible=true;e.group.rotation.y=Math.atan2(delta.x,delta.z);}if(e.visual){const visualState=e.hitFlash>0?'hit':e.attackWindup>0?'attack':dist>1.25&&dist<16?'move':'idle';if(visualState!==e.visualState&&(!e.visual.isAttackPlaying||visualState==='hit')){if(visualState==='attack')e.visual.playAttack(e.isBoss?2:1);else e.visual.playForState(visualState);e.visualState=visualState;}e.visual.update(dt);}}
const desired=new THREE.Vector3(player.position.x,7.2,player.position.z+9.5);camera.position.lerp(desired,1-Math.exp(-4*dt));cameraShake=Math.max(0,cameraShake-dt);const shake= cameraShake*.55;camera.position.x+=Math.sin(performance.now()*.055)*shake;camera.position.y+=Math.cos(performance.now()*.071)*shake*.55;camera.lookAt(player.position.x,.8,player.position.z-1.2);saveTimer+=dt;if(saveTimer>5){saveTimer=0;save();}renderer.render(scene,camera);}renderer.setAnimationLoop(frame);window.addEventListener('pagehide',save);
