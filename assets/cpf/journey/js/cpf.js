// WeGuide deck only: one extra scene for slide 3, added to the journey's own list by embed.js.
//
// 'cpf-solo' continues the breakfast scene in ONE shot (Karim, 27 Nov 2026: "everything around her vanished
// and then the logo comes behind her and it glows vividly"). The room and her family fade away around Maya,
// she turns to the audience while the camera comes round to face her, the weguide. mark rises behind her,
// glowing, and one sentence arrives under her feet.
//
// How the room fades without touching its materials (which would recompile every shader and stall the move):
// for the length of the fade each frame is drawn in three passes: the scene as usual, then one flat sheet of
// the page's ground colour over it at rising opacity, then Maya alone on top. When the sheet is opaque the
// room is switched off, the canvas is clear around her again, and the page behind it (the same colour) shows:
// that is where the mark lives, so it really is behind her.
import * as THREE from 'three';

const GROUND = '#F7F3FB';
const MARK = `<svg viewBox="0 0 92 92" aria-hidden="true"><path d="M40.8862 0.121721C41.0336 9.94056 41.1728 19.7675 41.3201 29.5864C41.4184 30.2193 42.278 35.3235 47.0756 38.0014C50.768 40.0544 55.3855 39.884 59.0779 37.5794C64.162 32.459 69.238 27.3386 74.3222 22.2182L68.2556 16.2051L54.4767 29.4971C53.6253 30.2112 52.4382 30.2923 51.5867 29.7324C50.5388 29.0427 50.5551 27.7524 50.5633 27.6794V0L40.8862 0.121721Z"/><path d="M91.4247 40.5251C81.5184 40.6712 71.6039 40.8092 61.6976 40.9552C61.059 41.0526 55.9093 41.9047 53.2076 46.6599C51.1363 50.3196 51.3082 54.8964 53.6333 58.5561C58.7993 63.5954 63.9654 68.6265 69.1314 73.6658L75.198 67.6527L61.7876 53.9956C61.0672 53.1517 60.9853 51.975 61.5502 51.1311C62.2461 50.0924 63.5478 50.1087 63.6215 50.1168H91.5476L91.4247 40.5251Z"/><path d="M50.6615 90.9094C50.5141 81.0906 50.375 71.2636 50.2276 61.4448C50.1294 60.8118 49.2697 55.7077 44.4721 53.0298C40.7797 50.9768 36.1622 51.1472 32.4699 53.4518C27.3857 58.5722 22.3097 63.6926 17.2256 68.813L23.2922 74.826L37.071 61.534C37.9225 60.8199 39.1096 60.7388 39.961 61.2987C41.009 61.9885 40.9926 63.2787 40.9844 63.3517V91.0311L50.6615 90.9094Z"/><path d="M0.122806 50.0679C10.0291 49.9218 19.9437 49.7838 29.85 49.6378C30.4886 49.5404 35.6383 48.6884 38.34 43.9331C40.4113 40.2734 40.2394 35.6966 37.9143 32.0369C32.7482 26.9976 27.5822 21.9665 22.4162 16.9272L16.3495 22.9403L29.7599 36.5974C30.4804 37.4413 30.5623 38.618 29.9974 39.4619C29.3015 40.5006 27.9997 40.4843 27.926 40.4762H0L0.122806 50.0679Z"/></svg>`;
const MAYA_LAYER = 1;

