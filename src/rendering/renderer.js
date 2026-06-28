import { TILE_BOUNDS, getLane } from "../game/core.js?v=5";

const LANE_COLORS = Object.freeze({
  safe: ["#eaf8ff", "#d7ecf5"],
  road: ["#17243a", "#20314b"],
  river: ["#17a6d4", "#0a82b2"],
  track: ["#44536a", "#354257"],
});

const VEHICLE_SPRITES = Object.freeze({
  car: [0, 0],
  truck: [1, 0],
  van: [0, 1],
  snowplow: [1, 1],
});

function loadImage(source) {
  const image = new Image();
  image.src = source;
  return image;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.images = {
      fox: loadImage("./assets/sprites/fox-atlas.png"),
      vehicles: loadImage("./assets/sprites/vehicles-atlas.png"),
      hazards: loadImage("./assets/sprites/hazards-atlas.png"),
      props: loadImage("./assets/sprites/props-atlas.png"),
    };
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.shake = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (width === this.canvas.width && height === this.canvas.height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
  }

  metrics() {
    const mobile = this.width < 700;
    return {
      tileW: mobile ? Math.max(42, this.width / 9) : Math.max(56, this.width / 15),
      laneH: mobile ? 82 : 104,
      skew: mobile ? 7 : 13,
      tilt: 0.045,
      centerX: this.width / 2,
      baseY: this.height * (mobile ? 0.88 : 0.94),
    };
  }

  project(x, lane, cameraLane) {
    const m = this.metrics();
    const depth = lane - cameraLane;
    return {
      x: m.centerX + x * m.tileW + depth * m.skew,
      y: m.baseY - depth * m.laneH + x * m.tileW * m.tilt,
      scale: Math.max(0.72, Math.min(1.1, 0.86 + depth * 0.006)),
    };
  }

  lanePolygon(lane, state) {
    const m = this.metrics();
    const left = this.project(TILE_BOUNDS[0] - 2, lane.index, state.cameraLane);
    const right = this.project(TILE_BOUNDS[1] + 2, lane.index, state.cameraLane);
    const nextLeft = this.project(
      TILE_BOUNDS[0] - 2,
      lane.index + 1,
      state.cameraLane,
    );
    const nextRight = this.project(
      TILE_BOUNDS[1] + 2,
      lane.index + 1,
      state.cameraLane,
    );
    return { left, right, nextLeft, nextRight, laneH: m.laneH };
  }

  drawLane(lane, state) {
    const ctx = this.ctx;
    const p = this.lanePolygon(lane, state);
    const colors = LANE_COLORS[lane.type] || LANE_COLORS.safe;
    const gradient = ctx.createLinearGradient(0, p.nextLeft.y, 0, p.left.y);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(p.nextLeft.x, p.nextLeft.y);
    ctx.lineTo(p.nextRight.x, p.nextRight.y);
    ctx.lineTo(p.right.x, p.right.y);
    ctx.lineTo(p.left.x, p.left.y);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.nextLeft.x, p.nextLeft.y);
    ctx.lineTo(p.nextRight.x, p.nextRight.y);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (lane.type === "road") this.drawRoadMarks(lane, state);
    if (lane.type === "track") this.drawTracks(lane, state);
    if (lane.type === "river") this.drawRiver(lane, state);
  }

  drawRoadMarks(lane, state) {
    const ctx = this.ctx;
    const m = this.metrics();
    ctx.save();
    ctx.strokeStyle = "rgba(232, 244, 255, .58)";
    ctx.lineWidth = 3;
    for (let x = TILE_BOUNDS[0]; x <= TILE_BOUNDS[1]; x += 2) {
      const left = this.project(x - 0.28, lane.index + 0.5, state.cameraLane);
      const right = this.project(x + 0.28, lane.index + 0.5, state.cameraLane);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTracks(lane, state) {
    const ctx = this.ctx;
    const m = this.metrics();
    ctx.strokeStyle = "#cfd8e7";
    ctx.lineWidth = 5;
    for (const depth of [0.33, 0.7]) {
      const left = this.project(
        TILE_BOUNDS[0] - 2,
        lane.index + depth,
        state.cameraLane,
      );
      const right = this.project(
        TILE_BOUNDS[1] + 2,
        lane.index + depth,
        state.cameraLane,
      );
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#765542";
    ctx.lineWidth = 4;
    for (let x = TILE_BOUNDS[0] - 1; x <= TILE_BOUNDS[1] + 1; x += 0.75) {
      const near = this.project(x, lane.index + 0.26, state.cameraLane);
      const far = this.project(x + 0.18, lane.index + 0.76, state.cameraLane);
      ctx.beginPath();
      ctx.moveTo(near.x, near.y);
      ctx.lineTo(far.x, far.y);
      ctx.stroke();
    }
  }

  drawRiver(lane, state) {
    const ctx = this.ctx;
    const m = this.metrics();
    const left = this.project(
      TILE_BOUNDS[0] - 2,
      lane.index + 0.54,
      state.cameraLane,
    );
    const right = this.project(
      TILE_BOUNDS[1] + 2,
      lane.index + 0.54,
      state.cameraLane,
    );
    ctx.strokeStyle = "rgba(219, 250, 255, .45)";
    ctx.lineWidth = 3;
    ctx.setLineDash([m.tileW * 0.55, m.tileW * 0.3]);
    ctx.lineDashOffset = -(state.elapsed * 24) % (m.tileW * 0.85);
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawAtlas(image, quadrant, x, y, width, height, flip = false) {
    if (!image.complete || !image.naturalWidth) return;
    const sw = image.naturalWidth / 2;
    const sh = image.naturalHeight / 2;
    const sx = quadrant[0] * sw;
    const sy = quadrant[1] * sh;
    const ctx = this.ctx;
    ctx.save();
    if (flip) {
      ctx.translate(x, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, sx, sy, sw, sh, -width / 2, y - height, width, height);
    } else {
      ctx.drawImage(
        image,
        sx,
        sy,
        sw,
        sh,
        x - width / 2,
        y - height,
        width,
        height,
      );
    }
    ctx.restore();
  }

  drawShadow(x, y, width, alpha = 0.25) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = `rgba(4, 13, 29, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x + width * 0.08, y + 3, width * 0.42, width * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBlocker(x, lane, state, index) {
    const p = this.project(x, lane.index + 0.52, state.cameraLane);
    const m = this.metrics();
    const quadrants = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ];
    const quadrant = quadrants[(lane.index + index) % quadrants.length];
    const size = m.tileW * (quadrant[0] ? 1.05 : 1.22);
    this.drawShadow(p.x, p.y, size);
    this.drawAtlas(this.images.props, quadrant, p.x, p.y + 8, size, size * 1.16);
  }

  drawSafeDecor(lane, state) {
    if (lane.type !== "safe") return;
    const m = this.metrics();
    const leftSide = lane.index % 2 === 0;
    const x = leftSide ? TILE_BOUNDS[0] - 0.75 : TILE_BOUNDS[1] + 0.75;
    const p = this.project(x, lane.index + 0.52, state.cameraLane);
    const quadrant = lane.index % 3 === 0 ? [0, 1] : [1, 1];
    const size = m.tileW * 0.92;
    this.drawShadow(p.x, p.y, size, 0.2);
    this.drawAtlas(this.images.props, quadrant, p.x, p.y + 8, size, size * 1.12);
  }

  drawPickup(pickup, lane, state) {
    if (pickup.collected) return;
    const p = this.project(pickup.x, lane.index + 0.52, state.cameraLane);
    const m = this.metrics();
    const bob = state.settings.reducedMotion
      ? 0
      : Math.sin(state.elapsed * 4 + pickup.id) * 5;
    this.drawShadow(p.x, p.y, m.tileW * 0.65, 0.2);
    this.drawAtlas(
      this.images.hazards,
      [0, 1],
      p.x,
      p.y - bob,
      m.tileW * 0.72,
      m.laneH * 0.78,
    );
  }

  drawEntity(entity, lane, state) {
    if (entity.type === "train" && !entity.active) return;
    const p = this.project(entity.x, lane.index + 0.55, state.cameraLane);
    const m = this.metrics();
    if (entity.type === "log") {
      const width = m.tileW * entity.width * 0.84;
      this.drawAtlas(
        this.images.hazards,
        [1, 0],
        p.x,
        p.y + 10,
        width,
        m.laneH * 0.92,
        entity.speed < 0,
      );
      return;
    }
    if (entity.type === "train") {
      const width = m.tileW * 5.2;
      this.drawShadow(p.x, p.y, width, 0.34);
      this.drawAtlas(
        this.images.hazards,
        [0, 0],
        p.x,
        p.y + 16,
        width,
        m.laneH * 2.15,
        entity.speed < 0,
      );
      return;
    }
    const quadrant = VEHICLE_SPRITES[entity.type] || [0, 0];
    const width = m.tileW * entity.width * 1.28;
    this.drawShadow(p.x, p.y, width);
    this.drawAtlas(
      this.images.vehicles,
      quadrant,
      p.x,
      p.y + 12,
      width,
      m.laneH * 1.42,
      entity.speed < 0,
    );
  }

  drawWarning(lane, state) {
    if (!lane.warning) return;
    const p = this.project(TILE_BOUNDS[1] - 0.4, lane.index + 0.52, state.cameraLane);
    const m = this.metrics();
    const pulse = state.settings.reducedMotion
      ? 1
      : Math.sin(state.elapsed * 22) > 0
        ? 1
        : 0.55;
    this.ctx.globalAlpha = pulse;
    this.drawAtlas(
      this.images.hazards,
      [1, 1],
      p.x,
      p.y + 5,
      m.tileW * 1.15,
      m.laneH * 1.8,
    );
    this.ctx.globalAlpha = 1;
  }

  drawPlayer(state) {
    const player = state.player;
    const p = this.project(player.visualX, player.visualLane + 0.52, state.cameraLane);
    const m = this.metrics();
    const progress = player.moving ? player.moveElapsed / 0.14 : 0;
    const hop = player.moving && !state.settings.reducedMotion
      ? Math.sin(Math.min(1, progress) * Math.PI) * m.laneH * 0.3
      : 0;
    const quadrant =
      player.facing === "left"
        ? [0, 1]
        : player.facing === "right"
          ? [1, 1]
          : player.moving
            ? [1, 0]
            : [0, 0];
    const width = m.tileW * 1.08;
    this.drawShadow(p.x, p.y, width, 0.3 - hop / 500);
    this.drawAtlas(
      this.images.fox,
      quadrant,
      p.x,
      p.y - hop + 12,
      width,
      m.laneH * 1.55,
    );
  }

  render(state) {
    this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#08172b";
    ctx.fillRect(0, 0, this.width, this.height);

    const laneStart = Math.floor(state.cameraLane) - 2;
    const laneEnd = laneStart + Math.ceil(this.height / this.metrics().laneH) + 5;
    for (let index = laneEnd; index >= laneStart; index -= 1) {
      const lane = getLane(state, index);
      if (lane) this.drawLane(lane, state);
    }
    for (let index = laneEnd; index >= laneStart; index -= 1) {
      const lane = getLane(state, index);
      if (!lane) continue;
      this.drawSafeDecor(lane, state);
      lane.blockers.forEach((x, blockerIndex) =>
        this.drawBlocker(x, lane, state, blockerIndex),
      );
      lane.pickups.forEach((pickup) => this.drawPickup(pickup, lane, state));
      lane.entities.forEach((entity) => this.drawEntity(entity, lane, state));
      this.drawWarning(lane, state);
    }
    this.drawPlayer(state);

    const vignette = ctx.createLinearGradient(0, 0, 0, this.height);
    vignette.addColorStop(0, "rgba(5, 14, 30, .28)");
    vignette.addColorStop(0.3, "rgba(5, 14, 30, 0)");
    vignette.addColorStop(1, "rgba(5, 14, 30, .18)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
