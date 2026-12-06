import { works, galleryLayout, ENTRY, entryStateAt, cameraPose } from './data.js';
import { THEMES, getTheme, applyTheme } from './themes.js';
const $=s=>document.querySelector(s),root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
// [claude 12-06] published copy: theme 7 only, no mockup panel
let options={tone:'7',stay:3,entry:'tap'};
if(!THEMES.some(t=>t.id===options.tone))options.tone='1';if(![3,5].includes(+options.stay))options.stay=3;if(!['tap','scroll'].includes(options.entry))options.entry='tap';
let gallery=null,gsap=null,Flip=null,Observer=null,current=0,entered=false,entering=false,ready=false,paused=false,autoTimer,resumeTimer,popup=false,lastFocus=null,scrollProgress=0,libraryState='loading',holding=false,transitioning=false;
const stage=$('#stage'),entrance=$('#entrance'),dialog=$('#detail');
let entryPhase = 'door';
let entrySeconds = 0, entryPlayback = false;
let intro = null;
const flatOverview = document.createElement('div');
flatOverview.className = 'flat-overview';
flatOverview.setAttribute('aria-hidden', 'true');
for (const w of works) {
  const image = new Image();
  image.src = w.image;
  image.alt = w.alt;
  flatOverview.append(image);
}
$('.flat-gallery').append(flatOverview);
function setEntryPhase(phase) {
  entryPhase = phase;
  flatOverview.dataset.phase = phase;
}
function updateCaptionLayout() {
  const desktop = matchMedia('(min-width:900px) and (orientation:landscape)').matches;
  const layout = galleryLayout(works, stage.clientWidth, stage.clientHeight, desktop);
  const gap = Math.max(64, Math.min(80, innerWidth / 20));
  const left = layout.centerX + layout.sizes[current].width / 2 + gap;
  const exhibition = $('.exhibition');
  exhibition.style.setProperty('--caption-left', `${left}px`);
  exhibition.style.setProperty('--caption-width', `${Math.min(layout.reserve, innerWidth - left - 24)}px`);
  exhibition.style.setProperty('--art-center', `${layout.centerX}px`);
  exhibition.style.setProperty('--art-width', `${layout.sizes[current].width}px`);
  exhibition.style.setProperty('--art-height', `${layout.sizes[current].height}px`);
  paintEntry(entrySeconds, layout);
}
function paintEntry(seconds, layout) {
  entrySeconds = seconds;
  const state = entryStateAt(seconds);
  if (!layout) {
    const desktop = matchMedia('(min-width:900px) and (orientation:landscape)').matches;
    layout = galleryLayout(works, stage.clientWidth, stage.clientHeight, desktop);
  }
  if (entering) setEntryPhase(state.phase);
  const {x:cameraX,z} = cameraPose(layout, {...state,t:0});
  const scale = (layout.distance - .018) / (z - .018);
  // The slit shares the camera clock; its aperture spills .5s beyond the door phase.
  const slit = entrance.classList.contains('intro-slit');
  const open = Math.max(0, Math.min(1, seconds / (ENTRY.door + .5)));
  const easedOpen = open < .5 ? 4 * open ** 3 : 1 - (-2 * open + 2) ** 3 / 2;
  intro?.open(reduced ? 0 : easedOpen);
  entrance.style.setProperty('--intro-open', String(easedOpen));
  entrance.style.setProperty('--intro-copy-opacity', String(1 - Math.min(1, seconds / .35)));
  entrance.style.transform = slit ? 'none' : `scale(${state.layerScale})`;
  entrance.style.opacity = slit ? '1' : String(state.layerOpacity);
  entrance.style.setProperty('--opening-gap',`${state.door*50}%`);
  const mode=getTheme(options.tone).door.mode;
  for(const [side,direction] of [['left',-1],['right',1]]){
    const leaf=$(`.door-leaf.${side}`);
    leaf.style.transform=mode==='slide'?`translateX(${direction*105*state.door}%)`
      :mode==='recede'?`translateZ(${-220*state.door}px) scale(${1-.18*state.door})`
      :mode==='swing'?`rotateY(${direction*96*state.door}deg)`:`translateX(${direction*60*state.door}%)`;
    leaf.style.opacity=mode==='recede'?String(1-state.door):'1';
  }
  [...flatOverview.children].forEach((image, i) => {
    image.style.left = `${layout.centerX + (layout.positions[i] - cameraX) / layout.worldPerPixel * scale}px`;
    image.style.top = `${layout.freeH / 2}px`;
    image.style.width = `${layout.sizes[i].width * scale}px`;
    image.style.height = `${layout.sizes[i].height * scale}px`;
  });
  gallery?.entryAt(seconds);
}
new ResizeObserver(updateCaptionLayout).observe(stage);
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
function animate(element,props,duration){if(gsap)return gsap.to(element,{...props,duration:reduced?0:duration});const css={...props};if('rotationY' in css){css.transform=`rotateY(${css.rotationY}deg)`;delete css.rotationY;}element.style.transition=`opacity ${reduced?0:duration}s ease, transform ${reduced?0:duration}s ease`;Object.assign(element.style,css);}
const toneRow=document.querySelector('[data-theme-choices]');
for(const theme of THEMES){const button=document.createElement('button');button.dataset.tone=theme.id;button.textContent=theme.short;button.title=theme.label;toneRow.append(button);}
function syncOptions(){applyTheme(options.tone,root);document.querySelectorAll('[data-tone],[data-stay],[data-entry]').forEach(b=>{if(b.tagName!=='BUTTON')return;const key=b.dataset.tone?'tone':b.dataset.stay?'stay':'entry';b.setAttribute('aria-pressed',String(String(options[key])===b.dataset[key]));});$('#entry-prompt').textContent=ready?'':'불러오는 중';gallery?.setTone(options.tone);paintEntry(entrySeconds);try{localStorage.setItem('yeon-gallery-choices',JSON.stringify(options));}catch{}}
syncOptions();
for(const w of works){const button=document.createElement('button');button.className='thumb';button.setAttribute('aria-label',`대표 작품 ${w.id} 확대 보기`);button.setAttribute('aria-current',String(w.id===1));const img=new Image();img.src=w.thumb;img.alt=w.alt;img.width=Math.round(72*w.ratio);img.height=72;button.append(img);button.addEventListener('click',()=>openDetail(w.id-1,button));$('#strip').append(button);}
function caption(index) {
  const w = works[index];
  $('.caption .work-title').textContent = w.title;
  $('#work-meta').textContent = w.meta;
  $('#work-description').textContent = w.description;
  $('#counter').innerHTML = `${index + 1} <span class="counter-dash">—</span> 4`;
  $('#counter').setAttribute('aria-label', `현재 작품 ${index + 1}, 전체 4`);
  $('#flat-image').src = w.image;
  $('#flat-image').alt = w.alt;
  document.querySelectorAll('.thumb').forEach((b, i) => b.setAttribute('aria-current', String(i === index)));
  updateCaptionLayout();
}
caption(0);
function schedule(ms){clearTimeout(autoTimer);if(entered&&!paused&&!popup&&!holding&&!document.hidden&&!transitioning)autoTimer=setTimeout(()=>navigate(current+1,true),ms??options.stay*1000);}
function idle() {
  clearTimeout(autoTimer);
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    holding = false;
    schedule(0);
  }, 4000);
}
async function navigate(index, automatic = false, instant = false) {
  if (!entered || transitioning) return;
  clearTimeout(autoTimer);
  const next = (index + 4) % 4;
  const wrap = current === 3 && next === 0;
  transitioning = true;
  $('.caption').classList.add('is-moving');
  if ((wrap || reduced) && !instant) {
    const fade = $('.wall-fade');
    animate(fade, {opacity: 1}, .35);
    await delay(reduced ? 40 : 360);
    current = next;
    await gallery?.go(current, true);
    caption(current);
    await delay(40);
    animate(fade, {opacity: 0}, .4);
    await delay(reduced ? 40 : 410);
  } else {
    current = next;
    if (instant) await delay(reduced ? 0 : 250);
    if (gallery) await gallery.go(current, instant, automatic);
    else if (!instant) await delay(reduced ? 0 : automatic ? 2500 : 1000);
    caption(current);
  }
  $('.caption').classList.remove('is-moving');
  await delay(reduced ? 0 : 400);
  transitioning = false;
  if (automatic) schedule();
  else idle();
}
async function finishEntry() {
  intro?.stop();
  entered = true;
  entering = false;
  setEntryPhase('done');
  document.body.classList.remove('at-door');
  document.body.classList.add('entered');
  entrance.setAttribute('aria-hidden', 'true');
  $('#enter').tabIndex = -1;
  $('#choice-panel').open = false;
  updateChoiceTab();
  await delay(reduced ? 0 : 400);
  schedule();
}
async function enter() {
  if (entered || entering) return;
  entering = true;
  if (!ready) {
    $('#entry-prompt').textContent = '불러오는 중';
    await readyPromise;
  }
  entrance.classList.add('is-opening');
  entryPlayback = true;
  if (reduced) {
    paintEntry(ENTRY.total);
    // Static slit to room: a short crossfade, without aperture or camera movement.
    await entrance.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out',fill:'forwards'}).finished;
    entryPlayback = false;
    await finishEntry();
    return;
  }
  const clock = {seconds:entrySeconds};
  // One linear clock samples the shared eased state path, also used by scroll and self-check.
  paintEntry(clock.seconds);
  if (gsap) await gsap.to(clock, {seconds:ENTRY.total,duration:ENTRY.total-clock.seconds,
    ease:'none',onUpdate:()=>paintEntry(clock.seconds)}).then();
  else await new Promise(resolve=>{
    const start=performance.now(), initial=clock.seconds;
    function tick(now){const t=Math.min(ENTRY.total,initial+(now-start)/1000);paintEntry(t);
      if(t<ENTRY.total)requestAnimationFrame(tick);else resolve();}
    requestAnimationFrame(tick);
  });
  paintEntry(ENTRY.total);
  entryPlayback = false;
  await finishEntry();
}
function scrollEntry(delta) {
  if (options.entry !== 'scroll' || entered || entryPlayback) return;
  scrollProgress = Math.max(0, Math.min(1, scrollProgress + delta / (innerHeight * .8)));
  if (!ready) {
    $('#entry-prompt').textContent = '불러오는 중';
    return;
  }
  if (reduced) {enter();return;}
  entering = true;
  entrance.classList.add('is-opening');
  paintEntry(scrollProgress * ENTRY.total);
  if (scrollProgress >= 1) finishEntry();
}
$('#enter').addEventListener('click',()=>enter());
entrance.addEventListener('wheel',e=>{if(options.entry==='scroll'){e.preventDefault();scrollEntry(e.deltaY);}},{passive:false});
let entryTouch=0;entrance.addEventListener('touchstart',e=>{entryTouch=e.touches[0].clientY;},{passive:true});entrance.addEventListener('touchmove',e=>{if(options.entry!=='scroll')return;const y=e.touches[0].clientY;scrollEntry(entryTouch-y);entryTouch=y;e.preventDefault();},{passive:false});
$('#previous').addEventListener('click',()=>navigate(current-1));$('#next').addEventListener('click',()=>navigate(current+1));
$('#play-toggle').addEventListener('click',()=>{paused=!paused;$('#play-toggle').textContent=paused?'자동 넘김':'잠시 멈춤';$('#play-toggle').setAttribute('aria-pressed',String(paused));if(paused)clearTimeout(autoTimer);else schedule();});
// Hover pauses only the description; the view resumes even under a stationary mouse.
$('.caption').addEventListener('pointerenter', idle);
$('.caption').addEventListener('pointermove', idle);
$('.caption').addEventListener('pointerleave', idle);
document.querySelectorAll('.caption,.stage').forEach(el => {
  el.addEventListener('pointerdown', () => {
    holding = true;
    idle();
  });
});
for (const event of ['pointerup', 'pointercancel']) {
  addEventListener(event, () => {
    holding = false;
    idle();
  });
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(autoTimer);else schedule();});
document.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea')||$('#choice-panel').open)return;if(!popup&&entered&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();navigate(current+(e.key==='ArrowRight'?1:-1));}});
document.querySelectorAll('.choice-row button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tone)options.tone=b.dataset.tone;if(b.dataset.stay)options.stay=+b.dataset.stay;if(b.dataset.entry)options.entry=b.dataset.entry;syncOptions();schedule();}));
const choices = $('.choices');
// The first outside click dismisses the panel; a second click can enter.
document.addEventListener('click', event => {
  if ($('#choice-panel').open && !choices.contains(event.target)) {
    $('#choice-panel').open = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
function updateChoiceTab() {
  const phone = !matchMedia('(min-width:900px) and (orientation:landscape)').matches;
  choices.classList.toggle('is-away', entered && phone && scrollY > 8);
  if (choices.classList.contains('is-away')) $('#choice-panel').open = false;
}
addEventListener('scroll', updateChoiceTab, {passive: true});
addEventListener('resize', updateChoiceTab);
async function openDetail(index, button) {
  if (popup || transitioning) return;
  popup = true;
  clearTimeout(autoTimer);
  lastFocus = button;
  const w = works[index], thumb = button.querySelector('img'), image = $('#detail-image');
  thumb.dataset.flipId = 'selected-art';
  const before = Flip?.getState(thumb);
  image.src = w.image;
  image.alt = w.alt;
  $('#detail .work-title').textContent = w.title;
  $('#detail-meta').textContent = w.meta;
  $('#detail-description').textContent = w.description;
  dialog.showModal();
  document.body.classList.add('modal-open');
  history.pushState({artwork: index + 1}, '');
  if (before && !reduced) Flip.from(before, {targets: image, duration: .65,
    ease: 'power3.inOut', absolute: true, scale: true});
  thumb.removeAttribute('data-flip-id');
  $('#close-detail').focus();
  await navigate(index, false, true);
}
function closeDetail(fromPop=false){if(!popup)return;if(!fromPop&&history.state?.artwork){history.back();return;}popup=false;dialog.close();document.body.classList.remove('modal-open');lastFocus?.focus({preventScroll:true});idle();}
$('#close-detail').addEventListener('click',()=>closeDetail());dialog.addEventListener('cancel',e=>{e.preventDefault();closeDetail();});addEventListener('popstate',()=>closeDetail(true));
let popupY=0,popupX=0,popupTouch=false;dialog.addEventListener('touchstart',e=>{popupTouch=e.touches.length===1&&(window.visualViewport?.scale??1)<=1.01;if(popupTouch){popupY=e.touches[0].clientY;popupX=e.touches[0].clientX;}},{passive:true});dialog.addEventListener('touchmove',e=>{if(e.touches.length>1||(window.visualViewport?.scale??1)>1.01)popupTouch=false;},{passive:true});dialog.addEventListener('touchend',e=>{if(popupTouch&&e.changedTouches[0].clientY-popupY>110&&Math.abs(e.changedTouches[0].clientX-popupX)<70)closeDetail();popupTouch=false;},{passive:true});
fetch('./js/history.json').then(r=>r.json()).then(groups=>{for(const [title,lines] of Object.entries(groups)){const d=document.createElement('details'),s=document.createElement('summary'),ul=document.createElement('ul');s.textContent=title;d.append(s,ul);for(const line of lines){const li=document.createElement('li'),match=line.match(/^(\d{4}년\s*\d{1,2}월\s*\d{1,2})\s*(.*)$/);if(match){const t=document.createElement('time');t.textContent=match[1];const text=document.createElement('span');text.textContent=match[2];li.append(t,text);}else{const text=document.createElement('span');text.textContent=line;li.append(document.createElement('span'),text);}ul.append(li);}$('#history-lists').append(d);}});
let resolveReady;const readyPromise=new Promise(r=>resolveReady=r);
// Keep this import optional so CDN/WebGL failure cannot disable the CSS entrance.
import('./introSlit.js').then(({createIntroSlit})=>{
  if (entered) return;
  intro = createIntroSlit(entrance, {reduced});
  intro.start();
  paintEntry(entrySeconds);
}).catch(()=>{});
readyPromise.then(()=>{$('#entry-prompt').textContent='';});
const load=import('./gallery.js').then(async module=>{({gsap,Observer,Flip}=module);if(!new URLSearchParams(location.search).has('flat')){try{const created=await module.createGallery(stage,works,options.tone);if(entering&&ready){stage.classList.remove('webgl');stage.querySelector('canvas')?.remove();libraryState='flat-late';}else{gallery=created;if(entered){gallery.go(current,true);gallery.approach(0);}libraryState='webgl';}}catch(error){libraryState='flat';stage.classList.remove('webgl');stage.querySelector('canvas')?.remove();}}else libraryState='flat';
  let startX=0,startY=0;
  Observer.create({target:stage,type:'touch,pointer',lockAxis:true,tolerance:15,preventDefault:false,onPress(self){startX=self.x;startY=self.y;idle();},onRelease(self){const dx=self.x-startX,dy=self.y-startY;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3)navigate(current+(dx<0?1:-1));}});
  ready=true;resolveReady();
}).catch(()=>{libraryState='flat-offline';ready=true;resolveReady();});
// Basic touch handling also works when the optional CDN modules cannot load.
let fallbackX=0,fallbackY=0;
stage.addEventListener('touchstart',e=>{if(Observer||e.touches.length!==1)return;fallbackX=e.touches[0].clientX;fallbackY=e.touches[0].clientY;},{passive:true});
stage.addEventListener('touchend',e=>{if(Observer)return;const dx=e.changedTouches[0].clientX-fallbackX,dy=e.changedTouches[0].clientY-fallbackY;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3)navigate(current+(dx<0?1:-1));},{passive:true});
setTimeout(()=>{if(!ready){libraryState='flat-timeout';ready=true;resolveReady();}},10000);
window.__gallery={get status(){return {ready,entered,entering,entryPhase,current,popup,libraryState,options:{...options},paused,reduced,transitioning};},enter,navigate,measure:()=>gallery?.measure()??null,pause(){paused=true;clearTimeout(autoTimer);},async select(index){return navigate(index,false,true);},scrollEntry};

// [claude 12-06] Click the gallery to move (동업자 「클릭해도 넘어가지도록」): left 30% = previous, rest = next.
// A drag (pointer moved > 8px) is not a click.
{
  let downX = 0, downY = 0;
  const stageEl = $('#stage');
  stageEl.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
  stageEl.addEventListener('click', e => {
    if (!entered || popup || Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const box = stageEl.getBoundingClientRect();
    navigate(current + ((e.clientX - box.left) < box.width * .3 ? -1 : 1));
  });
  stageEl.style.cursor = 'pointer';
}

// [claude 12-06] Artist quote appears letter by letter (left → right) once, when scrolled into view (동업자 「글자 하나씩 … 연출」).
{
  const quote = document.querySelector('.type-quote');
  if (quote) {
    const parts = quote.innerHTML.split(/<br\s*\/?>/i);
    let n = 0;
    quote.setAttribute('aria-label', quote.textContent);
    quote.innerHTML = parts.map(line => [...line].map(c => `<span class="ch" aria-hidden="true" style="transition-delay:${(n++ * 0.07).toFixed(2)}s">${c}</span>`).join('')).join('<br>');
    const rises = [...document.querySelectorAll('#artist .rise-in')];
    const start = n * 0.07 + 0.3;
    rises.forEach((el, i) => el.style.transitionDelay = `${(start + i * 0.15).toFixed(2)}s`);
    const show = () => { quote.classList.add('on'); rises.forEach(el => el.classList.add('on')); };
    if (!('IntersectionObserver' in window)) show();
    else {
      const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { show(); io.disconnect(); } }, {threshold: .35});
      io.observe(quote);
    }
  }
}
