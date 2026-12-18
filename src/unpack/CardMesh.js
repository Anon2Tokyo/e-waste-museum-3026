import * as THREE from 'three';
import { RARITY } from '../data/relics.js';
import { getSpecimenTextures, getSpecimenBackTexture } from '../graphics/cardTexture.js';
import { createSpecimenMaterial } from '../graphics/holoShader.js';

export const SLAB_W = 2.4;
export const SLAB_H = 3.4;
export const SLAB_D = 0.062; // 更有质感的亚克力评级板厚度！

export class CardMesh {
  constructor(relic, ownedCount = 1) {
    this.relic = relic;
    this.rarityInfo = RARITY[relic.rarity];
    this.group = new THREE.Group();

    const { map, maskMap, dataUrl } = getSpecimenTextures(relic, ownedCount);
    this.dataUrl = dataUrl;
    const backMap = getSpecimenBackTexture();

    this.holoMat = createSpecimenMaterial(map, maskMap, this.rarityInfo);
    const backMat = new THREE.MeshStandardMaterial({ map: backMap, roughness: 0.38, metalness: 0.25 });

    // 高稀有度评级板亚克力侧边发强烈彩光/酸黄/纯金，还原偷看彩边爽感
    const emissivePower = this.rarityInfo.tier >= 5 ? 0.95 : this.rarityInfo.tier >= 4 ? 0.72 : this.rarityInfo.tier >= 3 ? 0.45 : 0.08;
    const edgeMat = new THREE.MeshStandardMaterial({
      color: this.rarityInfo.edgeColor,
      emissive: this.rarityInfo.glowColor,
      emissiveIntensity: emissivePower,
      roughness: 0.22,
      metalness: this.rarityInfo.tier >= 3 ? 0.8 : 0.25
    });

    const geo = new THREE.BoxGeometry(SLAB_W, SLAB_H, SLAB_D);
    this.mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, edgeMat, edgeMat, this.holoMat, backMat]);
    this.group.add(this.mesh);

    this.targetPos = new THREE.Vector3();
    this.targetRot = new THREE.Euler();
    this.targetScale = 1;
    this.revealFlash = 0;
    this.swiped = false;
  }

  triggerRevealFlash() {
    this.revealFlash = this.rarityInfo.tier >= 5 ? 1.0 : this.rarityInfo.tier >= 3 ? 0.65 : 0.28;
  }

  update(dt, t, px = 0, py = 0) {
    const k = Math.min(1, dt * 12);
    this.group.position.lerp(this.targetPos, k);
    this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, this.targetRot.x, k);
    this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, this.targetRot.y, k);
    this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, this.targetRot.z, k);
    const s = THREE.MathUtils.lerp(this.group.scale.x, this.targetScale, k);
    this.group.scale.setScalar(s);

    if (this.revealFlash > 0) this.revealFlash = Math.max(0, this.revealFlash - dt * 2.5);

    const u = this.holoMat.uniforms;
    u.uTime.value = t;
    u.uRevealFlash.value = this.revealFlash;
    u.uPointer.value.set(
      THREE.MathUtils.clamp(px + this.group.rotation.y * 0.9, -1.5, 1.5),
      THREE.MathUtils.clamp(py - this.group.rotation.x * 0.9, -1.5, 1.5)
    );
  }
}
