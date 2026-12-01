import gsap from 'gsap';

/**
 * Dramatic Sliding Lip Glaze & Drip Stage
 * Uses ONLY the plump lips cleanly isolated via a feathered cupid's-bow mouth silhouette from `lips_target_hologloss.jpg`:
 * 1. Plump lip silhouette slides smoothly in from the right edge (zero square corners, zero nostrils, zero dark skin ring)
 * 2. GSAP-locked 3D wand unscrew & horizontal hover right over the cupid's bow
 * 3. Live 3D-projected viscous Rosewood-Berry holographic gloss strand dripping onto the lower lip cushion
 * 4. Seamless, extruded twin rosewood-berry holographic gloss drips oozing off the curved bottom lip edge
 * 5. Multi-chrome pink/lavender/white holographic starlight sparkles across the glazed pout
 */
export class LipGlazeStage {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.stageEl = document.getElementById('dramatic-lip-stage');
    this.backdropCanvas = document.getElementById('dramatic-lip-canvas');
    this.dripCanvas = document.getElementById('dramatic-drip-canvas');

    if (!this.stageEl || !this.backdropCanvas || !this.dripCanvas) return;

    this.bCtx = this.backdropCanvas.getContext('2d');
    this.dCtx = this.dripCanvas.getContext('2d');

    // Offscreen scratch buffers for silky feather-soft lip cutout & seamlessly blended drips
    this.scratchCanvas = document.createElement('canvas');
    this.sCtx = this.scratchCanvas.getContext('2d');
    this.dripScratch = document.createElement('canvas');
    this.dsCtx = this.dripScratch.getContext('2d');

    this.lipImg = new Image();
    this.imageLoaded = false;

    this.state = {
      stageOpacity: 0,
      slideProgress: 0,
      lipFlood: 0,
      leftDripGrow: 0,
      rightDripGrow: 0,
      swell: 0,
      strandFall: 0,
      strandSnap: 0,
      impactRipple: 0,
      bonusDrop: 0,
      bonusRipple: 0
    };

    this.isActive = false;
    this.timeline = null;
    this.sparkles = [];

    this.strandGlitter = Array.from({ length: 32 }, (_, idx) => ({
      t: Math.random(),
      offsetX: (Math.random() - 0.5) * 0.72,
      size: 0.9 + Math.random() * 2.0,
      phase: Math.random() * Math.PI * 2,
      tint: idx % 3
    }));

    this.dripGlitter = Array.from({ length: 28 }, (_, idx) => ({
      t: 0.14 + Math.random() * 0.82,
      ox: (Math.random() - 0.5) * 0.85,
      size: 0.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      tint: idx % 3
    }));

    this.ambientLipSparkles = Array.from({ length: 32 }, (_, idx) => ({
      rx: 0.16 + Math.random() * 0.68,
      ry: 0.22 + Math.random() * 0.64,
      size: 3.5 + Math.random() * 9.0,
      speed: 2.0 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      tint: idx % 3
    }));

    this.preloadImage();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  preloadImage() {
    this.lipImg.onload = () => {
      this.imageLoaded = true;
    };
    this.lipImg.src = './images/lips_target_hologloss.jpg';
    if (this.lipImg.complete && this.lipImg.naturalWidth > 0) {
      this.imageLoaded = true;
    }
  }

