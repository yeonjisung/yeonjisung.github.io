/*
 * MIT License
 * Copyright (c) 2023 Poimandres
 * Copyright (c) 2026 Codrops
 * Copyright (c) 2026 M136 site contributors
 *
 * Adapted: Sparkles point falloff, pixel ratio and sin/cos motion:
 * https://github.com/pmndrs/drei-vanilla/blob/main/src/core/Sparkles.ts
 * https://github.com/pmndrs/drei-vanilla/blob/main/LICENSE
 * Lifecycle idea only (progress-driven reveal, stop after transition):
 * https://github.com/codrops/interlude/blob/main/src/lib/interlude/webgl.ts
 * https://github.com/codrops/interlude/blob/main/LICENSE
 * Local: analytical slit, aperture, beam-masked dust, output-space IGN dither.
 * No interlude implementation or react-bits code is copied.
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
 */
import * as THREE from 'three';

export function createIntroSlit(host, {reduced = false} = {}) {
  let renderer, scene, camera, quad, dust, frame = 0, disposed = false;
  let started = false, elapsed = 0, lastTime = 0;
  const uniforms = {
    uTime: {value: 0}, uOpen: {value: 0}, uAspect: {value: 1},
    uPixelRatio: {value: 1}, uReduced: {value: reduced ? 1 : 0},
    uDarkBg: {value: new THREE.Color('#080706')},
    uWallWarm: {value: new THREE.Color('#1C1410')},
    uHaloColor: {value: new THREE.Color('#E8A864')},
    uCoreColor: {value: new THREE.Color('#FFF9EE')},
    uDustColor: {value: new THREE.Color('#FFF1DC')}
  };
  // Both passes use the same aperture, including when scrolling backwards.
  const apertureGLSL = /* glsl */ `
    uniform float uOpen;
    uniform float uAspect;
    uniform float uReduced;
    float aperture() { return pow(uOpen, 1.8) * 0.85 * uAspect; }
    float coverage(float dx) {
      if (uReduced > 0.5) return 1.0 - uOpen;
      float feather = 0.004 + 0.018 * uOpen;
      return mix(1.0, smoothstep(aperture() - feather, aperture() + feather, dx),
        smoothstep(0.0, 0.025, uOpen));
    }
  `;
  function draw() {
    if (disposed || !renderer || document.hidden) return;
    renderer.render(scene, camera);
  }
  function tick(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    if (lastTime) elapsed += Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    uniforms.uTime.value = elapsed;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function visibility() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    if (!document.hidden && started && !disposed) {
      if (reduced) draw();
      else frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    if (!renderer || disposed) return;
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    uniforms.uAspect.value = width / height;
    uniforms.uPixelRatio.value = ratio;
    draw();
  }
  function stop() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    frame = 0;
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', visibility);
    for (const object of [quad, dust]) {
      object?.geometry.dispose();
      object?.material.dispose();
    }
    if (renderer) {
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    }
    host.classList.remove('intro-webgl');
    scene?.clear();
  }
  function contextLost(event) {
    event.preventDefault();
    stop(); // The always-present CSS slit takes over if a device loses its context.
  }
  function start() {
    if (disposed || started) return;
    started = true;
    try {
      renderer = new THREE.WebGLRenderer({alpha: true, antialias: false, powerPreference: 'low-power'});
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.className = 'intro-canvas';
      renderer.domElement.setAttribute('aria-hidden', 'true');
      renderer.domElement.addEventListener('webglcontextlost', contextLost);
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
      camera.position.z = 1;
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        name: 'M136 analytical slit', uniforms, transparent: true,
        depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uDarkBg, uWallWarm, uHaloColor, uCoreColor;
          varying vec2 vUv;
          ${apertureGLSL}
          void main() {
            float dx = abs(vUv.x - 0.5) * uAspect;
            float edge = max(0.0, dx - aperture());
            // [claude 12-06] beam lives between the quote (top) and the tap icon (bottom), so neither sits on the light
            float vy = smoothstep(0.10, 0.42, vUv.y) * (1.0 - smoothstep(0.50, 0.76, vUv.y));
            float breath = uReduced > 0.5 ? 1.0 : 0.88 + 0.12 * sin(uTime * 1.9);
            float w = 0.0022 + pow(uOpen, 1.8) * 0.012;
            float core = pow(w / (edge + w), 2.4);
            float halo = exp(-edge * 38.0) * 0.30 + exp(-edge * 9.0) * 0.045; // [claude] tighter: dark room, one thin line
            float rim = exp(-edge * 25.0) * sin(uOpen * 3.14159265) * 0.32;
            float energy = (core * 1.15 + halo + rim) * vy * breath * (1.0 + uOpen * 2.0);
            float mapped = 1.0 - exp(-energy * 1.25);
            vec3 hue = mix(uHaloColor, uCoreColor, smoothstep(0.55, 0.98, mapped));
            vec3 base = mix(uDarkBg, uWallWarm, exp(-dx * 7.0) * vy * 0.22);
            float alpha = coverage(dx);
            gl_FragColor = vec4(mix(base, hue, mapped), alpha);
            #include <colorspace_fragment>
            float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy +
              fract(uTime * 7.23) * 100.0, vec2(0.06711056, 0.00583715))));
            float grain = (ign - 0.5) * (1.8 / 255.0);
            gl_FragColor.rgb = clamp(gl_FragColor.rgb + grain, 0.0, 1.0);
            // Keep zero/one coverage exact; only feathered pixels need alpha dither.
            gl_FragColor.a = clamp(alpha + grain * 4.0 * alpha * (1.0 - alpha), 0.0, 1.0);
          }
        `
      }));
      scene.add(quad);
      const positions = new Float32Array(48 * 3), seeds = new Float32Array(48);
      for (let i = 0; i < 48; i++) {
        positions[i * 3] = (Math.random() - .5) * .52;
        positions[i * 3 + 1] = (Math.random() - .5) * 1.7;
        positions[i * 3 + 2] = Math.random();
        seeds[i] = Math.random() * 100;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
      dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
        name: 'M136 beam-masked Sparkles (MIT)', uniforms, transparent: true,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: /* glsl */ `
          uniform float uTime, uPixelRatio;
          attribute float aSeed;
          varying float vOpacity;
          ${apertureGLSL}
          void main() {
            float t = uReduced > 0.5 ? 0.0 : uTime * (0.07 + position.z * 0.035);
            vec3 p = position;
            p.x += sin(t + aSeed) * 0.055;
            p.y += sin(t * 0.7 + position.x * 100.0 + aSeed) * 0.065;
            p.z += cos(t + position.y * 100.0) * 0.04;
            float beamWidth = 0.045 + aperture() * 0.3;
            float beamMask = exp(-pow(p.x / beamWidth, 2.0));
            float vy = smoothstep(-0.85, -0.5, p.y) * (1.0 - smoothstep(0.5, 0.85, p.y));
            vOpacity = beamMask * vy * coverage(abs(p.x) * 0.5) * (1.0 - uOpen) * 0.48;
            gl_Position = vec4(p.x / uAspect, p.y, 0.0, 1.0);
            gl_PointSize = (5.0 + 4.0 * p.z) * uPixelRatio;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uDustColor;
          varying float vOpacity;
          void main() {
            float distanceToCenter = max(length(gl_PointCoord - vec2(0.5)), 0.025);
            float strength = max(0.0, 0.05 / distanceToCenter - 0.1);
            gl_FragColor = vec4(uDustColor, min(strength, 1.0) * vOpacity);
            #include <colorspace_fragment>
          }
        `
      }));
      dust.renderOrder = 1;
      dust.frustumCulled = false;
      scene.add(dust);
      // Compile before hiding the fallback, including on a reduced-motion device.
      let shaderFailed = false;
      renderer.debug.onShaderError = () => { shaderFailed = true; };
      host.prepend(renderer.domElement);
      resize();
      if (shaderFailed) throw new Error('Intro shader compilation failed');
      host.classList.add('intro-webgl');
      addEventListener('resize', resize);
      document.addEventListener('visibilitychange', visibility);
      visibility();
    } catch {
      stop();
    }
  }
  function open(progress) {
    if (disposed) return;
    uniforms.uOpen.value = Math.max(0, Math.min(1, progress));
    if (reduced) draw();
  }
  return {start, open, stop};
}
