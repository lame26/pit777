import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glyph, makeCanvas, surface, texture } from './textures';

/**
 * 감방의 녹슨 철·황동·에나멜 톤과 100% 일치하는 18종 부적의 3D 로우폴리 메쉬 생성기
 */
export class RelicFactory {
  private brass = surface('brass', '#c79c59');
  private bronze = surface('brass', '#755a3b');
  private iron = surface('steel', '#3d413b');
  private dark = surface('steel', '#1e221e');
  private red = surface('paint', '#a82c22');
  private green = surface('paint', '#387544');
  private blue = surface('paint', '#2d688a');
  private ivory = surface('paint', '#cfc6ad');
  private gold = new T.MeshStandardMaterial({
    color: '#e5be69',
    roughness: 0.28,
    metalness: 0.85,
  });
  private crystal = new T.MeshPhysicalMaterial({
    color: '#7ac6e8',
    roughness: 0.14,
    metalness: 0.1,
    transmission: 0.35,
    clearcoat: 0.8,
  });
  private purpleCrystal = new T.MeshPhysicalMaterial({
    color: '#a375d6',
    roughness: 0.18,
    metalness: 0.15,
    clearcoat: 0.8,
  });

  private illustrations = new Map<string, T.MeshBasicMaterial>();
  private emblem(mark: 'cherry' | 'clover' | 'lemon' | 'seven' | 'nine') {
    let mat = this.illustrations.get(mark);
    if (!mat) {
      mat = new T.MeshBasicMaterial({ map: texture(glyph(mark)), transparent: true, depthWrite: false });
      this.illustrations.set(mark, mat);
    }
    return mat;
  }
  dispose() {
    const textures = new Set<T.Texture>();
    for (const mat of [
      this.brass,
      this.bronze,
      this.iron,
      this.dark,
      this.red,
      this.green,
      this.blue,
      this.ivory,
      this.gold,
      this.crystal,
      this.purpleCrystal,
      ...this.illustrations.values(),
    ]) {
      for (const value of Object.values(mat)) if (value instanceof T.Texture) textures.add(value);
      mat.dispose();
    }
    textures.forEach((t) => t.dispose());
    this.illustrations.clear();
  }

