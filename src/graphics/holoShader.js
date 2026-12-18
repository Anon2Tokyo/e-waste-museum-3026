import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uMask;
  uniform float uTime;
  uniform float uHoloType;
  uniform float uFoilIntensity;
  uniform float uSparkle;
  uniform vec2 uPointer;
  uniform float uRevealFlash;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  vec3 rainbow(float t) {
    vec3 a = vec3(0.55, 0.55, 0.58);
    vec3 b = vec3(0.45, 0.45, 0.45);
    vec3 c = vec3(1.0);
    vec3 d = vec3(0.0, 0.33, 0.67);
    return a + b * cos(6.28318 * (c * t + d));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec4 base = texture2D(uMap, vUv);
    float mask = texture2D(uMask, vUv).r;

    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPosition);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.5);

    vec3 L = normalize(vec3(uPointer.x * 1.45 + sin(uTime * 0.6) * 0.14, uPointer.y * 1.45 + 0.35, 1.2));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 34.0);
    float broad = pow(max(dot(N, H), 0.0), 7.0);

    vec3 col = base.rgb;

    // 亚克力保护壳镜面扫光
    float sweep = dot(vUv - 0.5, vec2(0.8, -0.6)) + uPointer.x * 0.45 - uPointer.y * 0.35;
    float glareBand = smoothstep(0.24, 0.0, abs(sweep)) * 0.2;
    col += vec3(1.0) * (spec * 0.36 + glareBand * (0.35 + uFoilIntensity * 0.45));

    // 全息光栅 + 工业精密蚀刻纹
    if (uHoloType >= 1.0) {
      float shift = dot(V.xy, vec2(1.5, 1.2)) + uPointer.x * 0.9 + uPointer.y * 0.6;
      vec3 holo = rainbow(vUv.x * 0.8 + vUv.y * 0.6 + shift * 0.65 + uTime * 0.05);

      float etch = sin((vUv.x * 120.0 - vUv.y * 85.0) + shift * 3.0) * 0.5 + 0.5;
      if (uHoloType >= 2.0) {
        float rings = sin(length((vUv - vec2(0.5, 0.48)) * vec2(1.0, 1.35)) * 88.0 - shift * 5.0) * 0.5 + 0.5;
        etch = mix(etch, rings, 0.55);
      }

      float strength = uFoilIntensity * mask * (0.24 + 0.76 * broad + fresnel * 0.6);

      if (uHoloType >= 5.0) {
        // 镇馆金品 CROWN：鎏金浮雕 + 酸黄边缘折射
        vec3 goldTint = mix(vec3(1.0, 0.88, 0.22), holo, 0.25);
        col += goldTint * etch * strength * 0.68;
        col += vec3(1.0, 0.98, 0.45) * fresnel * 0.55;
      } else {
        col += holo * (0.35 + 0.65 * etch) * strength * 0.52;
        col += holo * fresnel * uFoilIntensity * 0.32;
      }
    }

    // 碎钻星芒
    if (uSparkle > 0.01) {
      vec2 grid = floor(vUv * vec2(50.0, 70.0));
      vec2 local = fract(vUv * vec2(50.0, 70.0)) - 0.5;
      float rnd = hash21(grid);
      float phase = sin(rnd * 62.83 + uPointer.x * 9.0 + uPointer.y * 7.0 + uTime * 2.2);
      float twinkle = smoothstep(0.84, 1.0, phase) * step(0.68, rnd);
      float star = smoothstep(0.32, 0.0, length(local));
      vec3 spCol = uHoloType >= 5.0 ? vec3(1.0, 0.98, 0.4) : mix(vec3(1.0), rainbow(rnd + uPointer.x), 0.45);
      col += spCol * twinkle * star * uSparkle * mask * 1.4;
    }

    col = mix(col, vec3(1.0, 0.99, 0.82), uRevealFlash * 0.72);
    gl_FragColor = vec4(col, base.a);
  }
`;

export function createSpecimenMaterial(map, maskMap, rarityInfo) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uMask: { value: maskMap },
      uTime: { value: 0 },
      uHoloType: { value: rarityInfo.holoType },
      uFoilIntensity: { value: rarityInfo.foilIntensity },
      uSparkle: { value: rarityInfo.sparkle },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uRevealFlash: { value: 0 }
    },
    vertexShader,
    fragmentShader
  });
}