  handleResize() {
    if (!this.backdropCanvas || !this.dripCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;

    [this.backdropCanvas, this.dripCanvas, this.scratchCanvas, this.dripScratch].forEach((c) => {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      if (c === this.backdropCanvas || c === this.dripCanvas) {
        c.style.width = `${w}px`;
        c.style.height = `${h}px`;
      }
    });

    this.vw = w;
    this.vh = h;
    this.dpr = dpr;
  }

  /**
   * Computes exact cropped lip box positioned cleanly in the open hero center-right gap
   */
  getLipBox() {
    const vw = this.vw || window.innerWidth;
    const vh = this.vh || window.innerHeight;
    const isMobile = vw <= 768;

    const cropRatio = 795 / 819;
    let w, h, targetX, targetY;

    if (isMobile) {
      w = Math.min(vw * 0.84, 340);
      h = w * cropRatio;
      targetX = (vw - w) * 0.56;
      targetY = Math.max(95, vh * 0.20);
    } else {
      w = Math.min(vw * 0.30, vh * 0.48, 435);
      h = w * cropRatio;
      targetX = vw * 0.495;
      targetY = (vh - h * 1.2) * 0.42;
    }

    const startX = vw + 90;
    const sp = this.state.slideProgress;
    const x = startX + (targetX - startX) * sp;
    const y = targetY + (this.sceneManager?.mouse?.y || 0) * 6;
    const parallaxX = x + (this.sceneManager?.mouse?.x || 0) * -8;

    return {
      x: parallaxX,
      y,
      w,
      h,
      sx: 0,
      sy: 215,
      sw: 819,
      sh: 795,
      impactX: parallaxX + w * 0.51,
      impactY: y + h * 0.62,
      // Start slightly inside the plush lower lip cushion so top of drip merges invisibly
      leftDripX: parallaxX + w * 0.36,
      leftDripY: y + h * 0.845,
      rightDripX: parallaxX + w * 0.64,
      rightDripY: y + h * 0.835
    };
  }

  getTintColor(tint, alpha) {
    if (tint === 1) return `rgba(196, 182, 255, ${alpha})`;
    if (tint === 2) return `rgba(255, 255, 255, ${alpha})`;
    return `rgba(247, 168, 232, ${alpha})`;
  }

  spawnImpactSparkles(cx, cy, count = 24) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 1.4 + Math.random() * 4.2;
      this.sparkles.push({
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        size: 4.5 + Math.random() * 10,
        life: 1.0,
        decay: 0.014 + Math.random() * 0.014,
        rot: Math.random() * Math.PI,
        color: i % 3 === 1 ? '#D6CCFF' : i % 3 === 2 ? '#FFFFFF' : '#F8B0EB'
      });
    }
  }

  playSequence({ onImpact, onComplete } = {}) {
    if (!this.stageEl) return;

    if (this.timeline) {
      this.timeline.kill();
    }

    this.isActive = true;
    this.stageEl.classList.add('active');
    this.sparkles = [];

    Object.assign(this.state, {
      stageOpacity: 0,
      slideProgress: 0,
      lipFlood: 0,
      leftDripGrow: 0,
      rightDripGrow: 0,
      swell: 0,
      strandFall: 0,
      strandSnap: 0,
      impactRipple: 0,
      bonusDrop: 0,
      bonusRipple: 0
    });

    const rig = this.sceneManager.dramaticRig;
    this.sceneManager.playDramaticGlazeSequence();
    rig.blend = 0;
    rig.wandExt = 0;
    rig.wandTilt = 0;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = reduced ? 2.2 : 1.0;

    this.timeline = gsap.timeline({
      onComplete: () => {
        if (onComplete) onComplete();
      }
    });

    // Step 1: Plump lips slide gracefully in from the right + 3D bottle shifts lower-left & unscrews
    this.timeline
      .to(this.state, {
        stageOpacity: 1,
        slideProgress: 1,
        duration: 0.85 / speed,
        ease: 'power3.out'
      }, 0)
      .to(rig, {
        blend: 1,
        wandExt: 0.94,
        duration: 0.72 / speed,
        ease: 'power2.inOut'
      }, 0)

      // Step 2: Extracted doe-foot wand hovers right over the cupid's bow
      .to(rig, {
        wandTilt: 0.92,
        duration: 0.62 / speed,
        ease: 'power2.out'
      }, 0.42 / speed)

      // Step 3: Swell thick, glistening holographic rose-berry droplet at wand tip
      .to(this.state, {
        swell: 1,
        duration: 0.56 / speed,
        ease: 'power2.inOut'
      }, 0.92 / speed)

      // Step 4: Gravity stretches elastic rose-berry gloss strand down onto lower lip cushion
      .to(this.state, {
        strandFall: 1,
        duration: 0.76 / speed,
        ease: 'power2.in'
      }, 1.44 / speed)

      // Step 5: IMPACT! Elastic strand snaps, mirror shine floods & holo sparkles burst
      .add(() => {
        const box = this.getLipBox();
        this.spawnImpactSparkles(box.impactX, box.impactY, 26);
        if (onImpact) onImpact();
      }, 2.20 / speed)
      .to(this.state, {
        strandSnap: 1,
        duration: 0.28 / speed,
        ease: 'power3.out'
      }, 2.20 / speed)
      .to(this.state, {
        impactRipple: 1,
        duration: 0.88 / speed,
        ease: 'power2.out'
      }, 2.20 / speed)
      .to(this.state, {
        lipFlood: 1,
        duration: 0.85 / speed,
        ease: 'power2.out'
      }, 2.20 / speed)

      // Step 6: Sculptural twin rosewood-berry holographic drips ooze smoothly from bottom lip
      .to(this.state, {
        leftDripGrow: 1,
        duration: 1.25 / speed,
        ease: 'power2.out'
      }, 2.58 / speed)
      .to(this.state, {
        rightDripGrow: 1,
        duration: 1.45 / speed,
        ease: 'power2.out'
      }, 2.74 / speed)

      // Step 7: Wand withdraws gently with a glistening after-drop
      .to(rig, {
        wandTilt: 0.52,
        wandExt: 0.82,
        duration: 0.68 / speed,
        ease: 'power2.inOut'
      }, 2.95 / speed)
      .to(this.state, {
        bonusDrop: 1,
        duration: 0.52 / speed,
        ease: 'power2.in'
      }, 3.05 / speed)
      .add(() => {
        const box = this.getLipBox();
        this.spawnImpactSparkles(box.impactX + 8, box.impactY - 12, 18);
      }, 3.57 / speed)
      .to(this.state, {
        bonusRipple: 1,
        duration: 0.75 / speed,
        ease: 'power2.out'
      }, 3.57 / speed)

      // Step 8: Glide wand smoothly back into crystal bottle tucked cleanly clear of the lips
      .to(rig, {
        wandTilt: 0,
        wandExt: 0,
        blend: 1.0,
        duration: 0.85 / speed,
        ease: 'power2.inOut'
      }, 3.92 / speed);
  }

  hide(immediate = false) {
    if (!this.stageEl) return;
    if (this.timeline) {
      this.timeline.kill();
    }
    this.sceneManager.setDramaticMode(false);

    if (immediate) {
      this.state.stageOpacity = 0;
      this.isActive = false;
      this.stageEl.classList.remove('active');
      this.clearCanvases();
      return;
    }

    gsap.to(this.state, {
      stageOpacity: 0,
      duration: 0.42,
      ease: 'power2.out',
      onComplete: () => {
        this.isActive = false;
        this.stageEl.classList.remove('active');
        this.clearCanvases();
      }
    });
  }

  clearCanvases() {
    if (this.bCtx) this.bCtx.clearRect(0, 0, this.backdropCanvas.width, this.backdropCanvas.height);
    if (this.dCtx) this.dCtx.clearRect(0, 0, this.dripCanvas.width, this.dripCanvas.height);
  }

  /**
   * Builds a sculpted bezier silhouette tightly hugging ONLY the upper cupid's bow & lower plump lip
   */
  traceLipContour(ctx, x, y, w, h, pad = 0) {
    const px = x - pad;
    const py = y - pad;
    const pw = w + pad * 2;
    const ph = h + pad * 2;

    ctx.beginPath();
    // Left corner -> upper left arch -> cupid's bow dip -> upper right arch -> right corner
    ctx.moveTo(px + pw * 0.03, py + ph * 0.50);
    ctx.bezierCurveTo(
      px + pw * 0.14, py + ph * 0.18,
      px + pw * 0.34, py + ph * 0.06,
      px + pw * 0.48, py + ph * 0.14
    );
    ctx.bezierCurveTo(
      px + pw * 0.58, py + ph * 0.05,
      px + pw * 0.84, py + ph * 0.14,
      px + pw * 0.96, py + ph * 0.48
    );
    // Right corner -> deep curvy lower lip cushion -> left corner
    ctx.bezierCurveTo(
      px + pw * 0.92, py + ph * 0.88,
      px + pw * 0.68, py + ph * 0.96,
      px + pw * 0.48, py + ph * 0.96
    );
    ctx.bezierCurveTo(
      px + pw * 0.24, py + ph * 0.96,
      px + pw * 0.05, py + ph * 0.80,
      px + pw * 0.03, py + ph * 0.50
    );
    ctx.closePath();
  }

  render(timeSec) {
    const imgReady = this.imageLoaded || (this.lipImg.complete && this.lipImg.naturalWidth > 0);
    if (!this.isActive || this.state.stageOpacity <= 0.005 || !imgReady) {
      return;
    }

    const dpr = this.dpr || 1;
    const vw = this.vw || window.innerWidth;
    const vh = this.vh || window.innerHeight;
    const box = this.getLipBox();

    // ----------------------------------------------------------------------
    // 1. RENDER SCULPTED CUPID'S-BOW LIP CUTOUT SLIDING IN FROM RIGHT EDGE
    //    100% GPU-safe (no offscreen translate culling!)
    // ----------------------------------------------------------------------
    const bCtx = this.bCtx;
    bCtx.save();
    bCtx.clearRect(0, 0, this.backdropCanvas.width, this.backdropCanvas.height);
    bCtx.scale(dpr, dpr);
    bCtx.globalAlpha = this.state.stageOpacity;

    const sCtx = this.sCtx;
    sCtx.save();
    sCtx.clearRect(0, 0, this.scratchCanvas.width, this.scratchCanvas.height);
    sCtx.scale(dpr, dpr);

    // Clip to outer generous lip contour so dark corners of photo are cleanly trimmed
    this.traceLipContour(sCtx, box.x, box.y, box.w, box.h, -4);
    sCtx.clip();

    // Draw the exact cropped lips photo
    sCtx.drawImage(
      this.lipImg,
      box.sx, box.sy, box.sw, box.sh,
      box.x, box.y, box.w, box.h
    );

    // Gentle pre-glaze satin veil before droplet lands, bursting to full mirror shine on impact
    if (this.state.lipFlood < 0.99) {
      const preAlpha = (1 - this.state.lipFlood) * 0.24;
      sCtx.fillStyle = `rgba(246, 212, 222, ${preAlpha})`;
      sCtx.fillRect(box.x - 20, box.y - 20, box.w + 40, box.h + 40);
    }

    // Apply silky 100% GPU-native elliptical destination-in feather (zero offscreen culling!)
    sCtx.globalCompositeOperation = 'destination-in';
    const cx = box.x + box.w * 0.50;
    const cy = box.y + box.h * 0.52;
    const rx = box.w * 0.49;
    const ry = box.h * 0.47;

    sCtx.save();
    sCtx.translate(cx, cy);
    sCtx.scale(1.0, ry / Math.max(1, rx));
    const vig = sCtx.createRadialGradient(0, 0, rx * 0.62, 0, 0, rx * 0.98);
    vig.addColorStop(0, 'rgba(0, 0, 0, 1)');
    vig.addColorStop(0.55, 'rgba(0, 0, 0, 0.92)');
    vig.addColorStop(0.82, 'rgba(0, 0, 0, 0.38)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = vig;
    sCtx.beginPath();
    sCtx.arc(0, 0, rx, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();

    sCtx.restore();
    bCtx.drawImage(this.scratchCanvas, 0, 0, vw, vh);
    bCtx.restore();

    // ----------------------------------------------------------------------
    // 2. RENDER EXTRUDED HANGING LIP DRIPS + LIVE WAND STRAND + HOLO SPARKLES
    // ----------------------------------------------------------------------
    const dCtx = this.dCtx;
    dCtx.save();
    dCtx.clearRect(0, 0, this.dripCanvas.width, this.dripCanvas.height);
    dCtx.scale(dpr, dpr);
    dCtx.globalAlpha = this.state.stageOpacity;

    // A. Sculptural Twin Glossy Rosewood-Berry Holo Drips Extruded Smoothly From Lower Lip Edge
    if (this.state.leftDripGrow > 0.005) {
      this.drawSeamlessLipDrip(
        dCtx,
        vw, vh, dpr,
        box.leftDripX,
        box.leftDripY,
        box.w * 0.046,
        box.h * 0.27,
        this.state.leftDripGrow,
        timeSec
      );
    }
    if (this.state.rightDripGrow > 0.005) {
      this.drawSeamlessLipDrip(
        dCtx,
        vw, vh, dpr,
        box.rightDripX,
        box.rightDripY,
        box.w * 0.050,
        box.h * 0.33,
        this.state.rightDripGrow,
        timeSec + 1.3
      );
    }

    // B. Exact live 3D doe-foot wand tip projected to 2D screen coordinates
    const projectedWand = this.sceneManager.getWandTipScreenPosition();
    const wandX = (projectedWand && projectedWand.inFront) ? projectedWand.x : (box.impactX - 16);
    const wandY = (projectedWand && projectedWand.inFront) ? projectedWand.y : (box.y + box.h * 0.14);

    // Viscous Rosewood-Berry Holo Strand & Teardrop from Wand Tip onto Lower Lip Cushion
    if (this.state.swell > 0.01 && this.state.strandSnap < 0.99) {
      this.drawElasticGlossStrand(dCtx, wandX, wandY, box.impactX, box.impactY, timeSec);
    }

    // C. Splash Ripple & Wet Mirror Gleam Wave on Lower Lip Cushion
    if (this.state.impactRipple > 0.01 && this.state.impactRipple < 0.99) {
      const rp = this.state.impactRipple;
      const rRad = 12 + rp * (box.w * 0.26);
      dCtx.save();
      dCtx.strokeStyle = `rgba(255, 224, 240, ${(1 - rp) * 0.88})`;
      dCtx.lineWidth = Math.max(1, 4.5 * (1 - rp));
      dCtx.beginPath();
      dCtx.ellipse(box.impactX, box.impactY, rRad * 1.3, rRad * 0.58, 0, 0, Math.PI * 2);
      dCtx.stroke();

      const glow = dCtx.createRadialGradient(box.impactX, box.impactY, 2, box.impactX, box.impactY, rRad);
      glow.addColorStop(0, `rgba(255, 255, 255, ${(1 - rp) * 0.55})`);
      glow.addColorStop(0.5, `rgba(205, 86, 108, ${(1 - rp) * 0.38})`);
      glow.addColorStop(1, 'rgba(169, 61, 74, 0)');
      dCtx.fillStyle = glow;
      dCtx.beginPath();
      dCtx.ellipse(box.impactX, box.impactY, rRad * 1.25, rRad * 0.65, 0, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();
    }

    // D. Secondary Jewelled After-Drop from Retreating Wand
    if (this.state.bonusDrop > 0.01 && this.state.bonusDrop < 0.99) {
      const bp = this.state.bonusDrop;
      const bx = wandX + (box.impactX + 8 - wandX) * bp;
      const by = wandY + (box.impactY - 14 - wandY) * (bp * bp);
      this.drawGlossyJewelDrop(dCtx, bx, by, 9.5, 1.35);
    }

    // E. Holographic Sparkle Bursts & Twinkling Starlight Flares across Glazed Lips
    this.updateAndDrawSparkles(dCtx, box, timeSec);

    dCtx.restore();
  }

  /**
   * Renders rich, opaque 3D-volumetric rosewood-berry drips directly onto dCtx
   * with a seamless vertical root alpha gradient melting directly out of the lower lip cushion.
   */
  drawSeamlessLipDrip(dCtx, vw, vh, dpr, cx, topY, halfW, maxLen, progress, timeSec) {
    const curLen = maxLen * progress;
    const tipY = topY + curLen;
    const bulbR = halfW * (0.86 + 0.24 * progress);
    const flareW = halfW * 2.15;
    const waistW = halfW * Math.max(0.45, 0.74 - 0.15 * progress);

    dCtx.save();

    // Sweeping concave shoulders with arched top root fading softly inside the lower lip cushion
    dCtx.beginPath();
    dCtx.moveTo(cx - flareW, topY + 4);
    dCtx.quadraticCurveTo(cx, topY - 14, cx + flareW, topY + 4);
    dCtx.bezierCurveTo(
      cx + flareW * 0.50, topY + curLen * 0.18,
      cx + waistW, topY + curLen * 0.42,
      cx + bulbR, tipY - bulbR * 0.30
    );
    dCtx.arc(cx, tipY - bulbR * 0.30, bulbR, 0, Math.PI, false);
    dCtx.bezierCurveTo(
      cx - waistW, topY + curLen * 0.42,
      cx - flareW * 0.50, topY + curLen * 0.18,
      cx - flareW, topY + 4
    );
    dCtx.closePath();

    // Rich vertical gradient: fades imperceptibly from 0 alpha inside lip -> opaque rosewood-berry
    const rootFadeStop = Math.min(0.40, 34 / Math.max(36, curLen));
    const grad = dCtx.createLinearGradient(0, topY - 10, 0, tipY + bulbR);
    grad.addColorStop(0, 'rgba(138, 45, 52, 0.0)');
    grad.addColorStop(rootFadeStop * 0.45, 'rgba(138, 45, 52, 0.0)');
    grad.addColorStop(rootFadeStop * 0.80, 'rgba(148, 48, 58, 0.72)');
    grad.addColorStop(rootFadeStop, 'rgba(169, 61, 74, 1.0)');
    grad.addColorStop(0.62, 'rgba(150, 44, 58, 1.0)');
    grad.addColorStop(0.86, 'rgba(116, 30, 42, 1.0)');
    grad.addColorStop(1, 'rgba(188, 72, 86, 1.0)');

    dCtx.shadowColor = 'rgba(72, 18, 28, 0.30)';
    dCtx.shadowBlur = 10;
    dCtx.shadowOffsetY = 6;
    dCtx.fillStyle = grad;
    dCtx.fill();

    // Clip inside drip to paint multi-chrome holo glitter & crisp studio light highlights
    dCtx.shadowBlur = 0;
    dCtx.clip();

    // Subtle cylindrical rim shading strictly along lower neck & bulb (no flat top edge!)
    const rimGrad = dCtx.createRadialGradient(cx, tipY - bulbR * 0.35, bulbR * 0.25, cx, tipY - bulbR * 0.35, bulbR * 1.15);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rimGrad.addColorStop(0.75, 'rgba(75, 16, 25, 0.22)');
    rimGrad.addColorStop(1, 'rgba(225, 112, 128, 0.30)');
    dCtx.fillStyle = rimGrad;
    dCtx.beginPath();
    dCtx.arc(cx, tipY - bulbR * 0.35, bulbR * 1.15, 0, Math.PI * 2);
    dCtx.fill();

    // Multi-color pink/violet/ice-blue holographic glitter inside the drip
    for (const g of this.dripGlitter) {
      if (g.t > progress * 1.05 || g.t < 0.16) continue;
      const gy = topY + curLen * g.t;
      const span = g.t > 0.62 ? bulbR * 0.72 : waistW * 0.90;
      const gx = cx + g.ox * span;
      const alpha = 0.55 + 0.45 * Math.sin(timeSec * 6.5 + g.phase);
      dCtx.fillStyle = this.getTintColor(g.tint, alpha);
      dCtx.beginPath();
      dCtx.arc(gx, gy, g.size, 0, Math.PI * 2);
      dCtx.fill();
    }

    // Wet specular highlight ribbon along left neck down into swollen belly
    dCtx.strokeStyle = 'rgba(255, 245, 250, 0.85)';
    dCtx.lineWidth = Math.max(1.5, halfW * 0.16);
    dCtx.lineCap = 'round';
    dCtx.beginPath();
    dCtx.moveTo(cx - waistW * 0.50, topY + curLen * 0.22);
    dCtx.quadraticCurveTo(
      cx - waistW * 0.40, topY + curLen * 0.58,
      cx - bulbR * 0.38, tipY - bulbR * 0.48
    );
    dCtx.stroke();

    // Signature crisp studio reflection pill on swollen drip tip
    dCtx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    dCtx.beginPath();
    dCtx.ellipse(
      cx - bulbR * 0.30,
      tipY - bulbR * 0.34,
      Math.max(1.5, bulbR * 0.22),
      Math.max(2.6, bulbR * 0.38),
      -0.36,
      0,
      Math.PI * 2
    );
    dCtx.fill();

    // Warm translucent rose caustic glow at bottom drop apex
    dCtx.fillStyle = 'rgba(255, 165, 190, 0.55)';
    dCtx.beginPath();
    dCtx.ellipse(cx + bulbR * 0.12, tipY + bulbR * 0.22, bulbR * 0.44, bulbR * 0.22, 0.15, 0, Math.PI * 2);
    dCtx.fill();

    dCtx.restore();
  }

  /**
   * Renders the matching spiced rose-berry holographic strand & teardrop stretching from 3D wand tip to lip
   */
  drawElasticGlossStrand(ctx, x1, y1, x2, y2, timeSec) {
    const swell = this.state.swell;
    const fall = this.state.strandFall;
    const snap = this.state.strandSnap;

    const startHeadY = y1 + 18 * swell;
    const headY = startHeadY + (y2 - startHeadY) * fall;
    const headX = x1 + (x2 - x1) * fall;

    const effectiveEndY = snap > 0 ? headY + (y1 - headY) * snap : headY;
    const effectiveEndX = snap > 0 ? headX + (x1 - headX) * snap : headX;

    const topR = 11 * swell * (1 - snap * 0.55);
    const botR = (14 + 8 * swell) * (1 - snap * 0.75);
    const stretchDist = Math.max(1, effectiveEndY - y1);
    const pinchFactor = Math.max(0.18, 1 - fall * 0.72);
    const neckHalfW = Math.max(1.8, topR * pinchFactor * (1 - snap * 0.4));

    ctx.save();

    ctx.beginPath();
    ctx.moveTo(x1 - topR, y1);
    ctx.bezierCurveTo(
      x1 - neckHalfW, y1 + stretchDist * 0.36,
      effectiveEndX - neckHalfW * 0.9, y1 + stretchDist * 0.68,
      effectiveEndX - botR, effectiveEndY - botR * 0.15
    );
    ctx.arc(effectiveEndX, effectiveEndY, botR, Math.PI, 0, true);
    ctx.bezierCurveTo(
      effectiveEndX + neckHalfW * 0.9, y1 + stretchDist * 0.68,
      x1 + neckHalfW, y1 + stretchDist * 0.36,
      x1 + topR, y1
    );
    ctx.closePath();

    const grad = ctx.createLinearGradient(effectiveEndX - botR, y1, effectiveEndX + botR, effectiveEndY + botR);
    grad.addColorStop(0, '#C95A6B');
    grad.addColorStop(0.35, '#A93D4A');
    grad.addColorStop(0.75, '#782230');
    grad.addColorStop(1, '#BA4B5C');
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(110, 28, 42, 0.38)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fill();

    ctx.clip();

    for (const g of this.strandGlitter) {
      const gx = x1 + (effectiveEndX - x1) * g.t + g.offsetX * (g.t > 0.6 ? botR : neckHalfW * 1.8);
      const gy = y1 + (effectiveEndY - y1) * g.t;
      const alpha = 0.45 + 0.55 * Math.sin(timeSec * 8 + g.phase);
      ctx.fillStyle = this.getTintColor(g.tint, alpha);
      ctx.beginPath();
      ctx.arc(gx, gy, g.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(1.5, botR * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 - topR * 0.42, y1 + 4);
    ctx.quadraticCurveTo(
      effectiveEndX - neckHalfW * 0.5, y1 + stretchDist * 0.55,
      effectiveEndX - botR * 0.48, effectiveEndY + botR * 0.2
    );
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.ellipse(
      effectiveEndX - botR * 0.36,
      effectiveEndY - botR * 0.18,
      Math.max(1.5, botR * 0.22),
      Math.max(2, botR * 0.36),
      -0.35,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 170, 195, 0.52)';
    ctx.beginPath();
    ctx.ellipse(effectiveEndX + botR * 0.18, effectiveEndY + botR * 0.48, botR * 0.42, botR * 0.24, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawGlossyJewelDrop(ctx, x, y, radius, stretchY) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, stretchY);

    const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 1, 0, 0, radius);
    g.addColorStop(0, '#D46273');
    g.addColorStop(0.55, '#A93D4A');
    g.addColorStop(1, '#6E1F2D');

    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(110, 31, 45, 0.4)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.32, -radius * 0.32, radius * 0.24, radius * 0.35, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFourPointStar(ctx, x, y, size, alpha, color, rotation = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 8;

    ctx.beginPath();
    const inner = size * 0.22;
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(inner, -inner, size, 0);
    ctx.quadraticCurveTo(inner, inner, 0, size);
    ctx.quadraticCurveTo(-inner, inner, -size, 0);
    ctx.quadraticCurveTo(-inner, -inner, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  updateAndDrawSparkles(ctx, box, timeSec) {
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.06;
      sp.vx *= 0.97;
      sp.life -= sp.decay;

      if (sp.life <= 0) {
        this.sparkles.splice(i, 1);
        continue;
      }

      this.drawFourPointStar(ctx, sp.x, sp.y, sp.size * sp.life, sp.life, sp.color, sp.rot + timeSec);
    }

    if (this.state.lipFlood > 0.35) {
      const fade = Math.min(1, (this.state.lipFlood - 0.35) / 0.65);
      for (const s of this.ambientLipSparkles) {
        const tw = Math.pow(Math.max(0, Math.sin(timeSec * s.speed + s.phase)), 3);
        if (tw > 0.15) {
          this.drawFourPointStar(
            ctx,
            box.x + box.w * s.rx,
            box.y + box.h * s.ry,
            s.size * tw,
            tw * fade * 0.92,
            s.tint === 1 ? '#D4C8FF' : s.tint === 2 ? '#FFFFFF' : '#F8B0EB',
            timeSec * 0.35
          );
        }
      }
    }
  }
}
