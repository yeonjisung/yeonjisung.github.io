export const works = [
  {id:1, title:'소나무', meta:'162.2 × 130.3 cm · mixed media on Canvas', ratio:2396/3000,alt:'소나무 — 노란 바탕 위 초록·보라·붉은색 한지 조각으로 이루어진 연지성의 작품',description:'배경이 되는 땅이 단단해야 나무도 잘 자라듯 기본 작업부터 신중하게 작업을 한다. 소나무 껍질을 한지에 표현하는데 거기에 담긴 채색은 빛을 재해석한 것으로 빛은 바로 흘러간 시간이다.'},
  {id:2, title:'소나무', meta:'162.2 × 130.3 cm · mixed media on Canvas · 2020', ratio:1720/2156,alt:'소나무 — 어두운 바탕에 가는 섬유와 여러 색의 한지 조각이 겹쳐진 연지성의 작품',description:'이 작업이 진행되는 동안, 한지는 한 장의 종이에서 살아 숨 쉬는 소나무가 형성된다. 한지에는 나무의 숨결이 그대로 담겨 있기에 그 질감을 더 살려야 한다.'},
  {id:3, title:'역사의 결', meta:'100.0 × 80.3 cm · 캔버스에 한지, 오일파스텔, 아크릴 · 2020', ratio:1896/2370,alt:'역사의 결 — 짙은 갈색 바탕에 빛나는 초록·파랑·분홍 한지 조각이 놓인 연지성의 작품',description:'소나무는 경사가 급한 곳이나 바위틈 사이에도 뿌리를 내리고 기울어진 자리에서도 꼿꼿하게 자란다. 껍질 모양 하나하나에 수많은 희로애락이 담겨 있다.'},
  {id:4, title:'진주대첩 1', meta:'100호 F · 162.2 × 130.3 cm · 한지, 아크릴, 오일파스텔', ratio:3000/2401,alt:'진주대첩 1 — 흰 바탕에 붉은색과 푸른색 한지 조각이 가로로 펼쳐진 연지성의 작품',description:'총탄이 오가고 피로 물든 역사의 현장에 있던 풀과 소나무가 모든 것을 지켜보고 있었다. 무수히 많은 침략을 버티고 이겨낸 조상이 있었기에 대한민국이 있다.'}
].map(w=>({...w,image:`./img/work${w.id}.jpg`,thumb:`./img/work${w.id}_thumb.jpg`}));

