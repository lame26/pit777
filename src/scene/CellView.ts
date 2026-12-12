import * as T from 'three';
import { buildCell } from './cell';
import { RelicFactory } from './relicModels';
import { cellAngle, makeCanvas } from './textures';
import { defaultTiming, escapeTiming, initialGrid, Run } from '../engine/Run';
import type { Station } from '../engine/Run';
import type { CellSymbol } from '../types/clover';
import { CLOVER_CHARM_MAP } from '../data/cloverData';
import { CellAudio } from '../audio/CellAudio';

export interface SelectedCharm {
  id: string;
  source: 'stock' | 'owned';
}

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const views: Record<Station, [T.Vector3, T.Vector3, number]> = {
  slot: [vec(0.58, 2.32, 7.24), vec(0.06, 1.5, 0.15), 40],
  atm: [vec(-2.55, 1.92, 3.35), vec(-3.06, 1.32, -0.08), 42],
  shop: [vec(3.05, 1.62, 3.55), vec(3.05, 1.44, -0.4), 44],
  phone: [vec(4.45, 2.06, 1.75), vec(4.75, 2.05, -0.83), 40],
  floor: [vec(0, 3.38, 3.07), vec(0, 0, 2.83), 51],
  exit: [vec(-1.95, 1.85, 2.25), vec(-4.85, 1.58, 1.3), 46],
};
const shelfNames: Record<string, string> = {
  red_pepper: '고추',
  rabbit_foot: '토끼 발',
  car_battery: '배터리',
  cherry_photo: '체리 사진',
  clover_photo: '클로버',
  diamond_loupe: '돋보기',
  lucky_seven_ring: '777 반지',
  cloverpet: '복고양이',
  golden_horseshoe: '편자',
  prism_lens: '프리즘',
  megaphone: '확성기',
  holy_bible: '성경책',
  devil_horns: '악마 뿔',
  atm_chip: 'ATM 칩',
  loaded_dice: '주사위',
  nine_seal: '999 인장',
  lemon_stamp: '레몬 우표',
  bell_key: '종 열쇠',
  golden_cherry: '금체리',
  clover_crown: '왕관',
  fruit_basket: '바구니',
  treasure_map: '지도',
  diamond_mine: '광산',
  seven_altar: '제단',
  fake_coin: '가짜돈',
  cat_food: '통조림',
  shadow_book: '장부',
  last_spring: '태엽',
  chain_pendulum: '진자',
  echo_bell: '공명종',
  cigarette_pack: '담배갑',
  ticket_puncher: '펀처',
  briefcase: '가방',
  black_card: '블랙카드',
  lost_dollar: '달러',
  cardboard_house: '종이집',
  property_deed: '등기부',
  megaphone_pro: '붉은확성',
  vorago_idol: '석상',
  baphomet_bust: '바포메트',
  rusty_scale: '천칭',
  backup_generator: '발전기',
  overclock_switch: '오버클럭',
  magnet_coil: '전자석',
  freeze_watch: '시계',
  blood_pump: '펌프',
  blood_cross: '십자가',
  indulgence_scroll: '면죄부',
  sulfur_censer: '향로',
  abyss_eye: '심연눈',
  corpse_skull: '코어',
  corpse_arm_l: '열쇠A',
  corpse_arm_r: '열쇠B',
  corpse_leg_l: '열쇠C',
  corpse_leg_r: '열쇠D',
};
const fragment = `
uniform float visibility;
uniform sampler2D frame;
uniform float time;
uniform float shock;
uniform vec2 res;
varying vec2 uv0;

float bayer4(vec2 p){
  vec2 c = mod(floor(p), 4.0);
  int x = int(c.x);
  int y = int(c.y);
  int idx = y * 4 + x;
  if(idx==0) return 0.0/16.0;
  if(idx==1) return 8.0/16.0;
  if(idx==2) return 2.0/16.0;
  if(idx==3) return 10.0/16.0;
  if(idx==4) return 12.0/16.0;
  if(idx==5) return 4.0/16.0;
  if(idx==6) return 14.0/16.0;
  if(idx==7) return 6.0/16.0;
  if(idx==8) return 3.0/16.0;
  if(idx==9) return 11.0/16.0;
  if(idx==10) return 1.0/16.0;
  if(idx==11) return 9.0/16.0;
  if(idx==12) return 15.0/16.0;
  if(idx==13) return 7.0/16.0;
  if(idx==14) return 13.0/16.0;
  return 5.0/16.0;
}

void main(){
  vec2 uv = uv0;
  vec2 pixUv = (floor(uv * res) + 0.5) / res;
  vec2 split = (pixUv - 0.5) * (0.0007 + 0.018 * shock);
  vec3 c;
  c.r = texture2D(frame, pixUv + split).r;
  c.g = texture2D(frame, pixUv).g;
  c.b = texture2D(frame, pixUv - split).b;

  // Gritty PS1 bunker shadow contrast + subtle warm tungsten tint
  c = max(c, vec3(0.0));
  c = pow(c, vec3(1.04));
  c *= vec3(1.02, 1.01, 0.96);

  // Subtle CRT vignette before dithering so shadows dither authentically
  float vig = 1.0 - 0.36 * smoothstep(0.26, 0.80, length(uv - 0.5));
  c *= vig;

  // Ordered 4x4 Bayer dithering + PS1 color depth quantization (balanced for crisp text)
  float dither = (bayer4(floor(uv * res)) - 0.5) / 38.0;
  c = floor(clamp(c + dither, 0.0, 1.0) * 38.0 + 0.5) / 38.0;

  // Subtle CRT scanlines + faint analog grain
  float scan = 0.968 + 0.032 * cos(uv.y * res.y * 6.2831853);
  float grain = fract(sin(dot(floor(uv * res) + mod(time * 24.0, 173.0), vec2(12.9898, 78.233))) * 43758.5453);
  c = c * scan + (grain - 0.5) * (0.009 + 0.022 * shock);

  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= visibility;
}`;
export class CellView {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(40, 1, 0.05, 36);
  private cell: ReturnType<typeof buildCell>;
  private env: T.WebGLRenderTarget;
  private aim = views.slot[1].clone();
  private worldPos = views.slot[0].clone();
  private target = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    generateMipmaps: false,
  });
  private post = new T.Scene();
  private ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private noise = new T.ShaderMaterial({
    uniforms: {
      visibility: { value: 1 },
      frame: { value: this.target.texture },
      time: { value: 0 },
      shock: { value: 0 },
      res: { value: new T.Vector2(360, 240) },
    },
    vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: fragment,
  });
  private room = new T.HemisphereLight('#dcd2b2', '#4d4136', 0.94);
  private key = new T.SpotLight('#ffd498', 118, 21, 0.78, 0.52, 2);
  private strip = new T.PointLight('#ffbb68', 3.6, 4);
  private taskLight = new T.PointLight('#f2dec3', 0, 5);
  private redLight = new T.PointLight('#ff2010', 0, 11);
  private rim = new T.DirectionalLight('#c4d9c5', 1.7);
  private frame = 0;
  private previous = 0;
  private clock = 0;
  private shake = 0;
  private punch = 0;
  private kick = 0;
  private shock = 0;
  private serial = 0;
  private lastRoundSerial = 0;
  private lastDeadline = 1;
  private spinCoins = 0;
  private collecting: { mesh: T.Mesh; origin: T.Vector3 }[] = [];
  private collectAge = 0;
  private fallCue = 0;
  private oldGrid: CellSymbol[] = initialGrid;
  private lastPhase = 'choose';
  private lastHit = -1;
  private locked = Array<boolean>(5).fill(false);
  private tickAt = 0;
  private heartbeatAt = 0;
  private ringAt = 0;
  private leverAngle = 0;
  private leverSpeed = 0;
  private leverEase = 0;
  private coins: { mesh: T.Mesh; vx: number; vy: number; vz: number; settled: boolean }[] = [];
  private coinGeo = new T.CylinderGeometry(0.048, 0.048, 0.014, 14);
  private tube: T.Mesh | null = null;
  private tubeMat = new T.MeshBasicMaterial({
    color: '#ffe69b',
    depthTest: false,
    transparent: true,
    opacity: 0.8,
  });
  private observer: ResizeObserver;
  private atmText = '';
  private baseFov = 40;
  private wasArmed = false;
  private crtText = '';
  private dpr = 1;
  private pointer: { y: number; act: string; id: number } | null = null;
  private picks = new T.Group();
  private charmPicks = new T.Group();
  private relicFactory = new RelicFactory();
  private renderedStock?: string[];
  private renderedOwned?: string[];
  private highlighted = '';
  private selectedKey = '';
  private activeRelicMeshes: {
    key: string;
    mesh: T.Group;
    baseY: number;
    pedestal: T.Mesh;
    tag: T.Mesh;
  }[] = [];
  private holdTimer: number | null = null;
  private peekingKey: string | null = null;
  private readoutAnchor = new T.Vector3();
  private ray = new T.Raycaster();
  private blocked: () => boolean;
  private clearHold() {
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.peekingKey !== null) {
      this.peekingKey = null;
      this.onPeekCharm(null);
    }
  }
  private down = (e: PointerEvent) => {
    if (this.blocked()) return;
    this.audio.unlock();
    if (this.game.phase === 'chain') {
      this.game.skipHit();
      return;
    }
    const rect = this.host.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      this.camera,
    );

    // When viewing the 3D relic cabinet, raycast individual 3D charms first!
    if (this.game.station === 'shop' && this.game.free) {
      const hitCharm = this.ray.intersectObjects(this.charmPicks.children, false)[0]?.object.name;
      if (hitCharm) {
        const [, source, id] = hitCharm.split(':');
        const sel: SelectedCharm = { id, source: source as 'stock' | 'owned' };
        this.selectedKey = `${source}:${id}`;
        this.onSelectCharm(sel);
        this.rebuildShelf(false);
        this.pointer = { y: e.clientY, act: hitCharm, id: e.pointerId };
        this.renderer.domElement.setPointerCapture(e.pointerId);
        this.clearHold();
        this.holdTimer = window.setTimeout(() => {
          this.peekingKey = `${source}:${id}`;
          this.onPeekCharm(id);
        }, 160);
        return;
      }
    }

    const pick = this.ray.intersectObjects(this.picks.children, false)[0]?.object.name;
    if (!pick) return;
    this.pointer = { y: e.clientY, act: pick, id: e.pointerId };
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };
  private cancel = () => {
    this.clearHold();
    this.pointer = null;
  };
  private up = (e: PointerEvent) => {
    const p = this.pointer;
    this.clearHold();
    this.pointer = null;
    if (!p || p.id !== e.pointerId || this.blocked()) return;
    if (p.act.startsWith('charm:')) return;
    if (p.act === 'lever' && e.clientY - p.y >= -5) this.game.spin();
    if (p.act === 'button') this.game.arm();
    if (['atm', 'shop', 'phone'].includes(p.act)) {
      if (this.game.station !== p.act) this.game.go(p.act as Station);
      else if (p.act === 'atm') {
        const wallet = this.game.wallet;
        this.game.deposit();
        if (this.game.wallet < wallet) this.audio.playAtmDeposit();
      } else if (p.act === 'phone') this.game.answer();
    }
  };
  constructor(
    private host: HTMLElement,
    private game: Run,
    private audio: CellAudio,
    blocked: () => boolean,
    private onSelectCharm: (sel: SelectedCharm | null) => void,
    private onPeekCharm: (id: string | null) => void,
  ) {
    this.blocked = blocked;
    this.renderer = new T.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.setAttribute('aria-label', '3D 슬롯머신');
    host.append(this.renderer.domElement);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    const sky = makeCanvas(512, 256),
      ctx = sky.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#899f9a');
    gradient.addColorStop(0.48, '#626e61');
    gradient.addColorStop(0.55, '#403d31');
    gradient.addColorStop(1, '#272820');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ffe4b5';
    ctx.fillRect(94, 67, 130, 10);
    ctx.fillStyle = '#d5e8df';
    ctx.fillRect(365, 40, 34, 82);
    const map = new T.CanvasTexture(sky);
    map.colorSpace = T.SRGBColorSpace;
    map.mapping = T.EquirectangularReflectionMapping;
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.env = pmrem.fromEquirectangular(map);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();
    map.dispose();
    this.scene.background = new T.Color('#1d201a');
    this.scene.fog = new T.FogExp2('#24271f', 0.078);
    this.cell = buildCell(this.scene);
    this.scene.add(this.room, this.key, this.strip, this.redLight, this.rim, this.taskLight);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.00045;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.camera.near = 0.15;
    this.key.shadow.camera.far = 14;
    this.key.position.set(-1.9, 4.95, 3.0);
    this.key.target.position.set(0, 1.3, 0.15);
    this.scene.add(this.key.target);
    this.rim.position.set(3, 4, -0.8);
    this.strip.position.set(0.1, 2.59, 1.32);
    this.redLight.position.set(0.5, 2.35, 2.1);
    this.post.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.noise));
    this.scene.add(this.picks, this.charmPicks);
    const invisible = new T.MeshBasicMaterial({ visible: false });
    const pick = (name: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), invisible);
      m.name = name;
      m.position.set(x, y, z);
      this.picks.add(m);
    };
    pick('lever', 0.48, 1.45, 0.65, 1.66, 2.05, 0.22);
    pick('button', 0.43, 0.28, 0.43, -0.97, 1.57, 0.8);
    pick('atm', 1.38, 2.55, 1, -3.05, 1.25, -0.12);
    pick('shop', 1.8, 2.68, 0.65, 3.05, 1.4, -0.48);
    pick('phone', 1, 1.5, 0.54, 4.75, 2.08, -0.85);
    this.rebuildShelf(true);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.camera.position.copy(this.worldPos);
    this.camera.lookAt(this.aim);
    this.frame = requestAnimationFrame(this.loop);
  }
  private resize() {
    const w = Math.max(1, this.host.clientWidth),
      h = Math.max(1, this.host.clientHeight);
    this.dpr = Math.min(devicePixelRatio, 1.5, 1350 / Math.max(w, h));
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    // Balanced PS1 retro pixel density: gritty 3D edges while keeping CRT/ATM/tag text crisp
    const pixelSize = Math.min(w, h) >= 600 ? 1.85 : 1.3;
    const pw = Math.max(260, Math.round(w / pixelSize));
    const ph = Math.max(260, Math.round(h / pixelSize));
    this.target.setSize(pw, ph);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.noise.uniforms.res.value.set(pw, ph);
  }
  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(0.09, this.previous ? (now - this.previous) / 1000 : 1 / 60);
    this.previous = now;
    this.clock += dt;
    this.game.tick(dt);
    const g = this.game,
      c = this.cell;
    if (g.roundSerial !== this.lastRoundSerial || g.deadline !== this.lastDeadline) {
      this.clearCoins(g.roundSerial !== this.lastRoundSerial);
      this.lastRoundSerial = g.roundSerial;
      this.lastDeadline = g.deadline;
    }
    this.collectAge += dt;
    if (this.collecting.length) {
      const t = Math.min(1, this.collectAge / 0.3);
      for (const { mesh, origin } of this.collecting) {
        mesh.position.copy(origin);
        mesh.position.x -= t * t * 0.9;
        mesh.position.y += t * t * 0.72;
        mesh.scale.setScalar(1 - t);
        if (t === 1) this.scene.remove(mesh);
      }
      if (t === 1) this.collecting = [];
    }
    if (g.armed && !this.wasArmed) this.audio.playRedButton();
    this.wasArmed = g.armed;
    if (g.serial !== this.serial) {
      this.serial = g.serial;
      this.spinCoins = 0;
      this.locked.fill(false);
      this.audio.playLeverPull();
      this.leverSpeed = 9;
      this.leverEase = 0.18;
      this.lastHit = -1;
      c.reels.forEach((r, i) => {
        r.skin.paint(this.oldGrid, g.grid, g.outcome?.marks);
        r.m.rotation.x = -2.5 * cellAngle;
        this.locked[i] = false;
      });
      this.oldGrid = g.grid;
    }
    if (g.phase === 'spin') {
      if (this.clock > this.tickAt && !this.locked[4]) {
        this.audio.playReelTick();
        this.tickAt = this.clock + 0.085;
      }
      c.reels.forEach((r, i) => {
        const time = g.elapsed,
          end = g.stops[i],
          t = Math.min(1, time / end);
        // Integrate a ramp into steady motion, then strike the detent with remaining velocity.
        const progress = t < 0.16 ? (t * t) / (2 * 0.16 * 0.92) : (t - 0.08) / 0.92;
        const travel = 2 * Math.PI * 2 + 6 * cellAngle;
        if (t < 1) r.m.rotation.x = -2.5 * cellAngle - travel * progress;
        else {
          const age = time - end;
          r.m.rotation.x = -8.5 * cellAngle - 0.13 * Math.sin(age * 42) * Math.exp(-age * 15);
          if (!this.locked[i]) {
            this.locked[i] = true;
            this.audio.playReelStop(i);
            this.kick = 0.015;
            this.shake = 0.029;
          }
        }
      });
      if (g.tense && this.locked[2] && !this.locked[4] && this.clock > this.heartbeatAt) {
        this.audio.heartbeat();
        this.heartbeatAt = this.clock + 0.36;
      }
    }
    if (g.phase === 'chain' && this.lastHit !== g.hitIndex) {
      this.lastHit = g.hitIndex;
      c.reels.forEach((r) => (r.m.rotation.x = -8.5 * cellAngle));
      if (g.hit) {
        this.drawTube(g.hit.pattern.indices);
        const comboScale = Math.min(2.2, 1 + g.hitIndex * 0.18);
        const isEcho = Boolean(g.hit.isEcho);
        const isBig = g.hit.pattern.tier !== 'line' || isEcho;
        this.shake = (isBig ? 0.11 : 0.075) * Math.min(1.5, comboScale);
        this.punch = isBig ? 2.8 : 2;
        if (isBig || g.overdriveFlash > 0) this.shock = isEcho ? 0.95 : 0.85;
        this.audio.playPatternHit(g.hitIndex, isBig);
        const coinBurst = g.overdriveFlash > 0 ? 22 : Math.min(18, 4 + Math.ceil(Math.sqrt(g.hit.payout)));
        this.spawnCoins(coinBurst);
      } else if (g.outcome?.is666) {
        this.clearCoins(false);
        this.audio.play666Alarm();
        this.shake = 0.18;
        this.shock = 1.25;
      } else if (g.outcome?.is999) {
        this.audio.playPatternHit(5, true);
        this.shock = 0.9;
        this.spawnCoins(20);
      }
      if (g.outcome?.blocked666ByBible) this.audio.playBibleSave();
    }
    if (g.phase !== 'chain' && this.tube) {
      this.scene.remove(this.tube);
      this.tube.geometry.dispose();
      this.tube = null;
    }
    if (g.phase === 'fall') {
      if (this.lastPhase !== 'fall') {
        this.audio.playDefaultSiren();
        this.fallCue = 0;
      }
      const cues = [defaultTiming.unlock, defaultTiming.open, defaultTiming.silence, defaultTiming.drop];
      while (this.fallCue < cues.length && g.elapsed >= cues[this.fallCue]) {
        switch (this.fallCue++) {
          case 0:
            this.audio.unlockGrate();
            break;
          case 1:
            this.audio.openGrate();
            break;
          case 2:
            this.audio.hush();
            break;
          case 3:
            this.audio.playTrapdoorDrop();
            break;
        }
      }
    }
    if (g.phase === 'ring' && (this.lastPhase !== 'ring' || this.clock >= this.ringAt)) {
      this.audio.playPhoneRing();
      this.ringAt = this.clock + 1.8;
    }
    if (g.phase === 'escape') {
      if (this.lastPhase !== 'escape') {
        this.audio.unlockGrate();
      } else if (g.elapsed >= escapeTiming.open && g.elapsed - dt < escapeTiming.open) {
        this.audio.openGrate();
      } else if (g.elapsed >= escapeTiming.glow && g.elapsed - dt < escapeTiming.glow) {
        this.audio.playBibleSave();
      }
    }
    this.lastPhase = g.phase;
    const still = g.phase === 'chain' && !!g.hit && g.elapsed < 0.06;
    if (!still) {
      this.leverEase = Math.max(0, this.leverEase - dt);
      const target = this.leverEase > 0 ? 1.24 : 0;
      // Substeps keep the damped lever stable on slow frames.
      const count = Math.ceil(dt / 0.012),
        step = dt / count;
      for (let i = 0; i < count; i++) {
        this.leverSpeed += ((target - this.leverAngle) * 150 - this.leverSpeed * 14) * step;
        this.leverAngle += this.leverSpeed * step;
      }
      c.pivot.rotation.x = this.leverAngle;
      this.moveCoins(dt);
    }
    c.buttonMat.emissiveIntensity =
      g.charged.length && !g.armed ? 1.25 + 0.32 * Math.sin(this.clock * 6) : g.armed ? 1.7 : 0.12;
    c.button.position.y = g.armed ? 1.54 : 1.575;
    c.receiver.rotation.z =
      g.phase === 'ring' ? Math.sin(g.elapsed * 50) * 0.048 : g.phase === 'contract' ? -0.32 : 0;
    c.receiver.position.y = g.phase === 'contract' ? 2.7 : 2.47;
    const fall =
      g.phase === 'fall' || g.phase === 'over'
        ? g.phase === 'over'
          ? defaultTiming.end
          : g.elapsed
        : 0;
    c.doors.forEach(
      (d, i) =>
        (d.rotation.z =
          (i === 0 ? -1 : 1) *
          1.48 *
          T.MathUtils.smoothstep(fall, defaultTiming.open, defaultTiming.silence)),
    );
    const alarm = g.phase === 'fall' || g.phase === 'over';
    const curse = alarm || (g.phase === 'chain' && g.outcome?.is666);
    const overdrive = g.overdriveFlash > 0 ? 1 + 0.45 * Math.sin(this.clock * 18) : 1;
    this.key.intensity = curse ? 0 : (113 + Math.sin(this.clock * 61) * 0.8) * overdrive;
    this.room.intensity = curse ? 0.1 : 0.98 * overdrive;
    this.rim.intensity = curse ? 0.04 : 1.4;
    this.strip.intensity = curse
      ? 0
      : g.phase === 'spin' && g.tense && this.locked[2] && !this.locked[4]
        ? 6 + Math.sin(this.clock * 15) * 1.6
        : 3 * overdrive;

    // Phase 2: 3D Drawer slide + Key Lockbox + Exit Door Escape Cutscene
    c.drawerMeshes.forEach((dm, i) => {
      const unlocked = i < g.unlockedDrawers;
      const hasItem = g.drawers[i] !== null;
      const targetZ = unlocked ? (hasItem ? -0.18 : -0.26) : -0.34;
      dm.position.z = T.MathUtils.lerp(dm.position.z, targetZ, Math.min(1, dt * 8));
    });
    const showKey = g.drawerKeyReady || g.skeletonKeyReady;
    c.lockboxKey.visible = showKey;
    if (showKey) {
      c.lockboxKey.rotation.y = Math.sin(this.clock * 3.2) * 0.35;
      c.keyGlow.color.set(g.skeletonKeyReady ? '#fff5d6' : '#f5b841');
    }
    const esc =
      g.phase === 'escape'
        ? g.elapsed
        : g.phase === 'escaped'
          ? escapeTiming.end
          : 0;
    const doorOpen = T.MathUtils.smoothstep(esc, escapeTiming.open, escapeTiming.glow);
    c.exitDoor.rotation.y = -doorOpen * 1.55;
    c.exitLightMat.opacity = doorOpen * 0.95;
    c.exitPointLight.intensity = doorOpen * 45;
    c.white.color.set(curse ? '#211b17' : '#dfebd3');
    c.amber.color.set(curse ? '#592922' : '#ffd697');
    c.marquee.color.set(curse ? '#674237' : '#ffffff');
    this.scene.environmentIntensity = curse ? 0.045 : 0.5;
    this.redLight.intensity = curse && g.elapsed > 0.15 ? 42 + 18 * Math.sin(this.clock * 14) : 0;
    if (alarm) {
      this.redLight.position.set(Math.sin(fall * 5.5) * 3.1, 2.8, 1.4 + Math.cos(fall * 5.5) * 1.1);
      this.redLight.intensity = fall < defaultTiming.silence ? 44 + 22 * Math.cos(fall * 8) : 3;
      if (fall < defaultTiming.unlock) this.shake = 0.016;
    } else if (curse) {
      // Sweeping emergency red beacon across concrete walls during 666
      this.redLight.position.set(Math.sin(this.clock * 9.5) * 3.2, 2.65, 1.8 + Math.cos(this.clock * 9.5) * 1.2);
    } else this.redLight.position.set(0.5, 2.35, 2.1);
    this.noise.uniforms.visibility.value = 1 - T.MathUtils.smoothstep(fall, 4.14, defaultTiming.end);
    this.taskLight.intensity = T.MathUtils.lerp(
      this.taskLight.intensity,
      ['atm', 'shop', 'phone'].includes(g.station) ? 8 : 0,
      1 - Math.exp(-dt * 5),
    );
    const stationX = g.station === 'atm' ? -3.05 : g.station === 'shop' ? 3.05 : 4.75;
    this.taskLight.position.set(stationX - 0.6, 3.22, 0.49);
    this.cameraUpdate(dt, fall, still);
    if (g.hit) {
      const top = this.readoutAnchor.set(0, 2.72, 0.82).project(this.camera);
      this.host.parentElement?.style.setProperty('--hit-y', ((1 - top.y) * 50).toFixed(2) + '%');
    }
    if (this.tube) this.tubeMat.opacity = 0.65 + 0.23 * Math.cos(g.elapsed * 9);
    this.displayCRT();
    this.rebuildShelf(false);
    // Subtle hover/float animation for selected or held 3D charms inside the glass cabinet
    for (const item of this.activeRelicMeshes) {
      const isPeek = this.peekingKey === item.key;
      const isSel = this.selectedKey === item.key;
      const targetY = item.baseY + (isPeek ? 0.1 : isSel ? 0.045 : 0);
      item.mesh.position.y = T.MathUtils.lerp(item.mesh.position.y, targetY, 1 - Math.exp(-dt * 12));
      if (isPeek || isSel) {
        item.mesh.rotation.y += dt * (isPeek ? 2.6 : 0.9);
      } else {
        item.mesh.rotation.y = T.MathUtils.lerp(item.mesh.rotation.y, 0, 1 - Math.exp(-dt * 6));
      }
    }
    this.noise.uniforms.time.value = this.clock * 17;
    this.noise.uniforms.shock.value = this.shock;
    this.shock *= Math.exp(-dt * 4);
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.post, this.ortho);
  };
  private cameraUpdate(dt: number, fall: number, still: boolean) {
    const [pos, look, fov] = views[this.game.station],
      target = pos.clone(),
      aim = look.clone();
    const isPortrait = this.camera.aspect < 0.72;
    // Portrait mobile framing: shift look target down slightly so the 3D machine/cabinet sits cleanly above thumb controls
    if (isPortrait && (this.game.station === 'slot' || this.game.station === 'shop' || this.game.station === 'atm')) {
      aim.y -= this.game.station === 'slot' ? 0.28 : 0.18;
    }
    const width = this.game.station === 'slot' ? (isPortrait ? 4.28 : 3.86) : 2.1;
    const minHeight = this.game.station === 'shop' ? 3.25 : this.game.station === 'slot' ? 3.9 : 2.7;
    const dist = target.distanceTo(aim);
    const halfTan = Math.tan((fov * Math.PI) / 360);
    const needW = width / (2 * halfTan * this.camera.aspect);
    const needH = minHeight / (2 * halfTan);
    const need = Math.max(needW, needH);
    if (need > dist)
      target
        .sub(aim)
        .multiplyScalar(need / dist)
        .add(aim);
    if (fall > defaultTiming.drop) {
      const drop = (fall - defaultTiming.drop) ** 2 * 8.4;
      target.y -= drop;
      aim.y -= drop;
    }
    const lerp = 1 - Math.exp(-dt * 5);
    this.worldPos.lerp(target, lerp);
    this.aim.lerp(aim, lerp);
    this.camera.position.copy(this.worldPos);
    if (!still) {
      this.shake *= Math.exp(-dt * 11);
      this.punch *= Math.exp(-dt * 8);
      this.kick *= Math.exp(-dt * 20);
    }
    this.camera.position.x += Math.sin(this.clock * 111) * this.shake;
    this.camera.position.y += Math.sin(this.clock * 137) * this.shake * 0.6 - this.kick;
    this.camera.lookAt(this.aim);
    this.baseFov = T.MathUtils.lerp(this.baseFov, fov, lerp);
    this.camera.fov = this.baseFov - this.punch;
    this.camera.updateProjectionMatrix();
  }
  private displayCRT() {
    const g = this.game,
      hit = g.hit;
    const debt = g.paid + ' / ' + g.quota + ' C';
    if (this.atmText !== debt) {
      this.atmText = debt;
      const ctx = this.cell.atmCanvas.getContext('2d')!;
      ctx.fillStyle = '#192b20';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#b4d29a';
      ctx.font = 'bold 31px monospace';
      ctx.fillText('CREDIT RECEIVED', 22, 66);
      ctx.font = 'bold 58px monospace';
      ctx.fillText(debt, 22, 153, 475);
      ctx.fillStyle = '#7e9c70';
      ctx.font = '26px monospace';
      ctx.fillText('DEADLINE  /  ' + g.deadline, 22, 215);
      this.cell.atmTex.needsUpdate = true;
    }
    if (g.phase === 'fall' || g.phase === 'over') {
      const bright = Math.floor(g.elapsed * 3) % 2 === 0;
      const key = 'DEFAULT' + bright;
      if (this.crtText !== key) {
        this.crtText = key;
        const ctx = this.cell.crtCanvas.getContext('2d')!;
        ctx.fillStyle = bright ? '#80271d' : '#361511';
        ctx.fillRect(0, 0, 768, 140);
        ctx.fillStyle = '#ffdbb6';
        ctx.font = 'bold 52px monospace';
        ctx.fillText('DEBT DEFAULT', 20, 52);
        ctx.font = 'bold 60px monospace';
        ctx.fillText('TERMINATION', 20, 100);
        this.cell.crtTex.needsUpdate = true;
      }
      return;
    }
    const shown = hit
      ? Math.min(hit.payout, Math.floor(hit.payout * Math.min(1, g.elapsed / 0.48)))
      : g.pot;
    const a = hit
      ? 'CHAIN ' +
        String(g.hitIndex + 1).padStart(2, '0') +
        '   ' +
        hit.symbolValue +
        ' x ' +
        hit.symbolMult +
        ' x ' +
        hit.patternValue +
        ' x ' +
        hit.patternMult +
        ' ='
      : g.phase === 'chain' && g.outcome?.is666
        ? '666  /  FORFEIT'
        : g.phase === 'spin'
          ? 'REELS IN MOTION'
          : 'ROUND CREDIT';
    const b = (hit ? '+' : '') + String(shown).padStart(4, '0') + ' C';
    if (this.crtText === a + b) return;
    this.crtText = a + b;
    const x = this.cell.crtCanvas.getContext('2d')!;
    x.fillStyle = '#15251a';
    x.fillRect(0, 0, 768, 140);
    x.fillStyle = '#97b681';
    x.font = 'bold 32px monospace';
    x.textBaseline = 'middle';
    x.fillText(a, 22, 39, 720);
    x.fillStyle = '#d0dda0';
    x.font = 'bold 66px monospace';
    x.fillText(b, 22, 99, 720);
    x.fillStyle = 'rgba(0,0,0,.17)';
    for (let i = 0; i < 140; i += 5) x.fillRect(0, i, 768, 1);
    this.cell.crtTex.needsUpdate = true;
  }
  private drawTube(indices: number[]) {
    if (this.tube) {
      this.scene.remove(this.tube);
      this.tube.geometry.dispose();
    }
    const curve = new T.CurvePath<T.Vector3>();
    const points = indices.map((i) =>
      vec(((i % 5) - 2) * 0.451, 2.13 + (1 - Math.floor(i / 5)) * 0.351, 0.82),
    );
    for (let i = 1; i < points.length; i++) curve.add(new T.LineCurve3(points[i - 1], points[i]));
    this.tube = new T.Mesh(new T.TubeGeometry(curve, points.length * 4, 0.02, 6, false), this.tubeMat);
    this.tube.renderOrder = 4;
    this.scene.add(this.tube);
  }
  private clearCoins(collect: boolean) {
    for (const item of this.collecting) this.scene.remove(item.mesh);
    this.collecting = [];
    this.collectAge = 0;
    for (const { mesh } of this.coins) {
      if (collect) this.collecting.push({ mesh, origin: mesh.position.clone() });
      else this.scene.remove(mesh);
    }
    this.coins = [];
  }
  private spawnCoins(requested: number) {
    const n = Math.min(requested, 22 - this.spinCoins);
    this.spinCoins += n;
    for (let i = 0; i < n; i++) {
      const mesh = new T.Mesh(this.coinGeo, this.cell.brass);
      mesh.position.set((Math.random() - 0.5) * 0.52, 0.81, 0.72);
      this.scene.add(mesh);
      this.coins.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.0,
        vy: 0.62 + Math.random() * 0.65,
        vz: 0.28 + Math.random() * 0.33,
        settled: false,
      });
    }
  }
  private moveCoins(dt: number) {
    for (const c of this.coins) {
      if (c.settled) continue;
      const p = c.mesh.position;
      c.vy -= 5.2 * dt;
      p.x = T.MathUtils.clamp(p.x + c.vx * dt, -0.7, 0.7);
      p.y += c.vy * dt;
      p.z = Math.min(0.93, p.z + c.vz * dt);
      c.mesh.rotation.x += dt * 8;
      c.mesh.rotation.z += dt * 5;
      if (c.vy < 0) {
        let floor = 0.52;
        for (const other of this.coins)
          if (
            other.settled &&
            (other.mesh.position.x - p.x) ** 2 + (other.mesh.position.z - p.z) ** 2 < 0.096 ** 2
          )
            floor = Math.max(floor, other.mesh.position.y + 0.014);
        if (p.y > floor) continue;
        p.y = floor;
        c.vy *= -0.22;
        c.vx *= 0.55;
        c.vz *= 0.55;
        if (c.vy < 0.45) {
          c.settled = true;
          c.mesh.rotation.set(0, c.mesh.rotation.y, 0);
          if (Math.random() < 0.22) this.audio.coin();
        }
      }
    }
  }
  private shelfInvisible = new T.MeshBasicMaterial({ visible: false });
  private baseMat = new T.MeshStandardMaterial({ color: '#1d211d', roughness: 0.78, metalness: 0.3 });
  private selMat = new T.MeshStandardMaterial({
    color: '#cfa45a',
    emissive: '#8f6726',
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  private clearShelf() {
    const materials = new Set<T.Material>();
    for (const root of [this.cell.shopShelf, this.charmPicks]) {
      root.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return;
        obj.geometry.dispose();
        for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          if (mat.userData.shelfTag) materials.add(mat);
        }
      });
      root.clear();
    }
    for (const mat of materials) {
      if (mat instanceof T.MeshBasicMaterial) mat.map?.dispose();
      mat.dispose();
    }
    this.activeRelicMeshes = [];
  }
  private rebuildShelf(force: boolean) {
    const g = this.game;
    if (!force && g.stock === this.renderedStock && g.charms === this.renderedOwned) {
      if (this.highlighted !== this.selectedKey) this.highlightSelection();
      return;
    }
    this.renderedStock = g.stock;
    this.renderedOwned = g.charms;
    const [source, id] = this.selectedKey.split(':');
    if (
      (this.selectedKey || g.stock.length || g.charms.length) &&
      !(source === 'stock' ? g.stock : g.charms).includes(id)
    ) {
      const first: SelectedCharm | null = g.stock.length
        ? { source: 'stock', id: g.stock[0] }
        : g.charms.length
          ? { source: 'owned', id: g.charms[0] }
          : null;
      this.selectedKey = first ? first.source + ':' + first.id : '';
      this.onSelectCharm(first);
    }
    this.clearShelf();
    const sx = 3.05;
    // Top & Middle shelves: 4 for-sale charms
    const stockPositions: [number, number][] = [
      [sx - 0.38, 1.87 + 0.035],
      [sx + 0.38, 1.87 + 0.035],
      [sx - 0.38, 1.18 + 0.035],
      [sx + 0.38, 1.18 + 0.035],
    ];

    g.stock.slice(0, 4).forEach((id, i) => {
      const c = CLOVER_CHARM_MAP[id];
      if (!c) return;
      const [x, y] = stockPositions[i];
      const itemKey = `stock:${id}`;
      const isSel = this.selectedKey === itemKey;

      // Pedestal
      const ped = new T.Mesh(new T.BoxGeometry(0.46, 0.045, 0.3), isSel ? this.selMat : this.baseMat);
      ped.position.set(x, y, -0.39);
      this.cell.shopShelf.add(ped);

      // 3D Charm Object (positioned slightly higher so front price tag never obscures it)
      const mesh = this.relicFactory.createCharmMesh(id);
      mesh.scale.setScalar(1.36);
      mesh.position.set(x, y + 0.055, -0.42);
      this.cell.shopShelf.add(mesh);

      // Brass Name & Price Tag mounted cleanly IN FRONT OF shelf lip (z=-0.156, shelf front is -0.175, glass is -0.145)
      const tag = this.relicFactory.createTagPlate(c.name, `${g.charmCost(id)} T`);
      tag.position.set(x, y - 0.07, -0.156);
      tag.rotation.x = -0.12;
      tag.renderOrder = 2;
      this.cell.shopShelf.add(tag);
      this.activeRelicMeshes.push({ key: itemKey, mesh, baseY: y + 0.055, pedestal: ped, tag: tag });

      // Individual Raycaster Hitbox
      const hit = new T.Mesh(new T.BoxGeometry(0.66, 0.68, 0.45), this.shelfInvisible);
      hit.name = `charm:${itemKey}`;
      hit.position.set(x, y + 0.16, -0.32);
      this.charmPicks.add(hit);
    });

    // Bottom shelf (y = 0.49): up to 10 owned charms neatly spaced (supports slot expansion!)
    const ownedList = g.charms.slice(0, 10);
    const count = Math.max(6, ownedList.length);
    const step = 1.52 / count;
    const pedW = Math.min(0.24, step * 0.94);
    const meshScale = ownedList.length > 6 ? 0.87 * (6 / ownedList.length) : 0.87;
    const tagScaleX = ownedList.length > 6 ? 0.435 * (6 / ownedList.length) : 0.435;
    ownedList.forEach((id, i) => {
      const c = CLOVER_CHARM_MAP[id];
      if (!c) return;
      const x = sx + (i - (count - 1) / 2) * step;
      const y = 0.545,
        z = -0.36;
      const itemKey = `owned:${id}`;
      const isSel = this.selectedKey === itemKey;

      const ped = new T.Mesh(new T.BoxGeometry(pedW, 0.035, 0.2), isSel ? this.selMat : this.baseMat);
      ped.position.set(x, y, z);
      this.cell.shopShelf.add(ped);

      const mesh = this.relicFactory.createCharmMesh(id);
      mesh.scale.setScalar(meshScale);
      mesh.position.set(x, y + 0.02, z);
      this.cell.shopShelf.add(mesh);

      const label = this.relicFactory.createTagPlate(shelfNames[id] ?? c.name);
      label.scale.set(tagScaleX, 0.47, 1);
      label.position.set(x, y - 0.055, -0.153);
      this.cell.shopShelf.add(label);
      this.activeRelicMeshes.push({ key: itemKey, mesh, baseY: y + 0.02, pedestal: ped, tag: label });
      const hit = new T.Mesh(new T.BoxGeometry(Math.max(0.14, step), 0.4, 0.28), this.shelfInvisible);
      hit.name = `charm:${itemKey}`;
      hit.position.set(x, y + 0.085, z + 0.12);
      this.charmPicks.add(hit);
    });
    this.highlightSelection();
  }
  private highlightSelection() {
    this.highlighted = this.selectedKey;
    for (const { key, pedestal, tag } of this.activeRelicMeshes) {
      const selected = key === this.selectedKey;
      pedestal.material = selected ? this.selMat : this.baseMat;
      (tag.material as T.MeshBasicMaterial).color.set(selected ? '#ffecad' : '#e1ead8');
    }
  }
  dispose() {
    this.clearHold();
    this.clearShelf();
    this.relicFactory.dispose();
    this.baseMat.dispose();
    this.selMat.dispose();
    this.shelfInvisible.dispose();
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.down);
    canvas.removeEventListener('pointerup', this.up);
    canvas.removeEventListener('pointercancel', this.cancel);
    const geos = new Set<T.BufferGeometry>([this.coinGeo]),
      mats = new Set<T.Material>([this.tubeMat]),
      textures = new Set<T.Texture>();
    for (const root of [this.scene, this.post])
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          geos.add(o.geometry);
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
        }
      });
    for (const m of mats) {
      for (const t of Object.values(m)) if (t instanceof T.Texture) textures.add(t);
      m.dispose();
    }
    textures.forEach((t) => t.dispose());
    geos.forEach((g) => g.dispose());
    this.target.dispose();
    this.env.dispose();
    this.key.shadow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }
}
