import * as THREE from 'three';

/**
 * 纸灰工业背景适配的硬朗方形/星芒粒子（真空冷雾 + 酸黄火花 + 鎏金星爆）
 */
export class ParticleSystem {
  constructor(scene, maxCount = 600) {
    this.maxCount = maxCount;
    this.particles = [];
    this.cursor = 0;

    const positions = new Float32Array(maxCount * 3);
    const colors = new Float32Array(maxCount * 3);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // 硬朗棱角方形工业光屑贴图（不软绵绵，契合终末地风格）
    const sc = document.createElement('canvas');
    sc.width = 32; sc.height = 32;
    const ctx = sc.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.translate(16, 16);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-9, -9, 18, 18);

    this.material = new THREE.PointsMaterial({
      size: 0.16,
      map: new THREE.CanvasTexture(sc),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      opacity: 0.92
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    for (let i = 0; i < maxCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        color: new THREE.Color(1, 1, 1),
        life: 0,
        maxLife: 1,
        gravity: -2
      });
    }
  }

  spawn(pos, vel, hex, maxLife = 0.85, gravity = -2.0) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.color.setHex(hex);
    p.life = 0;
    p.maxLife = maxLife;
    p.gravity = gravity;
  }

  emitTearSparks(worldPos, hex = 0xfffa00, count = 6) {
    for (let i = 0; i < count; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.25) * 2.8,
        Math.random() * 2.4 + 0.6,
        (Math.random() - 0.5) * 1.8
      );
      this.spawn(worldPos, vel, i % 3 === 0 ? 0x161616 : hex, 0.45 + Math.random() * 0.4, -2.6);
    }
  }

  emitBurst(center, palette = [0xfffa00, 0x161616, 0x00ffa2], count = 90, speed = 4.5) {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = speed * (0.35 + Math.random() * 0.85);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.sin(phi) * Math.sin(theta) * r + 0.9,
        Math.cos(phi) * r * 0.6
      );
      this.spawn(center, vel, palette[i % palette.length], 0.75 + Math.random() * 0.8, -1.8);
    }
  }

  update(dt) {
    const posAttr = this.geometry.attributes.position;
    const colAttr = this.geometry.attributes.color;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        posAttr.setXYZ(i, 0, -999, 0);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        posAttr.setXYZ(i, 0, -999, 0);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.vel.multiplyScalar(0.985);
      p.pos.addScaledVector(p.vel, dt);

      // 淡入纸灰底色 #F4F4F2 (0.957, 0.957, 0.949)
      const f = 1 - p.life / p.maxLife;
      posAttr.setXYZ(i, p.pos.x, p.pos.y, p.pos.z);
      colAttr.setXYZ(
        i,
        THREE.MathUtils.lerp(0.957, p.color.r, f),
        THREE.MathUtils.lerp(0.957, p.color.g, f),
        THREE.MathUtils.lerp(0.949, p.color.b, f)
      );
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }
}
