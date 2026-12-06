'use strict';
/* ==========================================================================
   词屿 WordIsle · Apple Liquid Glass 液态光学动效 × 60fps+ 尘土随风消散引擎
   性能工程保证：
   - 尘土粒子 canvas 平时 display:none，零空转 RAF
   - 镜面光斑追踪使用预绘纹理 + 纯 GPU translate3d，零逐帧 radial-gradient 重绘
   - 琉璃 3D 微倾仅在悬停焦点玻璃时启动阻尼插值，回弹归零后自动停止 RAF（闲置 0% CPU/GPU）
   - 液态水滴涟漪、棱镜扫光与视窗折射波全部走 Web Animations API (transform + opacity)
   ========================================================================== */
const LiquidHarmonyFX = (() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const DUST_COLORS = {
    day: {
      ink: ['rgb(52,64,102)', 'rgb(82,94,140)'],
      card: ['rgb(174,186,226)', 'rgb(198,208,238)', 'rgb(152,172,228)'],
      accent: ['rgb(94,116,244)', 'rgb(134,108,246)', 'rgb(52,188,166)'],
      moteRgb: [[96, 118, 244], [138, 112, 246], [62, 194, 172], [178, 190, 232]]
    },
    night: {
      ink: ['rgb(228,234,252)', 'rgb(184,198,238)'],
      card: ['rgb(112,126,178)', 'rgb(142,156,210)', 'rgb(96,112,164)'],
      accent: ['rgb(142,162,255)', 'rgb(186,150,255)', 'rgb(102,230,206)'],
      moteRgb: [[142, 162, 255], [186, 150, 255], [102, 230, 206], [220, 228, 255]]
    }
  };

  let canvas = null, ctx = null, width = 0, height = 0;
  let rafId = 0, lastTime = 0, running = false, tick = 0;
  let activeTransition = null;
  let dust = [];
  const moteSprites = new Map();

  function isNight() {
    return document.documentElement.classList.contains('wordisle-night');
  }

  function isEnabled() {
    if (reducedMotion.matches || document.hidden) return false;
    if (document.body.classList.contains('youth-quiet') || document.body.classList.contains('motion-off')) return false;
    if (typeof store !== 'undefined' && store?.settings?.liquidGlass === false) return false;
    return true;
  }

  /* ==================== A. Apple Liquid Glass 光学交互层 ==================== */
  const SPECULAR_SEL = '.lux-specimen, .word-card, .method-card, .product-practice-grid > button, .product-tools > div > button, .btn.primary, .opt, .club-featured';
  const TILT_SEL = '.lux-specimen, .word-card';
  const RIPPLE_SEL = '.btn:not(:disabled), .opt:not(:disabled), .method-card, #nav button, .product-practice-grid > button:not(:disabled), .product-tools > div > button, .lux-specimen-next, .lux-specimen-speak, .lux-theme-toggle';

  let litHost = null, litLayer = null, litOrb = null;
  let glassPointerX = 0, glassPointerY = 0;
  let tiltHost = null, targetRx = 0, targetRy = 0, curRx = 0, curRy = 0;
  let glassRaf = 0;

  function ensureSpecularLayer(host) {
    let layer = host.querySelector(':scope > .lg-specular-layer');
    if (!layer) {
      layer = document.createElement('span');
      layer.className = 'lg-specular-layer';
      layer.setAttribute('aria-hidden', 'true');
      const orb = document.createElement('i');
      orb.className = 'lg-specular-orb';
      layer.appendChild(orb);
      // The zero-size anchors report the projected corners even while the card tilts.
      for (const [x, y] of [[0, 0], [100, 0], [100, 100], [0, 100]]) {
        const anchor = document.createElement('span');
        anchor.className = 'lg-specular-anchor';
        anchor.style.left = x + '%';
        anchor.style.top = y + '%';
        layer.appendChild(anchor);
      }
      host.appendChild(layer);
    }
    return { layer, orb: layer.firstElementChild };
  }

  function positionSpecularOrb() {
    const [origin, right, opposite, bottom] = Array.from(litLayer.children).slice(1).map(anchor => anchor.getBoundingClientRect());
    const x = glassPointerX - origin.left;
    const y = glassPointerY - origin.top;
    const rx = right.left - origin.left, ry = right.top - origin.top;
    const bx = bottom.left - origin.left, by = bottom.top - origin.top;
    const ox = opposite.left - origin.left, oy = opposite.top - origin.top;
    const cornerDet = (rx - ox) * (by - oy) - (bx - ox) * (ry - oy);
    if (Math.abs(cornerDet) < 0.001) return;

    // Invert the perspective projection from the layer's unit square to the viewport.
    const dx = ox - rx - bx, dy = oy - ry - by;
    const g = (dx * (by - oy) - (bx - ox) * dy) / cornerDet;
    const h = ((rx - ox) * dy - dx * (ry - oy)) / cornerDet;
    const a = rx * (1 + g) - x * g, b = bx * (1 + h) - x * h;
    const c = ry * (1 + g) - y * g, d = by * (1 + h) - y * h;
    const det = a * d - b * c;
    if (Math.abs(det) < 0.001) return;

    const localX = (x * d - b * y) / det * litLayer.clientWidth;
    const localY = (a * y - x * c) / det * litLayer.clientHeight;
    litOrb.style.transform = `translate3d(${localX.toFixed(2)}px,${localY.toFixed(2)}px,0)`;
  }

  function clearTiltImmediate() {
    if (tiltHost && tiltHost.isConnected) tiltHost.style.removeProperty('transform');
    tiltHost = null;
    targetRx = 0; targetRy = 0; curRx = 0; curRy = 0;
  }

  function clearLit() {
    if (litLayer && litLayer.isConnected) litLayer.classList.remove('is-lit');
    litHost = null; litLayer = null; litOrb = null;
    targetRx = 0; targetRy = 0;
    if (tiltHost) scheduleGlassRaf();
  }

  function stepGlass() {
    glassRaf = 0;
    if (!isEnabled()) {
      clearLit();
      clearTiltImmediate();
      return;
    }

    let keepGoing = false;

    // 先更新卡片微倾，再将光斑投影到鼠标当前所在的点。
    if (tiltHost) {
      if (!tiltHost.isConnected || activeTransition || tiltHost.classList.contains('dust-eroding')) {
        clearTiltImmediate();
      } else {
        curRx += (targetRx - curRx) * 0.16;
        curRy += (targetRy - curRy) * 0.16;
        const settled = Math.abs(targetRx - curRx) < 0.015 && Math.abs(targetRy - curRy) < 0.015;
        if (settled && targetRx === 0 && targetRy === 0) {
          tiltHost.style.removeProperty('transform');
          tiltHost = null;
          curRx = 0; curRy = 0;
        } else {
          tiltHost.style.transform = `perspective(960px) rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg) translateZ(0)`;
          if (!settled) keepGoing = true;
        }
      }
    }

    if (litLayer?.isConnected && !activeTransition) positionSpecularOrb();
    if (keepGoing) glassRaf = requestAnimationFrame(stepGlass);
  }

  function scheduleGlassRaf() {
    if (!glassRaf && isEnabled()) glassRaf = requestAnimationFrame(stepGlass);
  }

  /* 单次棱镜流光扫过焦点玻璃卡片（新题浮现 / 换一词 / 模式切换） */
  function triggerGlint(el, delay = 40) {
    if (!el || !el.isConnected || !isEnabled() || typeof el.animate !== 'function') return;
    if (el.querySelector(':scope > .lg-glint-sweep')) return;
    const bar = document.createElement('span');
    bar.className = 'lg-glint-sweep';
    bar.setAttribute('aria-hidden', 'true');
    el.appendChild(bar);
    const anim = bar.animate([
      { transform: 'translate3d(-155%, 0, 0) skewX(-24deg)', opacity: 0 },
      { transform: 'translate3d(40%, 0, 0) skewX(-24deg)', opacity: 0.95, offset: 0.36 },
      { transform: 'translate3d(265%, 0, 0) skewX(-24deg)', opacity: 0 }
    ], {
      duration: 620,
      delay,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    });
    const clean = () => { if (bar.isConnected) bar.remove(); };
    anim.onfinish = clean;
    anim.oncancel = clean;
  }

  /* 水滴折射涟漪（点击按钮/选项/导航时在指尖精准荡开） */
  function spawnLiquidRipple(el, clientX, clientY) {
    if (!el || !el.isConnected || !isEnabled() || typeof el.animate !== 'function') return;
    const r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 12) return;
    const x = clientX - r.left;
    const y = clientY - r.top;
    const maxScale = Math.max(3.2, Math.min(18, Math.hypot(r.width, r.height) / 14));
    const drop = document.createElement('span');
    drop.className = 'lg-ripple';
    drop.setAttribute('aria-hidden', 'true');
    drop.style.left = x.toFixed(1) + 'px';
    drop.style.top = y.toFixed(1) + 'px';
    el.appendChild(drop);
    const anim = drop.animate([
      { transform: 'scale(0.18)', opacity: 0.64 },
      { transform: `scale(${(maxScale * 0.58).toFixed(2)})`, opacity: 0.32, offset: 0.45 },
      { transform: `scale(${maxScale.toFixed(2)})`, opacity: 0 }
    ], {
      duration: 460,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards'
    });
    const clean = () => { if (drop.isConnected) drop.remove(); };
    anim.onfinish = clean;
    anim.oncancel = clean;
  }

  /* 页面切换液态折射光波（从激活导航胶囊丝滑绽放至主视窗，纯 GPU） */
  function triggerStageWave() {
    if (!isEnabled()) return;
    const view = document.getElementById('view');
    const pill = document.querySelector('#motionNavPill') || document.querySelector('#nav button[aria-current=page]');
    if (!view || !pill || typeof document.body.animate !== 'function') return;
    const from = pill.getBoundingClientRect();
    const to = view.getBoundingClientRect();
    if (!from.width || !to.width) return;

    const wave = document.createElement('div');
    wave.className = 'lg-stage-wave';
    wave.setAttribute('aria-hidden', 'true');
    const targetH = Math.min(to.height, 420);
    wave.style.left = to.left + 'px';
    wave.style.top = Math.max(12, to.top) + 'px';
    wave.style.width = to.width + 'px';
    wave.style.height = targetH + 'px';
    wave.style.transformOrigin = '0 0';
    document.body.appendChild(wave);

    const dx = from.left - to.left;
    const dy = from.top - Math.max(12, to.top);
    const sx = Math.max(0.12, from.width / Math.max(1, to.width));
    const sy = Math.max(0.08, from.height / Math.max(1, targetH));

    const anim = wave.animate([
      { transform: `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`, opacity: 0.56 },
      { transform: 'translate3d(0,0,0) scale(1.01,1.01)', opacity: 0.22, offset: 0.48 },
      { transform: 'translate3d(0,0,0) scale(1,1)', opacity: 0 }
    ], {
      duration: 420,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    });
    const clean = () => { if (wave.isConnected) wave.remove(); };
    anim.onfinish = clean;
    anim.oncancel = clean;
  }

  /* 绑定轻量级委托指针事件（仅作用于当前悬停的单一焦点玻璃） */
  document.addEventListener('pointerover', e => {
    if (!isEnabled() || e.pointerType === 'touch' || activeTransition) return;
    const host = e.target?.closest?.(SPECULAR_SEL);
    if (!host || host === litHost || host.disabled) return;
    if (litLayer && litLayer.isConnected) litLayer.classList.remove('is-lit');

    litHost = host;
    const { layer, orb } = ensureSpecularLayer(host);
    litLayer = layer;
    litOrb = orb;

    glassPointerX = e.clientX;
    glassPointerY = e.clientY;
    positionSpecularOrb();
    litLayer.classList.add('is-lit');

    if (host.matches(TILT_SEL)) {
      if (tiltHost && tiltHost !== host && tiltHost.isConnected) {
        tiltHost.style.removeProperty('transform');
        curRx = 0; curRy = 0;
      }
      tiltHost = host;
    } else if (tiltHost) {
      targetRx = 0; targetRy = 0;
      scheduleGlassRaf();
    }
  }, { passive: true });

  document.addEventListener('pointermove', e => {
    if (!litHost || !isEnabled() || activeTransition) return;
    if (!litHost.isConnected) { clearLit(); return; }
    glassPointerX = e.clientX;
    glassPointerY = e.clientY;
    if (tiltHost === litHost) {
      const rect = litHost.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        const nx = Math.max(-1, Math.min(1, ((glassPointerX - rect.left) / rect.width - 0.5) * 2));
        const ny = Math.max(-1, Math.min(1, ((glassPointerY - rect.top) / rect.height - 0.5) * 2));
        targetRy = nx * 2.2;
        targetRx = -ny * 2.0;
      }
    }
    scheduleGlassRaf();
  }, { passive: true });

  document.addEventListener('pointerout', e => {
    if (!litHost) return;
    if (e.relatedTarget && litHost.contains(e.relatedTarget)) return;
    const next = e.relatedTarget?.closest?.(SPECULAR_SEL);
    if (next === litHost) return;
    clearLit();
  }, { passive: true });

  document.addEventListener('pointerdown', e => {
    if (!isEnabled() || e.button > 0) return;
    const target = e.target?.closest?.(RIPPLE_SEL);
    if (!target || target.disabled) return;
    spawnLiquidRipple(target, e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('scroll', () => { if (litLayer?.isConnected) scheduleGlassRaf(); }, { passive: true, capture: true });

  /* ==================== A2. Apple Music 式侧栏液态玻璃：真实二阶物理弹簧引擎 ==================== */
  const NavScrub = (() => {
    let active = false, settling = false, armed = false, pointerId = -1;
    let nav = null, pill = null, rim = null;
    let startX = 0, startY = 0, pointerX = 0, pointerY = 0;
    let holdTimer = 0, raf = 0, lastNow = 0;
    let items = [], hoveredIdx = -1, hoveredBtn = null;
    let baseX = 0, baseW = 0, baseH = 0, minY = 0, maxY = 0;
    let settleTargetY = 0, settleGlinted = false;

    // 4 轴耦合二阶物理弹簧状态 (position Y, lateral X, jelly scaleX/scaleY)
    let curY = 0, velY = 0, prevVelY = 0;
    let curDriftX = 0, velX = 0;
    let curSx = 1, velSx = 0;
    let curSy = 1, velSy = 0;
    let suppressClickUntil = 0;

    function stepSpring(pos, vel, target, stiffness, damping, dt) {
      const a = (target - pos) * stiffness - vel * damping;
      vel += a * dt;
      pos += vel * dt;
      return [pos, vel];
    }

    function visibleButtons(navEl) {
      return [...navEl.querySelectorAll('button[data-nav]')].filter(b => b.offsetHeight > 0 && b.offsetWidth > 0);
    }

    function relRect(el, host) {
      const r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
      return {
        x: r.left - h.left - host.clientLeft + host.scrollLeft,
        y: r.top - h.top - host.clientTop + host.scrollTop,
        w: r.width,
        h: r.height
      };
    }

    function ensureRim(navEl) {
      let el = navEl.querySelector(':scope > .motion-nav-pill-rim');
      if (!el) {
        el = document.createElement('span');
        el.id = 'motionNavPillRim';
        el.className = 'motion-nav-pill-rim';
        el.setAttribute('aria-hidden', 'true');
        navEl.appendChild(el);
      }
      return el;
    }

    function cacheItems() {
      const btns = visibleButtons(nav);
      items = btns.map(btn => {
        const r = relRect(btn, nav);
        return { btn, x: r.x, y: r.y, w: r.w, h: r.h, cy: r.y + r.h * 0.5 };
      });
      if (!items.length) return false;
      baseX = items[0].x;
      baseW = items[0].w;
      baseH = items[0].h;
      minY = items[0].y;
      maxY = items[items.length - 1].y;
      return true;
    }

    function nearestIndex(centerY) {
      let bestIdx = 0, bestDist = Infinity;
      for (let i = 0; i < items.length; i++) {
        const d = Math.abs(items[i].cy - centerY);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      return bestIdx;
    }

    function clearHoverClasses() {
      for (let i = 0; i < items.length; i++) {
        const b = items[i].btn;
        b.classList.remove('lg-scrub-hover', 'lg-scrub-near');
        b.style.removeProperty('--lg-nudge');
      }
      hoveredIdx = -1;
      hoveredBtn = null;
    }

    function setHoverIdx(idx, pulse) {
      if (idx === hoveredIdx) return;
      clearHoverClasses();
      hoveredIdx = idx;
      if (idx < 0 || !items[idx]) return;
      hoveredBtn = items[idx].btn;
      hoveredBtn.classList.add('lg-scrub-hover');

      // 相邻两项产生柔和的液态水波推开联动
      if (items[idx - 1]) {
        items[idx - 1].btn.classList.add('lg-scrub-near');
        items[idx - 1].btn.style.setProperty('--lg-nudge', '-2px');
      }
      if (items[idx + 1]) {
        items[idx + 1].btn.classList.add('lg-scrub-near');
        items[idx + 1].btn.style.setProperty('--lg-nudge', '2px');
      }

      // 每次滑过一个新导航档位，给液态水滴注入一道清脆的表面张力果冻脉冲！
      if (pulse) {
        velSy += 1.45;
        velSx -= 0.55;
      }
    }

    function applyTransform(x, y, sx, sy, velForSheen) {
      const safeSx = Math.max(0.84, Math.min(1.12, sx));
      const safeSy = Math.max(0.84, Math.min(1.42, sy));
      const dx = x - baseW * (safeSx - 1) * 0.5;
      const dy = y - baseH * (safeSy - 1) * 0.5;
      const tilt = Math.max(-1.6, Math.min(1.6, velForSheen * 0.0012));
      const tf = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${safeSx.toFixed(4)},${safeSy.toFixed(4)}) skewY(${tilt.toFixed(2)}deg)`;
      pill.style.width = baseW + 'px';
      pill.style.height = baseH + 'px';
      pill.style.transform = tf;
      if (rim) {
        rim.style.width = baseW + 'px';
        rim.style.height = baseH + 'px';
        rim.style.transform = tf;
      }
    }

    function rubberBand(val, lo, hi) {
      if (val < lo) { const d = lo - val; return lo - d / (1 + d * 0.018); }
      if (val > hi) { const d = val - hi; return hi + d / (1 + d * 0.018); }
      return val;
    }

    function completeSettle() {
      settling = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (nav) nav.classList.remove('lg-scrubbing');
      if (pill) {
        pill.classList.remove('is-scrubbing');
        pill.style.width = baseW + 'px';
        pill.style.height = baseH + 'px';
        pill.style.transform = `translate3d(${baseX.toFixed(2)}px,${settleTargetY.toFixed(2)}px,0)`;
      }
      if (rim) rim.classList.remove('is-scrubbing');
      velY = 0; velX = 0; velSx = 0; velSy = 0;
      curDriftX = 0; curSx = 1; curSy = 1;
    }

    function tickPhysics(now) {
      raf = 0;
      if ((!active && !settling) || !nav || !pill) return;

      const rawDt = lastNow ? (now - lastNow) / 1000 : 1 / 60;
      lastNow = now;
      const totalDt = Math.min(0.032, Math.max(0.004, rawDt));
      const subDt = totalDt * 0.5; // 双子步半隐式欧拉，60Hz–240Hz 物理完全一致且绝不发散

      if (active) {
        const navRect = nav.getBoundingClientRect();
        const localY = pointerY - navRect.top - nav.clientTop + nav.scrollTop;
        const localX = pointerX - navRect.left - nav.clientLeft + nav.scrollLeft;

        if (nav.scrollHeight > nav.clientHeight + 2) {
          const relViewY = pointerY - navRect.top;
          if (relViewY < 32 && nav.scrollTop > 0) nav.scrollTop -= 4;
          else if (relViewY > navRect.height - 32 && nav.scrollTop < nav.scrollHeight - nav.clientHeight) nav.scrollTop += 4;
        }

        const rawTop = localY - baseH * 0.5;
        const bounded = rubberBand(rawTop, minY, maxY);
        const idx = nearestIndex(Math.max(minY, Math.min(maxY, rawTop)) + baseH * 0.5);
        setHoverIdx(idx, true);

        // 24% 柔和磁吸 + 真实欠阻尼位置弹簧 (ζ ≈ 0.52，极具灵动弹性)
        const targetY = items[idx] ? bounded * 0.76 + items[idx].y * 0.24 : bounded;
        const centerX = baseX + baseW * 0.5;
        const targetDriftX = Math.max(-4.2, Math.min(4.2, (localX - centerX) * 0.065));

        for (let s = 0; s < 2; s++) {
          [curY, velY] = stepSpring(curY, velY, targetY, 340, 19.5, subDt);
          [curDriftX, velX] = stepSpring(curDriftX, velX, targetDriftX, 240, 15.5, subDt);

          // 速度拉伸 + 急停压缩（真实液体体积守恒 Squash & Stretch）
          const speed = Math.min(1600, Math.abs(velY));
          const decel = Math.max(0, Math.abs(prevVelY) - Math.abs(velY));
          const overscroll = rawTop < minY ? (minY - rawTop) : rawTop > maxY ? (rawTop - maxY) : 0;
          const stretchBoost = Math.min(0.24, speed * 0.00024) + Math.min(0.14, overscroll * 0.003);
          const brakeSquash = Math.min(0.08, decel * 0.00018);

          const targetSy = 1.15 + stretchBoost - brakeSquash;
          const targetSx = 1.022 - stretchBoost * 0.22 + brakeSquash * 0.45;
          [curSy, velSy] = stepSpring(curSy, velSy, targetSy, 380, 13.5, subDt);
          [curSx, velSx] = stepSpring(curSx, velSx, targetSx, 380, 13.5, subDt);
          prevVelY = velY;
        }

        applyTransform(baseX + curDriftX, curY, curSx, curSy, velY);
        raf = requestAnimationFrame(tickPhysics);
        return;
      }

      // 松手后的真实惯性落位弹簧：保留出手速度 -> 微微过冲 -> 触底压扁回弹 -> 丝滑静止！
      if (settling) {
        for (let s = 0; s < 2; s++) {
          const prevDist = settleTargetY - curY;
          [curY, velY] = stepSpring(curY, velY, settleTargetY, 290, 16.5, subDt);
          [curDriftX, velX] = stepSpring(curDriftX, velX, 0, 260, 16.0, subDt);

          // 第一次越过目标点瞬间注入触底压扁果冻回弹 + 棱镜扫光
          if (!settleGlinted && ((prevDist > 0 && settleTargetY - curY <= 0) || (prevDist < 0 && settleTargetY - curY >= 0) || Math.abs(settleTargetY - curY) < 2)) {
            settleGlinted = true;
            const impact = Math.min(1, Math.abs(velY) / 900);
            velSy -= 1.6 + impact * 2.0;
            velSx += 0.65 + impact * 0.85;
            if (pill) { pill.classList.remove('lg-sweep'); void pill.offsetWidth; pill.classList.add('lg-sweep'); }
            if (rim) rim.classList.remove('is-scrubbing');
          }

          const speed = Math.min(1400, Math.abs(velY));
          const targetSy = 1 + Math.min(0.18, speed * 0.00018);
          const targetSx = 1 - Math.min(0.05, speed * 0.00005);
          [curSy, velSy] = stepSpring(curSy, velSy, targetSy, 390, 14.0, subDt);
          [curSx, velSx] = stepSpring(curSx, velSx, targetSx, 390, 14.0, subDt);
        }

        applyTransform(baseX + curDriftX, curY, curSx, curSy, velY * 0.7);

        const done =
          Math.abs(settleTargetY - curY) < 0.18 && Math.abs(velY) < 3.5 &&
          Math.abs(curDriftX) < 0.15 && Math.abs(velX) < 3.0 &&
          Math.abs(1 - curSy) < 0.003 && Math.abs(velSy) < 0.08 &&
          Math.abs(1 - curSx) < 0.003 && Math.abs(velSx) < 0.08;

        if (done) {
          completeSettle();
        } else {
          raf = requestAnimationFrame(tickPhysics);
        }
      }
    }

    function activate() {
      if (active || !armed || !nav || !isEnabled()) return;
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      if (!cacheItems()) { disarm(); return; }

      pill = nav.querySelector('#motionNavPill') || nav.querySelector(':scope > .motion-nav-pill');
      if (!pill && typeof MotionUi !== 'undefined') {
        MotionUi.syncNav();
        pill = nav.querySelector('#motionNavPill');
      }
      if (!pill) { disarm(); return; }

      // 如果正在松手回弹中途被再次抓住，直接继承当前物理位置与速度，100% 可打断！
      if (!settling) {
        if (typeof pill.getAnimations === 'function') {
          pill.getAnimations().forEach(a => { try { a.cancel(); } catch (_) {} });
        }
        const pRect = relRect(pill, nav);
        curY = pRect.y;
        velY = 0; prevVelY = 0;
        curDriftX = 0; velX = 0;
        curSx = 1; velSx = 0;
        curSy = 1; velSy = 0;
      }
      settling = false;

      // 注入长按鼓胀果冻初速度，让液态透镜瞬间“嘭”地灵动浮起！
      velSy += 3.1;
      velSx += 0.9;

      rim = ensureRim(nav);
      active = true;
      lastNow = performance.now();
      nav.classList.add('lg-scrubbing');
      pill.classList.add('is-scrubbing');
      rim.classList.add('is-scrubbing');

      const navRect = nav.getBoundingClientRect();
      const localY = pointerY - navRect.top - nav.clientTop + nav.scrollTop;
      setHoverIdx(nearestIndex(localY), false);

      try { nav.setPointerCapture(pointerId); } catch (_) {}
      if (!raf) raf = requestAnimationFrame(tickPhysics);
    }

    function disarm() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      armed = false;
      pointerId = -1;
    }

    function finish(commit) {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      if (!active) { disarm(); return; }

      const targetBtn = hoveredBtn;
      const targetItem = hoveredIdx >= 0 ? items[hoveredIdx] : null;
      const prevNav = nav;
      const prevPid = pointerId;

      active = false;
      armed = false;
      pointerId = -1;
      clearHoverClasses();

      if (prevNav) {
        prevNav.classList.remove('lg-scrubbing');
        try { if (prevPid >= 0 && prevNav.hasPointerCapture?.(prevPid)) prevNav.releasePointerCapture(prevPid); } catch (_) {}
      }

      suppressClickUntil = performance.now() + 360;

      // 立即切换页面，同时启动保留松手真实惯性的二阶物理弹簧落位（使用未放大时的精确布局坐标）
      let finalItem = commit ? targetItem : null;
      if (!finalItem) {
        const curActive = prevNav?.querySelector('button[aria-current=page]') || prevNav?.querySelector('button.on');
        finalItem = items.find(it => it.btn === curActive) || items[0] || null;
      }

      if (finalItem && prevNav) {
        baseX = finalItem.x;
        baseW = finalItem.w;
        baseH = finalItem.h;
        settleTargetY = finalItem.y;
        settleGlinted = false;
        settling = true;
        if (pill) pill.classList.remove('is-scrubbing');
        // 给松手瞬间轻微回缩弹性初速度
        velSy -= 1.2;
        lastNow = performance.now();
        if (!raf) raf = requestAnimationFrame(tickPhysics);
      } else {
        completeSettle();
      }

      if (commit && targetItem && targetItem.btn?.dataset.nav) {
        const dest = targetItem.btn.dataset.nav;
        if (typeof state !== 'undefined' && state.view !== dest && typeof go === 'function') {
          go(dest);
        }
      }
    }

    document.addEventListener('pointerdown', e => {
      if (!isEnabled() || e.button > 0) return;
      const btn = e.target?.closest?.('#nav button[data-nav]');
      if (!btn) return;
      const navEl = document.getElementById('nav');
      if (!navEl) return;

      nav = navEl;
      armed = true;
      pointerId = e.pointerId;
      startX = pointerX = e.clientX;
      startY = pointerY = e.clientY;

      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        holdTimer = 0;
        if (armed && !active) activate();
      }, 135);
    }, { passive: true });

    document.addEventListener('pointermove', e => {
      if (!armed || e.pointerId !== pointerId) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!active) {
        const dist = Math.hypot(pointerX - startX, pointerY - startY);
        if (dist >= 5) activate();
      }
    }, { passive: true });

    document.addEventListener('pointerup', e => {
      if (!armed && !active) return;
      if (pointerId >= 0 && e.pointerId !== pointerId) return;
      finish(true);
    }, { passive: true });

    document.addEventListener('pointercancel', e => {
      if (!armed && !active) return;
      if (pointerId >= 0 && e.pointerId !== pointerId) return;
      finish(false);
    }, { passive: true });

    window.addEventListener('blur', () => { if (active || armed) finish(false); });

    document.addEventListener('click', e => {
      if (performance.now() < suppressClickUntil && e.target?.closest?.('#nav button[data-nav]')) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    return {
      cancel: () => { if (active) finish(false); else if (settling) completeSettle(); else disarm(); },
      get scrubbing() { return active; },
      get physicsActive() { return active || settling; }
    };
  })();

  /* ==================== B. 尘土随风消散切题粒子引擎 ==================== */
  function getMoteSprite(rgb) {
    const key = rgb[0] + ',' + rgb[1] + ',' + rgb[2];
    let spr = moteSprites.get(key);
    if (spr) return spr;
    const s = 18;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const g = c.getContext('2d');
    const h = s / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`);
    grad.addColorStop(0.5, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.35)`);
    grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    moteSprites.set(key, c);
    return c;
  }

  function ensureCanvas() {
    if (!canvas || !canvas.isConnected) {
      canvas = document.createElement('canvas');
      canvas.id = 'harmonyParticles';
      canvas.className = 'harmony-particle-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d', { alpha: true });
      resizeCanvas();
    }
    canvas.classList.add('is-running');
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
  }

  function harvestStageDust(stageEls, bounds) {
    const pal = isNight() ? DUST_COLORS.night : DUST_COLORS.day;
    const spanX = Math.max(1, bounds.right - bounds.left);
    const out = [];

    const make = (x, y, nx, bucket, allowMote) => {
      const soft = allowMote && Math.random() < 0.16;
      const list = pal[bucket];
      return {
        x, y,
        wave: Math.max(0, Math.min(1, nx * 0.85 + Math.random() * 0.15)),
        released: false,
        vx: 1.45 + Math.random() * 2.5,
        vy: -(0.3 + Math.random() * 1.45),
        size: soft ? (4.4 + Math.random() * 3.8) : (1.3 + Math.random() * 1.6),
        alpha: bucket === 'ink' ? 0.82 : 0.68,
        life: 1,
        decay: 0.017 + Math.random() * 0.014,
        phase: Math.random() * 6.28,
        color: list[(Math.random() * list.length) | 0],
        mote: soft ? getMoteSprite(pal.moteRgb[(Math.random() * pal.moteRgb.length) | 0]) : null
      };
    };

    const wordEl = document.querySelector('#view .word-card .word');
    if (wordEl) {
      const text = (wordEl.textContent || '').trim();
      const rect = wordEl.getBoundingClientRect();
      if (text && rect.width > 8 && rect.height > 8) {
        const cs = getComputedStyle(wordEl);
        const fontSize = Math.max(14, Math.min(34, (parseFloat(cs.fontSize) || 48) * 0.5));
        const w = Math.min(280, Math.max(64, Math.ceil((rect.width + 16) * 0.5)));
        const h = Math.min(76, Math.max(32, Math.ceil((rect.height + 12) * 0.5)));
        const off = document.createElement('canvas');
        off.width = w; off.height = h;
        const og = off.getContext('2d', { willReadFrequently: true });
        og.font = `${cs.fontWeight || '500'} ${fontSize}px ${cs.fontFamily || 'Georgia, serif'}`;
        og.textBaseline = 'middle';
        og.fillStyle = '#000';
        og.fillText(text, 2, h * 0.52);
        const data = og.getImageData(0, 0, w, h).data;
        const pts = [];
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 2) {
            if (data[(y * w + x) * 4 + 3] > 90) {
              pts.push([rect.left + (x - 2) * 2, rect.top + (y - h * 0.52) * 2 + rect.height * 0.5]);
            }
          }
        }
        const limit = 115;
        const stride = pts.length > limit ? pts.length / limit : 1;
        for (let i = 0; i < Math.min(limit, pts.length); i++) {
          const [px, py] = pts[Math.floor(i * stride)];
          const nx = Math.max(0, Math.min(1, (px - bounds.left) / spanX));
          out.push(make(px, py, nx, Math.random() < 0.24 ? 'accent' : 'ink', false));
        }
      }
    }

    const boxes = [];
    for (const root of stageEls) {
      if (root.matches('.word-card, .opt, .grade-row .btn, .answer-row, .feedback, .study-word-details')) boxes.push(root);
      root.querySelectorAll('.word-card, .opt, .grade-row .btn, .answer-row, .feedback, .study-word-details').forEach(n => {
        if (!boxes.includes(n)) boxes.push(n);
      });
    }
    const items = boxes.map(el => {
      const r = el.getBoundingClientRect();
      return { el, r, area: Math.max(0, r.width * r.height) };
    }).filter(x => x.area > 120);
    const totalArea = items.reduce((s, a) => s + a.area, 0) || 1;
    const budget = 165;

    for (const item of items) {
      const isOpt = item.el.matches('.opt, .grade-row .btn');
      const quota = Math.max(isOpt ? 14 : 10, Math.round((item.area / totalArea) * budget));
      const isGood = isOpt && (item.el.classList.contains('right') || item.el.classList.contains('good'));
      for (let i = 0; i < quota; i++) {
        const px = item.r.left + Math.random() * item.r.width;
        const py = item.r.top + Math.random() * item.r.height;
        const nx = Math.max(0, Math.min(1, (px - bounds.left) / spanX));
        const bucket = isGood
          ? (Math.random() < 0.6 ? 'accent' : 'card')
          : (Math.random() < 0.2 ? 'accent' : Math.random() < 0.28 ? 'ink' : 'card');
        out.push(make(px, py, nx, bucket, true));
      }
    }
    return out;
  }

  function getStudyStageElements() {
    const view = document.querySelector('#view');
    if (!view) return [];
    return [...view.children].filter(el => !el.classList.contains('study-head') && el.offsetHeight > 0);
  }

  function computeBounds(els) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.left < left) left = r.left;
      if (r.top < top) top = r.top;
      if (r.right > right) right = r.right;
      if (r.bottom > bottom) bottom = r.bottom;
    }
    return Number.isFinite(left) ? { left, top, right, bottom } : null;
  }

  /* 下一道题以真实物理弹簧浮现（带轻盈过冲与回落）+ 棱镜高光一闪 */
  function animateNextQuestionIn() {
    const els = getStudyStageElements();
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (typeof el.animate !== 'function') continue;
      el.animate([
        { opacity: 0, transform: 'translate3d(0, 26px, 0) scale(0.94)' },
        { opacity: 1, transform: 'translate3d(0, -4px, 0) scale(1.016)', offset: 0.56 },
        { opacity: 1, transform: 'translate3d(0, 1.5px, 0) scale(0.996)', offset: 0.80 },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
      ], {
        duration: 460,
        delay: Math.min(i * 36, 108),
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both'
      });
    }
    const card = document.querySelector('#view .word-card');
    if (card) triggerGlint(card, 90);
  }

  function flushTransition() {
    if (!activeTransition) return;
    const t = activeTransition;
    activeTransition = null;
    if (!t.swapped) {
      t.swapped = true;
      t.anims.forEach(a => { try { a.cancel(); } catch (_) {} });
      t.els.forEach(el => el.classList.remove('dust-eroding'));
      t.onSwap();
    }
  }

  function cancelTransition() {
    if (activeTransition) {
      const t = activeTransition;
      activeTransition = null;
      t.swapped = true;
      t.anims.forEach(a => { try { a.cancel(); } catch (_) {} });
      t.els.forEach(el => el.classList.remove('dust-eroding'));
    }
    stopLoop();
  }

  function dissolveAndAdvance(onSwap) {
    if (typeof onSwap !== 'function') return;
    clearLit();
    clearTiltImmediate();
    if (!isEnabled()) {
      flushTransition();
      onSwap();
      return;
    }
    if (activeTransition && !activeTransition.swapped) flushTransition();

    const els = getStudyStageElements();
    const bounds = computeBounds(els);
    if (!els.length || !bounds) {
      onSwap();
      return;
    }

    ensureCanvas();
    const newDust = harvestStageDust(els, bounds);
    if (dust.length > 140) dust.splice(0, dust.length - 140);
    for (let i = 0; i < newDust.length; i++) dust.push(newDust[i]);

    const anims = [];
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      el.classList.add('dust-eroding');
      if (typeof el.animate === 'function') {
        anims.push(el.animate([
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 0, transform: 'translate3d(20px, -6px, 0) scale(0.975)' }
        ], {
          duration: 310,
          delay: Math.min(i * 18, 54),
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'forwards'
        }));
      }
    }

    activeTransition = {
      start: performance.now(),
      duration: 320,
      els,
      anims,
      onSwap,
      swapped: false
    };

    startLoop();
  }

  function step(now) {
    rafId = 0;
    if (!isEnabled() || !ctx) {
      flushTransition();
      stopLoop();
      return;
    }

    const dt = Math.min(2.0, lastTime ? (now - lastTime) / 16.67 : 1);
    lastTime = now;
    tick += dt;

    let waveFront = 1.2;
    if (activeTransition) {
      const raw = (now - activeTransition.start) / activeTransition.duration;
      waveFront = Math.min(1.15, raw * 1.18);
      if (raw >= 1 && !activeTransition.swapped) {
        const t = activeTransition;
        activeTransition = null;
        t.swapped = true;
        t.onSwap();
        animateNextQuestionIn();
      }
    }

    ctx.clearRect(0, 0, width, height);
    let lastColor = '';

    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      if (!p.released) {
        if (p.wave <= waveFront) p.released = true;
        else continue;
      }

      const gust = Math.sin(p.y * 0.02 + tick * 0.07 + p.phase) * 0.1;
      p.vx = p.vx * 0.992 + 0.085 * dt;
      p.vy = p.vy * 0.99 - 0.042 * dt + gust * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;

      if (p.life <= 0) {
        dust.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = p.alpha * p.life;
      if (p.mote) {
        const s = p.size * (0.55 + p.life * 0.5);
        ctx.drawImage(p.mote, p.x - s * 0.5, p.y - s * 0.5, s, s);
      } else {
        if (p.color !== lastColor) {
          ctx.fillStyle = p.color;
          lastColor = p.color;
        }
        const s = p.size * (0.5 + p.life * 0.55);
        ctx.fillRect(p.x, p.y, s, s);
      }
    }

    ctx.globalAlpha = 1;

    if (activeTransition || dust.length > 0) {
      rafId = requestAnimationFrame(step);
    } else {
      stopLoop();
    }
  }

  function startLoop() {
    if (!isEnabled()) return;
    ensureCanvas();
    if (!rafId) {
      running = true;
      lastTime = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function stopLoop() {
    running = false;
    dust.length = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (ctx) ctx.clearRect(0, 0, width, height);
    if (canvas) canvas.classList.remove('is-running');
  }

  function sync() {
    if (!isEnabled()) {
      NavScrub.cancel();
      clearLit();
      clearTiltImmediate();
      if (glassRaf) { cancelAnimationFrame(glassRaf); glassRaf = 0; }
      flushTransition();
      stopLoop();
    }
  }

  window.addEventListener('resize', () => {
    if (canvas) resizeCanvas();
    if (litLayer?.isConnected) scheduleGlassRaf();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => sync());
  reducedMotion.addEventListener('change', () => sync());

  return {
    dissolveAndAdvance,
    flushTransition,
    cancelTransition,
    triggerGlint,
    triggerStageWave,
    spawnLiquidRipple,
    canDissolve: isEnabled,
    sync,
    get active() { return running; },
    get glassActive() { return !!glassRaf; },
    get navScrubbing() { return NavScrub.scrubbing; },
    get navPhysicsActive() { return NavScrub.physicsActive; },
    get transitioning() { return !!activeTransition; },
    get dustCount() { return dust.length; }
  };
})();
window.LiquidHarmonyFX = LiquidHarmonyFX;
