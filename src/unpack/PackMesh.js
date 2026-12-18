import * as THREE from 'three';
import { getVacuumBagTexture } from '../graphics/cardTexture.js';

const BAG_W = 2.55;
const BAG_H = 4.25;
const TEAR_RATIO = 0.86;

function buildBagGeo(w, h, segX, segY, vStart, vEnd, sideSign = 1, bulge = 0.17) {
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x / w) + 0.5;
    const lv = (y / h) + 0.5;
    const gv = vStart + lv * (vEnd - vStart);
    uv.setXY(i, sideSign > 0 ? u : 1 - u, gv);

    const crimp = THREE.MathUtils.smoothstep(gv, 0.06, 0.16) * (1 - THREE.MathUtils.smoothstep(gv, 0.84, 0.94));
    const ex = Math.max(0, Math.sin(THREE.MathUtils.clamp(u, 0, 1) * Math.PI));
    const ey = Math.max(0, Math.sin(THREE.MathUtils.clamp(gv, 0, 1) * Math.PI));
    const wrinkle = Math.sin(u * 18 + gv * 7) * 0.007 * crimp;
    const z = sideSign * (0.014 + bulge * Math.pow(ex, 0.65) * Math.pow(ey, 0.55) * crimp + wrinkle);
    pos.setZ(i, z);
  }

  if (sideSign < 0) {
    const idx = geo.index;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1);
      const b = idx.getX(i + 2);
      idx.setX(i + 1, b);
      idx.setX(i + 2, a);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export class PackMesh {
  constructor(stratum, bagCount = 1) {
    this.stratum = stratum;
    this.bagCount = bagCount;
    this.group = new THREE.Group();
    this.tearProgress = 0;
    this.isDetached = false;
    this.detachTime = 0;

    const tex = getVacuumBagTexture(stratum, bagCount);

    this.foilMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      metalness: 0.48,
      roughness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.22
    });

    const backMat = new THREE.MeshPhysicalMaterial({
      color: 0x22252a,
      metalness: 0.65,
      roughness: 0.3
    });

    const bodyH = BAG_H * TEAR_RATIO;
    const topH = BAG_H * (1 - TEAR_RATIO);
    this.tearLineY = -BAG_H * 0.5 + bodyH;

    // 主袋体
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.position.y = -BAG_H * 0.5 + bodyH * 0.5;
    this.frontBody = new THREE.Mesh(buildBagGeo(BAG_W, bodyH, 26, 32, 0, TEAR_RATIO, 1, 0.17), this.foilMat);
    this.backBody = new THREE.Mesh(buildBagGeo(BAG_W, bodyH, 18, 22, 0, TEAR_RATIO, -1, 0.16), backMat);
    this.bodyGroup.add(this.frontBody, this.backBody);
    this.group.add(this.bodyGroup);

    // 叠袋一刀斩时的视觉重影袋（背后错位两袋，霸气十足！）
    this.extraBags = [];
    for (let k = 1; k <= 2; k++) {
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(BAG_W * 0.98, BAG_H * 0.98, 0.08), backMat);
      ghost.position.set(k * 0.13, -k * 0.07, -k * 0.26);
      ghost.rotation.z = -k * 0.035;
      ghost.visible = bagCount > 1;
      this.group.add(ghost);
      this.extraBags.push(ghost);
    }

    // 顶部可撕条
    this.topGroup = new THREE.Group();
    this.topGroup.position.y = BAG_H * 0.5 - topH * 0.5;
    const fTopGeo = buildBagGeo(BAG_W, topH, 30, 8, TEAR_RATIO, 1, 1, 0.04);
    const bTopGeo = buildBagGeo(BAG_W, topH, 22, 6, TEAR_RATIO, 1, -1, 0.04);
    this.frontTopOrig = fTopGeo.attributes.position.array.slice();
    this.backTopOrig = bTopGeo.attributes.position.array.slice();
    this.frontTop = new THREE.Mesh(fTopGeo, this.foilMat);
    this.backTop = new THREE.Mesh(bTopGeo, backMat);
    this.topGroup.add(this.frontTop, this.backTop);
    this.group.add(this.topGroup);

    // 撕裂口紫外透视/泄光条
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0xfffa00,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.tearGlow = new THREE.Mesh(new THREE.PlaneGeometry(BAG_W * 0.94, 0.18), this.glowMat);
    this.tearGlow.position.set(0, this.tearLineY, 0.14);
    this.group.add(this.tearGlow);
  }

  setBagCount(count) {
    if (this.bagCount === count) return;
    this.bagCount = count;
    this.foilMat.map = getVacuumBagTexture(this.stratum, count);
    this.foilMat.needsUpdate = true;
    this.extraBags.forEach(g => { g.visible = count > 1; });
  }

  // 紫外透视鉴宝灯微光提示
  setUvHint(enabled, colorHex) {
    if (this.tearProgress > 0.02) return;
    this.glowMat.color.setHex(colorHex);
    this.glowMat.opacity = enabled ? 0.55 : 0;
    this.tearGlow.scale.x = 1;
    this.tearGlow.position.x = 0;
  }

  setTearProgress(p, glowHex = 0xfffa00) {
    this.tearProgress = THREE.MathUtils.clamp(p, 0, 1);

    const deform = (mesh, orig) => {
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const ox = orig[i * 3];
        const oy = orig[i * 3 + 1];
        const oz = orig[i * 3 + 2];
        const u = (ox / BAG_W) + 0.5;
        const torn = Math.max(0, this.tearProgress - u);
        if (torn > 0) {
          pos.setXYZ(
            i,
            ox + Math.pow(torn, 1.5) * 0.34,
            oy + torn * 0.85 + Math.pow(torn, 2) * 0.6,
            oz + Math.sin(torn * 3.8) * 0.4 + torn * 0.2
          );
        } else {
          pos.setXYZ(i, ox, oy, oz);
        }
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    };

    deform(this.frontTop, this.frontTopOrig);
    deform(this.backTop, this.backTopOrig);

    this.glowMat.color.setHex(glowHex);
    this.glowMat.opacity = Math.min(1, this.tearProgress * 1.15);
    this.tearGlow.scale.x = Math.max(0.06, this.tearProgress);
    this.tearGlow.position.x = -BAG_W * 0.47 * (1 - this.tearProgress);
  }

  getTearTipWorldPos() {
    const lx = -BAG_W * 0.5 + this.tearProgress * BAG_W;
    return this.group.localToWorld(new THREE.Vector3(lx, this.tearLineY, 0.24));
  }

  detachTop() {
    this.isDetached = true;
    this.detachTime = 0;
  }

  updateDetach(dt) {
    if (!this.isDetached) return;
    this.detachTime += dt;
    this.topGroup.position.x += dt * 4.5;
    this.topGroup.position.y += dt * 3.9;
    this.topGroup.position.z += dt * 1.4;
    this.topGroup.rotation.z -= dt * 3.4;

    if (this.detachTime > 0.2) {
      const t = this.detachTime - 0.2;
      const drop = dt * (4.8 + t * 8.2);
      this.bodyGroup.position.y -= drop;
      this.tearGlow.position.y -= drop;
      this.extraBags.forEach(g => { g.position.y -= drop; });
      this.glowMat.opacity = Math.max(0, this.glowMat.opacity - dt * 2.8);
    }
  }

  reset() {
    this.isDetached = false;
    this.detachTime = 0;
    const bodyH = BAG_H * TEAR_RATIO;
    const topH = BAG_H * (1 - TEAR_RATIO);
    this.bodyGroup.position.set(0, -BAG_H * 0.5 + bodyH * 0.5, 0);
    this.topGroup.position.set(0, BAG_H * 0.5 - topH * 0.5, 0);
    this.topGroup.rotation.set(0, 0, 0);
    this.extraBags.forEach((g, idx) => {
      const k = idx + 1;
      g.position.set(k * 0.13, -k * 0.07, -k * 0.26);
    });
    this.setTearProgress(0);
  }
}
