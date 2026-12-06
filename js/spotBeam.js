/*
 * Adapted from pmndrs/drei-vanilla SpotLightMaterial (no depth-buffer branch).
 * Source: https://github.com/pmndrs/drei-vanilla/blob/main/src/materials/SpotLightMaterial.ts
 * Package: https://cdn.jsdelivr.net/npm/@pmndrs/vanilla@1.25.0/materials/SpotLightMaterial.js
 * MIT License
 * Copyright (c) 2023 Poimandres
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 * Local changes: smooth axial fade, view-dependent edge fade, additive blending,
 * r180 colour chunks and dithering. No depth texture or extra rendering pass.
 */
import * as THREE from 'three';

export function createSpotBeam(color = '#FFF1DC') {
  // Unit cone: apex at the origin, growing along local -Y. Updated by scale only.
  const geometry = new THREE.CylinderGeometry(.012, 1, 1, 64, 16, true);
  geometry.translate(0, -.5, 0);
  const material = new THREE.ShaderMaterial({
    name: 'M134 soft spot beam (pmndrs MIT)',
    uniforms: {lightColor: {value: new THREE.Color(color)}, opacity: {value: .045}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.FrontSide, dithering: true, toneMapped: true,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying float vAlong;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = viewPosition.xyz;
        vAlong = -position.y;
        gl_Position = projectionMatrix * viewPosition;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 lightColor;
      uniform float opacity;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying float vAlong;
      #include <common>
      #include <dithering_pars_fragment>
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(-vViewPosition)));
        float angleIntensity = pow(facing, 2.5);
        float axial = smoothstep(0.0, 0.08, vAlong)
          * (1.0 - smoothstep(0.12, 0.88, vAlong));
        float alpha = opacity * axial * angleIntensity;
        // RGB dithering alone is scaled down by SRC_ALPHA. Dither coverage too,
        // by at most half an 8-bit step, with zero noise wherever the beam is zero.
        alpha += (rand(gl_FragCoord.xy) - 0.5) / 255.0 * smoothstep(0.0, 0.004, alpha);
        gl_FragColor = vec4(lightColor, max(0.0, alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'M134 soft beam';
  mesh.visible = false;
  return mesh;
}

export function aimSpotBeam(mesh, light, wallZ) {
  const direction = new THREE.Vector3().subVectors(light.target.position, light.position);
  const distance = direction.length();
  direction.normalize();
  const spread = Math.tan(light.angle);
  // Keep the whole cone clear of the wall, including the rim nearest the wall.
  const wallApproach = Math.abs(direction.z) + spread * Math.sqrt(1 - direction.z ** 2);
  const length = Math.min(distance * .82, (light.position.z - wallZ - .04) / wallApproach * .95);
  mesh.position.copy(light.position);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction);
  mesh.scale.set(length * spread, length, length * spread);
}