  createCharmMesh(id: string): T.Group {
    const g = new T.Group();

    const add = (geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    const turned = (profile: number[][], mat: T.Material, x: number, y: number, z = 0) =>
      add(
        new T.LatheGeometry(
          profile.map(([r, h]) => new T.Vector2(r, h)),
          24,
        ),
        mat,
        x,
        y,
        z,
      );
    const bead = (x: number, y: number, z: number, r = 0.011, mat: T.Material = this.gold) =>
      add(new T.SphereGeometry(r, 8, 6), mat, x, y, z);
    const outline = (pts: number[][], depth: number, mat: T.Material, x = 0, y = 0, z = 0) => {
      const shape = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)));
      shape.closePath();
      return add(
        new T.ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.004,
          bevelSegments: 2,
        }),
        mat,
        x,
        y,
        z,
      );
    };
    switch (id) {
      case 'red_pepper': {
        const spine = new T.CatmullRomCurve3([
          new T.Vector3(-0.065, 0.21, 0),
          new T.Vector3(-0.035, 0.16, 0),
          new T.Vector3(0.02, 0.081, 0),
          new T.Vector3(0.096, 0.049, 0.012),
        ]);
        const slices = 24,
          coords: number[] = [],
          uvs: number[] = [],
          indices: number[] = [];
        for (let j = 0; j <= slices; j++) {
          const t = j / slices,
            center = spine.getPoint(t),
            normal = spine
              .getTangent(t)
              .cross(new T.Vector3(0, 0, 1))
              .normalize();
          const radius = 0.047 * Math.pow(1 - t, 0.64) * (0.7 + 0.3 * Math.sin(t * Math.PI));
          for (let k = 0; k <= 12; k++) {
            const ang = (k * Math.PI) / 6;
            coords.push(
              center.x + radius * Math.cos(ang) * normal.x,
              center.y + radius * Math.cos(ang) * normal.y,
              center.z + radius * Math.sin(ang),
            );
            uvs.push(k / 12, t);
            const n = j * 13 + k;
            if (j < slices && k < 12) indices.push(n, n + 13, n + 1, n + 1, n + 13, n + 14);
          }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
        geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        add(geo, this.red);
        turned(
          [
            [0.014, 0],
            [0.04, 0.008],
            [0.021, 0.024],
            [0.011, 0.053],
          ],
          this.green,
          -0.065,
          0.202,
        );
        break;
      }

      case 'rabbit_foot': {
        add(new T.CylinderGeometry(0.042, 0.042, 0.05, 12), this.brass, 0, 0.21, 0);
        const fur = add(new T.CapsuleGeometry(0.055, 0.11, 6, 12), this.ivory, 0, 0.1, 0);
        fur.rotation.z = -0.15;
        turned(
          [
            [0.046, 0],
            [0.052, 0.008],
            [0.043, 0.016],
            [0.05, 0.025],
          ],
          this.gold,
          0,
          0.183,
        );
        for (const x of [-0.031, 0, 0.031]) {
          const toe = bead(x, 0.051, 0.031, 0.025, this.ivory);
          toe.scale.y = 1.6;
        }
        add(new T.TorusGeometry(0.035, 0.008, 6, 12), this.gold, 0, 0.25, 0);
        break;
      }

      case 'car_battery': {
        add(new RoundedBoxGeometry(0.22, 0.15, 0.14, 2, 0.014), this.iron, 0, 0.08, 0);
        add(new T.BoxGeometry(0.23, 0.025, 0.15), this.dark, 0, 0.16, 0);
        add(new T.CylinderGeometry(0.018, 0.018, 0.04, 10), this.red, -0.065, 0.19, 0);
        add(new T.CylinderGeometry(0.018, 0.018, 0.04, 10), this.blue, 0.065, 0.19, 0);
        add(new T.TorusGeometry(0.046, 0.008, 6, 18, Math.PI), this.dark, 0, 0.181, 0);
        outline(
          [
            [-0.014, 0.061],
            [0.01, 0.09],
            [0.001, 0.092],
            [0.013, 0.116],
            [-0.019, 0.083],
            [-0.008, 0.081],
          ],
          0.003,
          this.gold,
          0,
          0,
          0.073,
        );
        break;
      }

      case 'cherry_photo':
      case 'clover_photo':
      case 'lemon_stamp': {
        const frame = add(new T.BoxGeometry(0.18, 0.21, 0.022), this.ivory, 0, 0.115, 0);
        frame.rotation.x = -0.18;
        const pic = add(new T.BoxGeometry(0.145, 0.14, 0.026), this.dark, 0, 0.13, 0.002);
        pic.rotation.x = -0.18;
        const mark = id === 'cherry_photo' ? 'cherry' : id === 'clover_photo' ? 'clover' : 'lemon';
        const emblem = add(new T.PlaneGeometry(0.137, 0.137), this.emblem(mark), 0, 0.133, 0.021);
        emblem.rotation.x = -0.18;
        for (const x of [-0.077, 0.077]) bead(x, 0.207, 0.006, 0.006);
        add(new RoundedBoxGeometry(0.085, 0.01, 0.014, 2, 0.003), this.brass, 0, 0.035, 0.032);
        break;
      }

      case 'diamond_loupe': {
        const ring = add(new T.TorusGeometry(0.075, 0.016, 10, 20), this.brass, -0.02, 0.15, 0);
        ring.rotation.y = 0.2;
        const lens = add(new T.CylinderGeometry(0.068, 0.068, 0.012, 18), this.crystal, -0.02, 0.15, 0);
        lens.rotation.x = Math.PI / 2;
        const handle = add(new T.CylinderGeometry(0.016, 0.02, 0.12, 10), this.bronze, 0.055, 0.06, 0);
        handle.rotation.z = 0.65;
        const ferrule = turned(
          [
            [0.019, 0],
            [0.023, 0.009],
            [0.019, 0.023],
          ],
          this.gold,
          0.045,
          0.087,
        );
        ferrule.rotation.z = 0.65;
        break;
      }

      case 'lucky_seven_ring': {
        const band = add(new T.TorusGeometry(0.072, 0.02, 10, 20), this.gold, 0, 0.095, 0);
        band.rotation.y = 0.25;
        add(new RoundedBoxGeometry(0.093, 0.07, 0.059, 2, 0.013), this.red, 0, 0.175, 0);
        add(new T.PlaneGeometry(0.074, 0.063), this.emblem('seven'), 0, 0.175, 0.031);
        for (const x of [-0.041, 0.041]) bead(x, 0.177, 0.022, 0.01);
        break;
      }

      case 'cloverpet': {
        add(new T.SphereGeometry(0.085, 14, 12), this.green, 0, 0.095, 0);
        add(new T.SphereGeometry(0.02, 8, 8), this.dark, -0.032, 0.11, 0.072);
        add(new T.SphereGeometry(0.02, 8, 8), this.dark, 0.032, 0.11, 0.072);
        const leaf1 = add(new T.SphereGeometry(0.035, 8, 8), this.green, -0.03, 0.185, 0);
        leaf1.scale.y = 0.5;
        const leaf2 = add(new T.SphereGeometry(0.035, 8, 8), this.green, 0.03, 0.185, 0);
        leaf2.scale.y = 0.5;
        for (const x of [-0.071, 0.071]) {
          bead(x, 0.068, 0.05, 0.028, this.ivory);
          bead(x * 0.68, 0.026, 0.04, 0.028, this.bronze);
        }
        bead(0, 0.089, 0.08, 0.011, this.gold);
        break;
      }

      case 'golden_horseshoe': {
        const shoe = add(
          new T.TorusGeometry(0.095, 0.026, 10, 20, Math.PI * 1.45),
          this.gold,
          0,
          0.12,
          0,
        );
        shoe.rotation.z = Math.PI * 0.78;
        for (let i = 0; i < 7; i++) {
          const a = shoe.rotation.z + (i * Math.PI * 1.45) / 6;
          bead(Math.cos(a) * 0.095, 0.12 + Math.sin(a) * 0.095, 0.024, 0.008, this.dark);
        }
        break;
      }

      case 'prism_lens': {
        outline(
          [
            [-0.091, 0],
            [0.091, 0],
            [0, 0.18],
          ],
          0.065,
          this.purpleCrystal,
          0,
          0.028,
          -0.035,
        );
        for (const x of [-0.075, 0.075]) bead(x, 0.053, 0.036, 0.015);
        add(new T.CylinderGeometry(0.1, 0.11, 0.02, 3), this.bronze, 0, 0.015, 0);
        break;
      }

      case 'megaphone': {
        const horn = turned(
          [
            [0.014, 0],
            [0.026, 0.04],
            [0.046, 0.095],
            [0.092, 0.17],
            [0.095, 0.181],
            [0.085, 0.181],
            [0.077, 0.164],
            [0.025, 0.064],
          ],
          this.red,
          -0.085,
          0.143,
        );
        horn.rotation.z = -Math.PI / 2;
        const rim = add(new T.TorusGeometry(0.092, 0.007, 6, 24), this.gold, 0.092, 0.143, 0);
        rim.rotation.y = Math.PI / 2;
        outline(
          [
            [-0.035, 0.12],
            [-0.005, 0.12],
            [-0.018, 0.029],
            [-0.048, 0.024],
          ],
          0.025,
          this.iron,
          0,
          0,
          -0.01,
        );
        break;
      }

      case 'holy_bible': {
        const book = add(new T.BoxGeometry(0.15, 0.21, 0.065), this.bronze, 0, 0.11, 0);
        book.rotation.y = -0.25;
        const pages = add(
          new RoundedBoxGeometry(0.136, 0.196, 0.043, 2, 0.004),
          this.ivory,
          0.006,
          0.11,
          0,
        );
        pages.rotation.y = -0.25;
        for (const y of [0.033, 0.19]) bead(-0.067, y, 0.019, 0.008);
        const vBar = add(new T.BoxGeometry(0.022, 0.11, 0.072), this.gold, 0, 0.12, 0);
        vBar.rotation.y = -0.25;
        const hBar = add(new T.BoxGeometry(0.075, 0.022, 0.072), this.gold, 0, 0.14, 0);
        hBar.rotation.y = -0.25;
        break;
      }

      case 'devil_horns': {
        for (const s of [-1, 1]) {
          const horn = outline(
            [
              [-0.039, 0],
              [0.031, 0],
              [0.037, 0.054],
              [0.023, 0.123],
              [-0.022, 0.182],
              [-0.01, 0.111],
              [-0.031, 0.054],
            ],
            0.033,
            this.red,
            s * 0.059,
            0.033,
            -0.02,
          );
          horn.scale.x = s;
          turned(
            [
              [0.044, 0],
              [0.047, 0.012],
              [0.036, 0.021],
            ],
            this.gold,
            s * 0.059,
            0.028,
          );
        }
        add(new T.CylinderGeometry(0.09, 0.095, 0.035, 14), this.dark, 0, 0.02, 0);
        break;
      }

      case 'atm_chip': {
        const board = add(new T.BoxGeometry(0.17, 0.17, 0.025), this.green, 0, 0.11, 0);
        board.rotation.x = -0.22;
        const core = add(new T.BoxGeometry(0.085, 0.085, 0.035), this.gold, 0, 0.11, 0.005);
        core.rotation.x = -0.22;
        for (let i = 0; i < 5; i++) {
          for (const side of [-1, 1])
            add(
              new T.BoxGeometry(0.029, 0.005, 0.008),
              this.gold,
              side * 0.063,
              0.061 + i * 0.022,
              0.027 - i * 0.005,
            );
        }

        break;
      }

      case 'loaded_dice': {
        const die = add(new RoundedBoxGeometry(0.14, 0.14, 0.14, 3, 0.018), this.ivory, 0, 0.096, 0);
        const pip = (x: number, y: number, z: number) => {
          const m = new T.Mesh(new T.SphereGeometry(0.012, 9, 6), this.dark);
          m.position.set(x, y, z);
          die.add(m);
        };
        for (const side of [-1, 1]) {
          pip(side * 0.035, side * 0.035, 0.069);
          pip(-0.069, side * 0.032, 0.028);
          pip(-0.069, side * 0.032, -0.028);
        }
        pip(0, 0, 0.069);
        pip(0, 0.07, 0);
        die.rotation.set(0.15, 0.43, 0.13);
        break;
      }

      case 'nine_seal': {
        const seal = add(new T.CylinderGeometry(0.095, 0.095, 0.035, 20), this.gold, 0, 0.11, 0);
        seal.rotation.x = Math.PI / 2 - 0.18;
        const inner = add(new T.CylinderGeometry(0.068, 0.068, 0.04, 20), this.dark, 0, 0.11, 0);
        inner.rotation.x = Math.PI / 2 - 0.18;
        add(new T.PlaneGeometry(0.126, 0.124), this.emblem('nine'), 0, 0.111, 0.032);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          bead(0.08 * Math.cos(a), 0.11 + 0.08 * Math.sin(a), 0.023, 0.006);
        }
        break;
      }

      case 'golden_cherry': {
        add(new T.SphereGeometry(0.052, 16, 14), this.gold, -0.04, 0.06, 0.01);
        add(new T.SphereGeometry(0.052, 16, 14), this.red, 0.04, 0.065, -0.01);
        add(new T.CylinderGeometry(0.008, 0.008, 0.13, 8), this.gold, -0.02, 0.14, 0).rotation.z = -0.25;
        add(new T.CylinderGeometry(0.008, 0.008, 0.13, 8), this.gold, 0.02, 0.14, 0).rotation.z = 0.25;
        break;
      }

      case 'clover_crown': {
        add(new T.CylinderGeometry(0.09, 0.075, 0.06, 12, 1, true), this.gold, 0, 0.06, 0);
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          add(new T.ConeGeometry(0.022, 0.065, 6), this.gold, Math.cos(a) * 0.078, 0.115, Math.sin(a) * 0.078);
        }
        add(new T.OctahedronGeometry(0.032, 0), this.green, 0, 0.11, 0.065);
        break;
      }

      case 'fruit_basket': {
        add(new T.CylinderGeometry(0.11, 0.075, 0.085, 14), this.bronze, 0, 0.055, 0);
        add(new T.SphereGeometry(0.036, 12, 10), this.red, -0.035, 0.11, 0.02);
        add(new T.SphereGeometry(0.038, 12, 10), this.gold, 0.038, 0.11, -0.01);
        add(new T.SphereGeometry(0.032, 12, 10), this.green, 0, 0.125, -0.02);
        break;
      }

      case 'treasure_map':
      case 'property_deed':
      case 'indulgence_scroll': {
        const scroll = add(
          new T.CylinderGeometry(0.032, 0.032, 0.2, 12),
          id === 'property_deed' ? this.gold : this.ivory,
          0,
          0.07,
          0,
        );
        scroll.rotation.z = Math.PI / 2 - 0.15;
        add(new T.TorusGeometry(0.036, 0.008, 8, 16), this.red, 0, 0.07, 0).rotation.y = Math.PI / 2;
        add(new T.CylinderGeometry(0.012, 0.012, 0.04, 8), this.bronze, -0.1, 0.055, 0).rotation.z = Math.PI / 2;
        add(new T.CylinderGeometry(0.012, 0.012, 0.04, 8), this.bronze, 0.1, 0.085, 0).rotation.z = Math.PI / 2;
        break;
      }

      case 'diamond_mine':
      case 'abyss_eye': {
        add(new T.OctahedronGeometry(0.085, 0), id === 'abyss_eye' ? this.red : this.blue, 0, 0.12, 0);
        const halo = add(new T.TorusGeometry(0.105, 0.012, 8, 20), this.gold, 0, 0.12, 0);
        halo.rotation.x = 0.45;
        break;
      }

      case 'seven_altar':
      case 'baphomet_bust':
      case 'vorago_idol': {
        add(new T.CylinderGeometry(0.075, 0.095, 0.05, 10), this.dark, 0, 0.035, 0);
        add(new T.CylinderGeometry(0.045, 0.06, 0.12, 10), id === 'vorago_idol' ? this.iron : this.bronze, 0, 0.115, 0);
        add(new T.SphereGeometry(0.044, 12, 10), id === 'seven_altar' ? this.gold : this.red, 0, 0.195, 0);
        break;
      }

      case 'fake_coin': {
        const coin = add(new T.TorusGeometry(0.072, 0.022, 10, 20), this.iron, 0, 0.11, 0);
        coin.rotation.y = 0.25;
        break;
      }

      case 'cat_food':
      case 'sulfur_censer': {
        add(
          new T.CylinderGeometry(0.075, 0.075, 0.11, 18),
          id === 'sulfur_censer' ? this.gold : this.iron,
          0,
          0.07,
          0,
        );
        add(new T.TorusGeometry(0.076, 0.009, 8, 18), this.bronze, 0, 0.125, 0).rotation.x = Math.PI / 2;
        add(new T.SphereGeometry(0.028, 10, 8), this.red, 0, 0.145, 0);
        break;
      }

      case 'shadow_book': {
        add(new RoundedBoxGeometry(0.16, 0.045, 0.19, 2, 0.008), this.dark, 0, 0.04, 0);
        add(new RoundedBoxGeometry(0.148, 0.034, 0.175, 2, 0.005), this.ivory, 0.004, 0.04, 0);
        add(new T.OctahedronGeometry(0.026, 0), this.blue, 0, 0.075, 0);
        break;
      }

      case 'last_spring':
      case 'magnet_coil': {
        for (let i = 0; i < 4; i++) {
          const r = add(
            new T.TorusGeometry(0.062, 0.013, 8, 18),
            id === 'magnet_coil' ? this.red : this.gold,
            0,
            0.045 + i * 0.034,
            0,
          );
          r.rotation.x = Math.PI / 2;
        }
        break;
      }

      case 'chain_pendulum':
      case 'freeze_watch': {
        const watch = add(new T.CylinderGeometry(0.075, 0.075, 0.026, 20), this.gold, 0, 0.105, 0);
        watch.rotation.x = Math.PI / 2;
        const face = add(new T.CylinderGeometry(0.06, 0.06, 0.03, 16), this.ivory, 0, 0.105, 0);
        face.rotation.x = Math.PI / 2;
        add(new T.TorusGeometry(0.024, 0.007, 6, 12), this.gold, 0, 0.195, 0);
        break;
      }

      case 'echo_bell': {
        add(new T.ConeGeometry(0.085, 0.14, 16), this.gold, 0, 0.11, 0);
        add(new T.SphereGeometry(0.024, 10, 8), this.bronze, 0, 0.038, 0);
        add(new T.TorusGeometry(0.024, 0.008, 6, 12), this.gold, 0, 0.185, 0);
        break;
      }

      case 'cigarette_pack':
      case 'briefcase':
      case 'cardboard_house': {
        const mat =
          id === 'briefcase' ? this.dark : id === 'cardboard_house' ? this.bronze : this.ivory;
        add(new RoundedBoxGeometry(0.17, 0.12, 0.09, 2, 0.01), mat, 0, 0.075, 0);
        add(new T.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), this.gold, 0, 0.135, 0);
        break;
      }

      case 'ticket_puncher':
      case 'overclock_switch':
      case 'backup_generator':
      case 'blood_pump': {
        const mat = id === 'blood_pump' ? this.red : id === 'backup_generator' ? this.blue : this.iron;
        add(new RoundedBoxGeometry(0.16, 0.08, 0.12, 2, 0.01), this.dark, 0, 0.055, 0);
        add(new T.CylinderGeometry(0.045, 0.045, 0.06, 14), mat, 0, 0.115, 0);
        add(new T.SphereGeometry(0.024, 10, 8), this.gold, 0.055, 0.11, 0.03);
        break;
      }

      case 'black_card':
      case 'lost_dollar': {
        const card = add(
          new RoundedBoxGeometry(0.18, 0.11, 0.016, 2, 0.004),
          id === 'black_card' ? this.dark : this.green,
          0,
          0.085,
          0,
        );
        card.rotation.x = -0.22;
        add(new T.BoxGeometry(0.05, 0.035, 0.02), this.gold, -0.04, 0.09, 0.005);
        break;
      }

      case 'megaphone_pro': {
        const cone = add(new T.ConeGeometry(0.085, 0.18, 16, 1, true), this.red, 0.01, 0.12, 0);
        cone.rotation.z = -Math.PI / 2 + 0.15;
        add(new T.CylinderGeometry(0.016, 0.016, 0.09, 8), this.dark, -0.03, 0.05, 0);
        break;
      }

      case 'rusty_scale': {
        add(new T.CylinderGeometry(0.014, 0.022, 0.16, 8), this.bronze, 0, 0.09, 0);
        add(new T.BoxGeometry(0.19, 0.014, 0.014), this.gold, 0, 0.16, 0);
        add(new T.CylinderGeometry(0.04, 0.02, 0.016, 12), this.gold, -0.085, 0.095, 0);
        add(new T.CylinderGeometry(0.04, 0.02, 0.016, 12), this.gold, 0.085, 0.095, 0);
        break;
      }

      case 'blood_cross': {
        add(new RoundedBoxGeometry(0.04, 0.2, 0.024, 2, 0.005), this.red, 0, 0.115, 0);
        add(new RoundedBoxGeometry(0.13, 0.038, 0.024, 2, 0.005), this.red, 0, 0.145, 0);
        add(new T.OctahedronGeometry(0.024, 0), this.gold, 0, 0.145, 0.018);
        break;
      }

      case 'corpse_skull': {
        // Golden master-key core ring + diamond center
        add(new T.TorusGeometry(0.082, 0.018, 10, 20), this.gold, 0, 0.12, 0);
        add(new T.OctahedronGeometry(0.052, 0), this.crystal, 0, 0.12, 0);
        add(new T.CylinderGeometry(0.045, 0.06, 0.04, 10), this.dark, 0, 0.03, 0);
        break;
      }

      case 'corpse_arm_l':
      case 'corpse_arm_r':
      case 'corpse_leg_l':
      case 'corpse_leg_r': {
        // Interlocking brass mechanical key shard
        const tilt = id.endsWith('_l') ? 0.18 : -0.18;
        const bow = add(new T.TorusGeometry(0.048, 0.014, 8, 16), this.gold, 0, 0.165, 0);
        bow.rotation.y = tilt * 2;
        const shaft = add(new T.CylinderGeometry(0.015, 0.015, 0.14, 10), this.brass, 0, 0.075, 0);
        shaft.rotation.z = tilt;
        add(new T.BoxGeometry(0.045, 0.022, 0.014), this.gold, tilt > 0 ? 0.028 : -0.028, 0.045, 0);
        add(new T.BoxGeometry(0.032, 0.02, 0.014), this.gold, tilt > 0 ? 0.024 : -0.024, 0.075, 0);
        break;
      }

      case 'bell_key':
      default: {
        const bow = add(new T.TorusGeometry(0.055, 0.016, 8, 16), this.gold, -0.05, 0.11, 0);
        bow.rotation.y = 0.2;
        const shaft = add(new T.CylinderGeometry(0.013, 0.013, 0.15, 8), this.gold, 0.04, 0.11, 0);
        shaft.rotation.z = Math.PI / 2;
        add(new T.BoxGeometry(0.018, 0.032, 0.018), this.bronze, 0.061, 0.093, 0);
        const clasp = add(new T.TorusGeometry(0.022, 0.006, 6, 14), this.bronze, -0.087, 0.159, 0);
        clasp.rotation.y = 0.45;
        add(new T.BoxGeometry(0.022, 0.045, 0.015), this.gold, 0.09, 0.085, 0);
        break;
      }
    }

    return g;
  }

  /** 3D 선반 앞쪽에 붙는 고대비 황동 가격표 / 이름표 */
  createTagPlate(label: string, priceText?: string, highlight = false): T.Mesh {
    const c = makeCanvas(320, 112);
    const ctx = c.getContext('2d')!;
    const metal = ctx.createLinearGradient(0, 0, 0, 112);
    metal.addColorStop(0, '#51584b');
    metal.addColorStop(0.23, '#252c24');
    metal.addColorStop(1, '#111912');
    ctx.fillStyle = metal;
    ctx.fillRect(0, 0, 320, 112);
    ctx.strokeStyle = highlight ? '#fff7dc' : '#c9a25e';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 312, 104);

    for (const x of [12, 308])
      for (const y of [12, 100]) {
        ctx.fillStyle = '#ba985b';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#443f2d';
        ctx.fillRect(x - 2, y - 1, 4, 2);
      }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = highlight ? '#ffdaa0' : '#c2d8a5';
    ctx.font = '900 ' + (priceText ? 32 : 63) + 'px "Malgun Gothic", sans-serif';
    ctx.fillText(label, 160, priceText ? 34 : 56, 294);

    if (priceText) {
      ctx.fillStyle = '#e4c087';
      ctx.font = '900 36px monospace';
      ctx.fillText(priceText, 160, 80, 294);
    }

    const t = texture(c);
    const mat = new T.MeshBasicMaterial({ map: t });
    mat.userData.shelfTag = true;
    return new T.Mesh(new T.PlaneGeometry(0.56, 0.19), mat);
  }
}
