/* Hero: design work floating in 3D space, flying toward the viewer on scroll.
   Uses Three.js. The images come from content.js -> hero.images. */
(function () {
  function supportsWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  // Pages opened straight from the disk (file://) can't hand local images to WebGL.
  // In that case we paint a labelled card instead, so the hero still works offline.
  function fallbackTexture(src, i, paper, ink, signal) {
    const c = document.createElement('canvas');
    c.width = 600; c.height = 800;
    const g = c.getContext('2d');
    const tones = [[ink, paper], ['#E4DFD4', ink], [signal, ink], ['#CFC9BC', ink], ['#2A2926', paper]];
    const [bg, fg] = tones[i % tones.length];
    g.fillStyle = bg; g.fillRect(0, 0, 600, 800);
    g.strokeStyle = fg; g.globalAlpha = .25; g.lineWidth = 2;
    g.strokeRect(36, 36, 528, 728);
    g.globalAlpha = 1; g.fillStyle = fg;
    g.font = '700 64px Helvetica, Arial, sans-serif';
    g.textAlign = 'center';
    const name = (src.split('/').pop() || '').replace(/\.[a-z]+$/i, '').toUpperCase();
    g.fillText(name, 300, 410);
    g.font = '500 20px Helvetica, Arial, sans-serif';
    g.fillText('IMAGE PLACEHOLDER', 300, 460);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { texture: t, aspect: 600 / 800 };
  }

  function roundedPlane(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ShapeGeometry(s, 6);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
    }
    return geo;
  }

  /* ---- Paper sheets ----------------------------------------------------------
     Each card is a finely divided plane whose vertex shader bends it like a
     sheet of paper caught in the air; the bend also shades it slightly. */
  function paperMaterial(shared, phase) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, fog: true });
    const u = { uTime: shared.uTime, uWind: shared.uWind, uPhase: { value: phase }, uSize: { value: new THREE.Vector2(1, 1) } };
    mat.userData.u = u;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'uniform float uTime, uWind, uPhase; uniform vec2 uSize; varying float vShade;\n' +
        s.vertexShader.replace('#include <begin_vertex>', [
          'vec3 transformed = vec3(position);',
          'vec2 q = position.xy / uSize;',                       // -0.5 .. 0.5 across the sheet
          'float k = 0.035 + uWind;',                            // how hard the air pushes
          'float a = q.x * 2.6 + uTime * 1.15 + uPhase;',
          'float b = q.y * 2.1 + uTime * 0.85 + uPhase * 1.7;',
          'float bend = sin(a) * 0.65 + sin(b) * 0.35;',
          'float corner = smoothstep(0.15, 0.95, q.x + q.y) * sin(uTime * 1.9 + uPhase * 2.3);',
          'transformed.z += (bend * k + corner * k * 1.6) * uSize.y;',
          'vShade = (cos(a) * 0.65 + corner * 0.5) * k * 3.2;'
        ].join('\n'));
      s.fragmentShader = 'varying float vShade;\n' +
        s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - clamp(vShade, -0.12, 0.22);');
    };
    return mat;
  }

  function paperGeometry(w, h) {
    return new THREE.PlaneGeometry(w, h, 14, 18);
  }

  /* ---- Water ripples --------------------------------------------------------
     A small height-field simulation follows the pointer. The 3D scene is drawn
     into a texture first, then shown through the moving water surface. */
  const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  const SIM_FS = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform vec2 uA, uB;      // pointer segment this frame (uv space)
    uniform float uAspect, uRadius, uForce;
    float segDist(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      return length(pa - ba * h);
    }
    void main() {
      vec4 s = texture2D(uState, vUv);
      float avg = (
        texture2D(uState, vUv + vec2(uTexel.x, 0.0)).r +
        texture2D(uState, vUv - vec2(uTexel.x, 0.0)).r +
        texture2D(uState, vUv + vec2(0.0, uTexel.y)).r +
        texture2D(uState, vUv - vec2(0.0, uTexel.y)).r) * 0.25;
      // r = height now, g = height one step ago (classic two-step wave equation)
      float h = (avg * 2.0 - s.g) * 0.991;
      vec2 asp = vec2(uAspect, 1.0);
      float d = segDist(vUv * asp, uA * asp, uB * asp);
      h -= uForce * smoothstep(uRadius, 0.0, d);
      gl_FragColor = vec4(clamp(h, -2.0, 2.0), s.r, 0.0, 1.0);
    }`;

  const COMP_FS = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uScene, uState;
    uniform vec2 uTexel;
    void main() {
      float hL = texture2D(uState, vUv - vec2(uTexel.x, 0.0)).r;
      float hR = texture2D(uState, vUv + vec2(uTexel.x, 0.0)).r;
      float hD = texture2D(uState, vUv - vec2(0.0, uTexel.y)).r;
      float hU = texture2D(uState, vUv + vec2(0.0, uTexel.y)).r;
      vec2 g = vec2(hR - hL, hU - hD);
      vec2 off = g * 0.12;
      // a touch of colour split where the water bends the most
      vec3 col;
      col.r = texture2D(uScene, vUv + off * 1.15).r;
      col.g = texture2D(uScene, vUv + off).g;
      col.b = texture2D(uScene, vUv + off * 0.85).b;
      vec3 n = normalize(vec3(-g * 6.0, 1.0));
      vec3 l = normalize(vec3(-0.45, 0.6, 0.65));
      float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 40.0);
      float shade = dot(n, l) - dot(vec3(0.0, 0.0, 1.0), l);
      col += spec * 0.4 + shade * 0.28;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`;

  function createRipples(renderer, mobile) {
    if (!renderer.capabilities.isWebGL2) return null;
    const type = THREE.HalfFloatType;
    const rtOpts = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const simW = mobile ? 160 : 256;
    let simH = simW, sims = [], sceneRT;
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.PlaneGeometry(2, 2);

    const simMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VS, fragmentShader: SIM_FS,
      uniforms: {
        uState: { value: null }, uTexel: { value: new THREE.Vector2() },
        uA: { value: new THREE.Vector2(-1, -1) }, uB: { value: new THREE.Vector2(-1, -1) },
        uAspect: { value: 1 }, uRadius: { value: mobile ? 0.07 : 0.05 }, uForce: { value: 0 }
      }
    });
    const compMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VS, fragmentShader: COMP_FS,
      uniforms: { uScene: { value: null }, uState: { value: null }, uTexel: { value: new THREE.Vector2() } }
    });
    const simScene = new THREE.Scene(); simScene.add(new THREE.Mesh(quad, simMat));
    const compScene = new THREE.Scene(); compScene.add(new THREE.Mesh(quad, compMat));

    const pointer = { x: -1, y: -1, px: -1, py: -1, active: false };

    function resize(w, h, pr) {
      if (sceneRT) sceneRT.dispose();
      sims.forEach((s) => s.dispose());
      sceneRT = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr), { depthBuffer: true });
      simH = Math.max(32, Math.round(simW * h / w));
      sims = [new THREE.WebGLRenderTarget(simW, simH, rtOpts), new THREE.WebGLRenderTarget(simW, simH, rtOpts)];
      // start with flat water
      sims.forEach((s) => { renderer.setRenderTarget(s); renderer.clear(); });
      renderer.setRenderTarget(null);
      simMat.uniforms.uTexel.value.set(1 / simW, 1 / simH);
      compMat.uniforms.uTexel.value.set(1 / simW, 1 / simH);
      simMat.uniforms.uAspect.value = w / h;
    }

    function move(u, v) {
      if (!pointer.active) { pointer.px = u; pointer.py = v; pointer.active = true; }
      pointer.x = u; pointer.y = v;
    }

    function render(scene, camera) {
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      const dx = pointer.x - pointer.px, dy = pointer.y - pointer.py;
      const speed = Math.min(Math.hypot(dx, dy) * 40, 1);
      simMat.uniforms.uA.value.set(pointer.px, pointer.py);
      simMat.uniforms.uB.value.set(pointer.x, pointer.y);
      simMat.uniforms.uForce.value = pointer.active ? 0.03 + speed * 0.2 : 0;
      pointer.px = pointer.x; pointer.py = pointer.y;

      for (let k = 0; k < 2; k++) {
        simMat.uniforms.uState.value = sims[0].texture;
        renderer.setRenderTarget(sims[1]);
        renderer.render(simScene, ortho);
        sims.reverse();
        simMat.uniforms.uForce.value = 0;
      }
      renderer.setRenderTarget(null);
      compMat.uniforms.uScene.value = sceneRT.texture;
      compMat.uniforms.uState.value = sims[0].texture;
      renderer.render(compScene, ortho);
    }

    return {
      resize, move, render,
      leave() { pointer.active = false; },
      dispose() { sceneRT && sceneRT.dispose(); sims.forEach((s) => s.dispose()); quad.dispose(); simMat.dispose(); compMat.dispose(); }
    };
  }

  function create(canvas, images, opts) {
    if (!window.THREE || !supportsWebGL() || !images.length) return null;
    const mobile = opts.mobile;
    const colors = opts.colors;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(new THREE.Color(colors.paper), 1);
    const ripples = opts.ripples === false ? null : createRipples(renderer, mobile);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(new THREE.Color(colors.paper), 9, mobile ? 30 : 38);
    const camera = new THREE.PerspectiveCamera(mobile ? 50 : 38, 1, 0.1, 80);

    // Build the list of cards (repeat images if there are only a few).
    // every hero image gets a sheet (a few on phones, to keep it light)
    const target = mobile ? 12 : Math.min(Math.max(images.length, 16), 24);
    const list = [];
    for (let i = 0; list.length < Math.max(target, Math.min(images.length, target)); i++) {
      list.push(images[i % images.length]);
    }

    const loader = new THREE.TextureLoader();
    const isFile = location.protocol === 'file:';
    const spacing = mobile ? 3.0 : 2.5;
    const cards = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    const shared = { uTime: { value: 0 }, uWind: { value: 0 } };

    list.forEach((src, i) => {
      const height = (mobile ? 1.5 : 1.75) * (0.85 + ((i * 37) % 10) / 30);
      const mat = paperMaterial(shared, i * 1.7);
      mat.color.set(i % 2 ? '#DDD7CB' : '#CFC9BC');
      mat.userData.u.uSize.value.set(height * 0.75, height);
      const mesh = new THREE.Mesh(paperGeometry(height * 0.75, height), mat);

      const angle = i * golden * 1.3 + 0.6;
      const radius = (mobile ? 1.15 : 2.1) + ((i * 53) % 10) / (mobile ? 14 : 8);
      const base = {
        x: Math.cos(angle) * radius * (mobile ? 0.8 : 1.35),
        y: Math.sin(angle) * radius * 0.72 + (mobile ? 1.0 : 0.55),
        z: -5 - i * spacing,
        ry: (((i * 71) % 20) / 20 - 0.5) * 0.9,
        rz: (((i * 29) % 20) / 20 - 0.5) * 0.5,
        phase: i * 1.7,
        sx: 0.6 + ((i * 13) % 10) / 14,   // each sheet has its own drift speed
        dir: i % 2 ? 1 : -1,
        h: height
      };
      mesh.position.set(base.x, base.y, base.z);
      scene.add(mesh);
      cards.push({ mesh, base });

      const apply = (tex, aspect) => {
        mat.map = tex; mat.color.set('#ffffff'); mat.needsUpdate = true;
        mesh.geometry.dispose();
        const w = base.h * aspect;
        mesh.geometry = paperGeometry(w, base.h);
        mat.userData.u.uSize.value.set(w, base.h);
      };
      if (isFile && !/^data:/.test(src)) {
        const f = fallbackTexture(src, i, colors.paper, colors.ink, colors.signal);
        apply(f.texture, f.aspect);
      } else {
        loader.load(src, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
          const img = tex.image;
          apply(tex, (img.naturalWidth || img.width) / (img.naturalHeight || img.height) || 0.75);
        }, undefined, () => {
          const f = fallbackTexture(src, i, colors.paper, colors.ink, colors.signal);
          apply(f.texture, f.aspect);
        });
      }
    });

    const travel = (list.length - 1) * spacing + 6; // how far the camera flies
    let progress = 0, smooth = 0;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0 };
    let wind = 0, lastSmooth = 0;
    function toWater(x, y) {
      if (!ripples) return;
      const r = canvas.getBoundingClientRect();
      if (y < r.top || y > r.bottom) { ripples.leave(); return; }
      ripples.move((x - r.left) / r.width, 1 - (y - r.top) / r.height);
    }
    function onMove(e) {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.vx += nx - mouse.x;
      mouse.x = nx;
      mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      toWater(e.clientX, e.clientY);
    }
    function onTouch(e) { const t = e.touches[0]; if (t) toWater(t.clientX, t.clientY); }
    function onLeave() { ripples && ripples.leave(); }
    if (!mobile) window.addEventListener('pointermove', onMove, { passive: true });
    else { window.addEventListener('touchmove', onTouch, { passive: true }); window.addEventListener('touchstart', onTouch, { passive: true }); }
    document.addEventListener('pointerleave', onLeave);

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      if (ripples) ripples.resize(w, h, renderer.getPixelRatio());
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    let running = true, raf = 0, visible = true;
    const clock = new THREE.Clock();
    function frame() {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const t = clock.getElapsedTime();
      smooth += (progress - smooth) * 0.085;
      mouse.sx += (mouse.x - mouse.sx) * 0.05;
      mouse.sy += (mouse.y - mouse.sy) * 0.05;

      // gusts: moving the mouse or scrolling stirs the sheets
      const scrollV = Math.abs(smooth - lastSmooth) * 60;
      lastSmooth = smooth;
      mouse.vx *= 0.9;
      wind += (Math.min(Math.abs(mouse.vx) * 0.6 + scrollV * 0.5, 0.16) - wind) * 0.06;
      shared.uTime.value = t;
      shared.uWind.value = wind;

      const camZ = -smooth * travel;
      camera.position.set(mouse.sx * 0.35, -mouse.sy * 0.22 + 0.15, camZ + 2);
      camera.lookAt(mouse.sx * 0.1, 0.1, camZ - 10);

      for (const c of cards) {
        const b = c.base, m = c.mesh;
        const d = b.z - camera.position.z;          // negative = in front of the camera
        const near = THREE.MathUtils.clamp(1 + d / 9, 0, 1); // 0 far away -> 1 at the camera
        // sheets drift on the air: wide lazy loops, a slow rise and fall, and a
        // tumble that leans with the mouse's last push
        const s = b.sx, ph = b.phase;
        const g = 1 + wind * 4;
        m.position.x = b.x * (1 + near * 0.9) + (Math.sin(t * 0.31 * s + ph) * 0.32 + Math.sin(t * 0.73 * s + ph * 2.1) * 0.08) * g * b.dir;
        m.position.y = b.y * (1 + near * 0.7) + Math.sin(t * 0.47 * s + ph * 1.3) * 0.26 + Math.cos(t * 1.1 * s + ph) * 0.05 * g;
        m.position.z = b.z + Math.sin(t * 0.37 * s + ph * 0.7) * 0.35;
        m.rotation.y = b.ry + Math.sin(t * 0.42 * s + ph) * 0.42 * g + near * b.ry * 1.6 + mouse.vx * 0.6;
        m.rotation.x = Math.sin(t * 0.55 * s + ph * 1.9) * 0.32 * g - near * 0.15;
        m.rotation.z = b.rz + Math.sin(t * 0.38 * s + ph * 0.5) * 0.22 * g;
        // Fade out once a card has flown past.
        m.material.opacity = THREE.MathUtils.clamp(-d / 1.2, 0, 1);
        m.visible = m.material.opacity > 0.01;
      }
      if (ripples) ripples.render(scene, camera); else renderer.render(scene, camera);
    }
    frame();

    const io = new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; });
    io.observe(canvas);

    return {
      setProgress(p) { progress = p; },
      hasWater: !!ripples,
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        io.disconnect(); ro.disconnect();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('touchmove', onTouch);
        window.removeEventListener('touchstart', onTouch);
        document.removeEventListener('pointerleave', onLeave);
        if (ripples) ripples.dispose();
        cards.forEach(({ mesh }) => {
          mesh.geometry.dispose();
          if (mesh.material.map) mesh.material.map.dispose();
          mesh.material.dispose();
        });
        renderer.dispose();
      }
    };
  }

  window.Hero = { create, supportsWebGL };
})();