// Shared geometry for WebGL, the flat fallback, and the independent layout check.
export function galleryLayout(works, width, height, desktop) {
  const reserve = desktop ? Math.max(300, width * .25) : 0;
  const top = desktop ? 76 : 0;
  const bottom = desktop ? 124 : 0;
  const freeW = width - reserve;
  const freeH = height - top - bottom;
  const tan = Math.tan(21 * Math.PI / 180);
  const distance = Math.max(...works.map(w => Math.max(
    (2.8 / w.ratio) * height / (2 * tan * freeH * .64),
    2.8 * height / (2 * tan * freeW * .64)
  ))) + .018;
  const worldPerPixel = 2 * (distance - .018) * tan / height;
  const sizes = works.map(w => {
    const h = .64 * Math.min(freeH, freeW / w.ratio);
    return {width: h * w.ratio, height: h};
  });
  const centerX = desktop ? width * .45 : width / 2;
  const offsetX = width / 2 - centerX;
  const gap = Math.max(64, Math.min(80, width / 20));
  const captions = sizes.map(s => {
    const left = centerX + s.width / 2 + gap;
    return {left, right: left + Math.min(reserve, width - left - 24)};
  });
  const scales = sizes.map(s => s.width * worldPerPixel / 2.8);
  // Test the actual outer shadow plane AND the front edge of the frame.
  // A separate minimum per pair avoids making every gap as wide as work 3 -> 4.
  const gaps = sizes.slice(0, -1).map((s, i) => {
    const rightLimit = desktop ? captions[i].right + 24 : centerX + s.width / 2 + 16;
    const leftLimit = centerX - sizes[i + 1].width / 2 - (desktop ? 40 : 16);
    return Math.max(...[[.10, 1.575, 1.625], [-.0125, 1.421, 1.421]].flatMap(([depth, left, right]) => {
      const pixel = 2 * (distance + depth) * tan / height;
      return [(rightLimit - centerX + .5) * pixel + left * scales[i + 1],
        (centerX - leftLimit + .5) * pixel + right * scales[i]];
    }));
  });
  const positions = [0];
  gaps.forEach(g => positions.push(positions.at(-1) + g));
  const spacing = Math.max(...gaps); // Diagnostic only; navigation uses positions.
  let overviewX = positions.at(-1) / 2;
  // [claude 12-06] Side walls out of frame (동업자 「왼쪽 오른쪽벽 안보이게 · 그림을 더 가까이」):
  // the overview now frames the four works (not the room corners), so the camera comes closer,
  // and the back wall is extended past the widest view of the entry (dolly starts at 1.8 × overviewDistance).
  const half = i => sizes[i].width * worldPerPixel / 2 + .2; // work + two-tone frame
  const margin = .55;
  const leftEdge = positions[0] - half(0) - margin;
  const rightEdge = positions.at(-1) + half(sizes.length - 1) + margin;
  // Centre the four works on the whole screen during the overview (no caption is shown then),
  // even though the projection centre stays at centerX (45% on PC) for the rest view.
  const groupCenter = (leftEdge + rightEdge) / 2;
  const overviewDistance = Math.max(distance,
    (rightEdge - leftEdge) / 2 * height / (2 * tan * (width / 2 - 16)) - .16);
  overviewX = groupCenter - (width / 2 - centerX) * 2 * (overviewDistance + .16) * tan / height;
  const farZ = 1.8 * overviewDistance + .5;
  const wallLeft = overviewX - farZ * tan * centerX * 2 / height - 1;
  const wallRight = overviewX + farZ * tan * (width - centerX) * 2 / height + 1;
  const centerScreenY = height / 2 - (bottom - top) / 2;
  // [claude 12-06] Rest view rule wins: the wall–floor line must stay visible below the
  // work (M127). The old max() with the overview 36% target pushed it off-screen on PC.
  const floorY = 2.6 - .47 * freeH * worldPerPixel;
  const ceilingY = floorY + 3.2 * (2.6 - floorY); // [claude] taller wall so the overview reads as a room
  return {reserve, top, bottom, freeW, freeH, distance, worldPerPixel,
    sizes, centerX, offsetX, spacing, positions, gaps, captions, scales,
    overviewX, overviewDistance, wallLeft, wallRight, floorY, ceilingY,
    // [claude 12-06] 동업자 «a»: less empty floor in the overview. Raise the camera (pure translation,
    // no rotation) so the works sit in the middle of the free area below the header; the wall–floor
    // line drops with them. Full lift at the overview distance, 0 at the rest view.
    overviewLift: desktop ? ((top + height) / 2 - (height / 2 - (bottom - top) / 2)) * 2 * (overviewDistance + .16) * tan / height : 0};
}

// Shared tap/scroll path and calculation source. GSAP power2 is cubic easing.
export const ENTRY = {door: .7, dolly: 1.6, hold: .7, truck: .9, approach: 1.2, total: 4.4}; // [claude 12-06] 6.0s → 4.4s (동업자 「1.5초~2초정도 줄이고」)
const clamp = v => Math.max(0, Math.min(1, v));
const out = v => 1 - (1 - clamp(v)) ** 3;
const inOut = v => {const t = clamp(v); return t < .5 ? 4*t*t*t : 1 - (-2*t+2)**3/2;};
export function entryStateAt(seconds) {
  const truckStart = ENTRY.dolly + ENTRY.hold;
  const approachStart = truckStart + ENTRY.truck;
  return {entry: out(seconds / ENTRY.dolly),
    door: out(seconds / ENTRY.door), truck: inOut((seconds - truckStart) / ENTRY.truck),
    overview: 1 - out((seconds - approachStart) / ENTRY.approach),
    phase: seconds < ENTRY.dolly ? 'dolly' : seconds < truckStart ? 'overview'
      : seconds < approachStart ? 'truck' : seconds < ENTRY.total ? 'approach' : 'done',
    layerScale: 1 + 1.2 * out(seconds / (ENTRY.dolly / 2)),
    layerOpacity: 1 - clamp(seconds / (ENTRY.dolly / 2))};
}
export function workX(layout, index) {
  const i = Math.max(0, Math.min(layout.positions.length - 1, index));
  const a = Math.floor(i), b = Math.min(a + 1, layout.positions.length - 1);
  return layout.positions[a] + (layout.positions[b] - layout.positions[a]) * (i - a);
}
export function cameraPose(layout, state) {
  return {x: layout.overviewX + (workX(layout, state.t) - layout.overviewX) * state.truck,
    z: layout.distance + (layout.overviewDistance - layout.distance) * state.overview
      + .8 * layout.overviewDistance * (1 - state.entry)};
}