export function addCpfScenes(SCENES) {
  const home = SCENES.find(s => s.id === 'home');

  // The counselor's scene opens with the camera outside the room's wall and pushes in over five seconds, so
  // its first two seconds show a blank wall. On a slide that reads as nothing loading. Here the push-in starts
  // just inside the wall: the same move, a third of the distance.
  const need = SCENES.find(s => s.id === 'counselor-need');
  if (need) {
    const enter = need.enter;
    need.enter = async function (ctx, t) {
      const s = ctx.stage, shot = s.shot;
      s.shot = (pos, look, dur) => shot.call(s, dur ? pos : [pos[0] - 0.39, pos[1] - 0.13, pos[2] - 0.52], look, dur);
      try { await enter.call(this, ctx, t); } finally { s.shot = shot; }
    };
  }
  let hidden = [], restoreRender = null, timers = [];

  const sheet = (() => {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.MeshBasicMaterial({color: GROUND, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false});
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    return {scene, cam, mat};
  })();

  // switch off everything that draws, but not the groups themselves: the room's lamps live in them and must keep lighting her
  const clearRoom = (s, maya) => {
    hidden = [];
    const walk = o => { if (o === maya.group) return; if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.visible) { o.visible = false; hidden.push(o); } o.children.forEach(walk); };
    s.sets.house.children.forEach(walk);
  };
  const endFade = () => { if (restoreRender) { restoreRender(); restoreRender = null; } };

  function fadeRoom(s, maya, dur) {
    const r = s.renderer, plain = r.render;
    maya.group.traverse(o => o.layers.enable(MAYA_LAYER));
    s.scene.traverse(o => { if (o.isLight) o.layers.enable(MAYA_LAYER); });
    r.render = (scene, cam) => {
      plain.call(r, scene, cam);
      const auto = r.autoClear; r.autoClear = false;
      plain.call(r, sheet.scene, sheet.cam);
      r.clearDepth();
      const mask = cam.layers.mask; cam.layers.set(MAYA_LAYER);
      plain.call(r, scene, cam);
      cam.layers.mask = mask; r.autoClear = auto;
    };
    restoreRender = () => { r.render = plain; sheet.mat.opacity = 0; };
    return s.tween(dur, e => { sheet.mat.opacity = e; }, 'cpf-fade').then(() => { if (restoreRender) { clearRoom(s, maya); endFade(); } });
  }

  // ---- cpf-method: the method scene's first step, built one part per click (slide 7) ----
  // The journey site shows the three parts together. Here the framework stands alone first, the AI orb joins on
  // the first click and the counselor on the second, when the line linking the three lights up. The words and
  // the pieces are that scene's own; only the order they arrive in is ours.
  const method = SCENES.find(s => s.id === 'method');
  if (method) {
    let parts = [], shown = [];
    // the scene's own markup, up to its second step; its second and third columns and sentences wait for their clicks
    const html = method.html.split('<div class="me-b"')[0]
      .replace('class="me-col enter d3"', 'class="me-col" data-step="1"')
      .replace('class="me-col enter d4 hi"', 'class="me-col hi" data-step="2"')
      .replace('Designed by people. Assisted by AI.<br>Reviewed by counselors.',
        'Designed by people. <span class="cpf-say" data-step="1">Assisted by AI.</span><br><span class="cpf-say" data-step="2">Reviewed by counselors.</span>');
    const grow = (s, n, instant) => {
      const objs = parts[n] || [];
      objs.forEach(o => { o.visible = true; });
      const run = e => objs.forEach(o => o.scale.copy(o.userData.cpfFull).multiplyScalar(Math.max(0.001, e)));
      if (instant) run(1); else s.tween(900, e => run(1 - Math.pow(1 - e, 3)), 'cpf-grow' + n);
      (shown[n] || []).forEach(o => { o.visible = true; });
    };
    SCENES.push({
      id: 'cpf-method', chapter: 'story', set: 'void', steps: 3,
      backdrop: method.backdrop, html,
      async enter(ctx, t) {
        await method.enter.call(this, ctx, t);
        const s = ctx.stage, m = s.methodProps(true), peds = s._peds, c = s.actors.counselor;
        // what grows in on each click, and what simply switches on with it (the pulse is resized every frame by its own animation)
        parts = [[], [peds[1], m.orb], [peds[2], c && c.group].filter(Boolean)];
        shown = [[], [], [m.tube, m.pulse]];
        parts.flat().forEach(o => { o.userData.cpfFull = o.scale.clone(); o.scale.setScalar(0.001); o.visible = false; });
        shown.flat().forEach(o => { o.visible = false; });
      },
      at: {
        1: (ctx, t, instant) => grow(ctx.stage, 1, instant),
        2: (ctx, t, instant) => {
          const s = ctx.stage, c = s.actors.counselor;
          grow(s, 2, instant);
          if (c && !instant) setTimeout(() => { if (!ctx.alive(t)) return; c.setMode('wave'); setTimeout(() => c.setMode('idle'), 1500); }, 700);
        },
      },
      leave(ctx) {
        const s = ctx.stage; [1, 2].forEach(n => s.cancel('cpf-grow' + n));
        parts.flat().forEach(o => { if (o.userData.cpfFull) o.scale.copy(o.userData.cpfFull); o.visible = true; });
        parts = []; shown = [];
        method.leave.call(this, ctx);
      },
    });
  }

  // right after the breakfast scene, so the journey's own "next" leads here and the move plays in one shot
  SCENES.splice(SCENES.indexOf(home) + 1, 0, {
    id: 'cpf-solo', chapter: 'story', set: 'house', maya: true, steps: 1, offset: 0,
    backdrop: `<div class="bd-cpf"></div><div class="cpf-glow"></div><div class="cpf-mark">${MARK}</div><div class="cpf-ground"></div>`,
    // the three empty boxes stand in for the breakfast scene's speech bubbles when this scene has to set that scene up itself
    html: `<div id="b-mum" hidden></div><div id="b-dad" hidden></div><div id="b-bro" hidden></div>
      <p class="cpf-line">We brought together <b>human expertise</b>, <b>technology</b> and <b>our experience working with students</b> to structure this problem and build a solution.</p>`,
    async enter(ctx, t) {
      const s = ctx.stage, live = ctx.from === 'home';
      // opened on its own (a deep link, or coming back from the next slide): set the breakfast up first, unseen
      if (!live) { await home.enter(ctx, t); if (!ctx.alive(t)) return; }
      s.clearPins();
      const spot = await s.buildHouse(), maya = s.actors.maya, H = spot.h;
      if (!ctx.alive(t) || !maya) return;
      const p = maya.group.getWorldPosition(new THREE.Vector3());
      // come round to face her from the side the camera is already on, so the move is short
      let dx = s.cam.position.x - p.x, dz = s.cam.position.z - p.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const D = H * 1.79;                                    // she fills six tenths of the height (50° lens)
      const camTo = [p.x + dx * D, p.y + H * 0.5, p.z + dz * D], lookTo = [p.x, p.y + H * 0.33, p.z];   // her middle sits at 40% of the height
      const q = (sel) => document.querySelector('#backdrop ' + sel);
      const show = () => { q('.cpf-mark')?.classList.add('on'); q('.cpf-glow')?.classList.add('on'); q('.cpf-ground')?.classList.add('on'); };
      const say = () => ctx.q('.cpf-line')?.classList.add('on');
      const after = (ms, fn) => timers.push(setTimeout(() => ctx.alive(t) && fn(), ms));
      s.stopActor(maya); maya.setMode('idle');
      if (!live || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        maya.group.rotation.y = Math.atan2(dx, dz); s.shot(camTo, lookTo, 0); clearRoom(s, maya); show(); say();
        return;
      }
      s.turn(maya, Math.atan2(dx, dz), 1000);
      s.shot(camTo, lookTo, 2000);
      after(120, () => fadeRoom(s, maya, 1200));
      after(1350, show);
      after(2500, say);
    },
    leave(ctx) {
      timers.forEach(clearTimeout); timers = [];
      ctx.stage.cancel('cpf-fade'); endFade();
      hidden.forEach(c => { c.visible = true; }); hidden = [];
      // the house scenes expect their own ground behind the room
      const b = document.querySelector('#backdrop'); if (b) b.innerHTML = '<div class="bd-house"></div>';
    },
  });
}
