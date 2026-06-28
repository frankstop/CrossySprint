export const TILE_BOUNDS = Object.freeze([-7, 7]);
export const HOP_DURATION = 0.14;
export const FIXED_STEP = 1 / 60;

export const MODE_TRANSITIONS = Object.freeze({
  menu: new Set(["playing"]),
  playing: new Set(["paused", "dead"]),
  paused: new Set(["playing", "menu"]),
  dead: new Set(["playing", "menu"]),
});

export function createRng(seed = Date.now()) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function transition(state, nextMode) {
  if (!MODE_TRANSITIONS[state.mode]?.has(nextMode)) return false;
  state.mode = nextMode;
  return true;
}

export function createGame(seed = Date.now()) {
  const state = {
    mode: "menu",
    seed,
    tick: 0,
    elapsed: 0,
    score: 0,
    bestScore: 0,
    coins: 0,
    newBest: false,
    deathReason: "",
    player: {
      x: 0,
      lane: 0,
      fromX: 0,
      fromLane: 0,
      targetX: 0,
      targetLane: 0,
      visualX: 0,
      visualLane: 0,
      moving: false,
      moveElapsed: 0,
      carrierId: null,
      facing: "up",
    },
    world: {
      lanes: [],
      minLane: -4,
      maxLane: -5,
      boundsX: [...TILE_BOUNDS],
      nextEntityId: 1,
    },
    inputQueue: [],
    cameraLane: -0.8,
    cameraTarget: -0.8,
    settings: {
      muted: false,
      reducedMotion: false,
      showTouchHints: true,
    },
  };
  state.rng = createRng(seed);
  ensureWorld(state, 36);
  return state;
}

export function resetRun(state, seed = state.seed) {
  const bestScore = state.bestScore;
  const settings = { ...state.settings };
  const next = createGame(seed);
  Object.assign(state, next);
  state.bestScore = bestScore;
  state.settings = settings;
  state.mode = "playing";
  return state;
}

export function queueMove(state, dx, dLane) {
  if (state.mode !== "playing") return false;
  if (state.inputQueue.length >= 2) return false;
  state.inputQueue.push({ dx, dLane });
  return true;
}

export function isBlocked(state, x, laneIndex) {
  const lane = getLane(state, laneIndex);
  return !lane || lane.blockers.includes(x);
}

export function beginMove(state, move) {
  const player = state.player;
  const targetX = player.x + move.dx;
  const targetLane = player.lane + move.dLane;
  if (targetX < TILE_BOUNDS[0] || targetX > TILE_BOUNDS[1]) return false;
  if (targetLane < state.world.minLane) return false;
  if (isBlocked(state, targetX, targetLane)) return false;

  player.fromX = player.x;
  player.fromLane = player.lane;
  player.targetX = targetX;
  player.targetLane = targetLane;
  player.moveElapsed = 0;
  player.moving = true;
  player.carrierId = null;
  if (move.dx < 0) player.facing = "left";
  else if (move.dx > 0) player.facing = "right";
  else player.facing = "up";
  return true;
}

function easeHop(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function updatePlayer(state, dt) {
  const player = state.player;
  if (!player.moving && state.inputQueue.length) {
    beginMove(state, state.inputQueue.shift());
  }
  if (!player.moving) {
    player.visualX = player.x;
    player.visualLane = player.lane;
    return false;
  }

  player.moveElapsed += dt;
  const progress = Math.min(1, player.moveElapsed / HOP_DURATION);
  const eased = easeHop(progress);
  player.visualX = player.fromX + (player.targetX - player.fromX) * eased;
  player.visualLane =
    player.fromLane + (player.targetLane - player.fromLane) * eased;

  if (progress < 1) return false;
  player.x = player.targetX;
  player.lane = player.targetLane;
  player.visualX = player.x;
  player.visualLane = player.lane;
  player.moving = false;
  player.moveElapsed = 0;
  return true;
}

export function getLane(state, index) {
  return state.world.lanes.find((lane) => lane.index === index);
}

function choice(rng, values) {
  return values[Math.floor(rng() * values.length)];
}

function difficultyFor(index) {
  if (index <= 10) return { speed: 1.4, spacing: 5.8 };
  if (index <= 30) return { speed: 1.8, spacing: 5.1 };
  if (index <= 60) return { speed: 2.2, spacing: 4.6 };
  return { speed: 2.55, spacing: 4.2 };
}

function laneTypeFor(state, index) {
  const tutorial = [
    "safe",
    "safe",
    "road",
    "safe",
    "road",
    "river",
    "river",
    "safe",
    "track",
    "safe",
  ];
  if (index >= 0 && index < tutorial.length) return tutorial[index];
  const previous = getLane(state, index - 1)?.type;
  const roll = state.rng();
  if (previous !== "safe" && roll < 0.28) return "safe";
  if (roll < 0.56) return "road";
  if (roll < 0.78) return "river";
  if (roll < 0.9) return "track";
  return "safe";
}

function buildEntities(state, lane) {
  const difficulty = difficultyFor(Math.max(0, lane.index));
  if (lane.type === "road") {
    const direction = state.rng() > 0.5 ? 1 : -1;
    const count = lane.index < 12 ? 2 : 3;
    for (let i = 0; i < count; i += 1) {
      const type = choice(state.rng, ["car", "truck", "van", "snowplow"]);
      const widths = { car: 1.25, truck: 1.8, van: 1.65, snowplow: 2.05 };
      lane.entities.push({
        id: state.world.nextEntityId++,
        type,
        x: -10 + i * difficulty.spacing + state.rng() * 1.5,
        width: widths[type],
        speed: difficulty.speed * direction * (0.86 + state.rng() * 0.3),
        lethal: true,
      });
    }
  }
  if (lane.type === "river") {
    const direction = state.rng() > 0.5 ? 1 : -1;
    for (let i = 0; i < 4; i += 1) {
      lane.entities.push({
        id: state.world.nextEntityId++,
        type: "log",
        x: -10 + i * 5.2 + state.rng(),
        width: 2.8,
        speed: (0.75 + state.rng() * 0.2) * direction,
        lethal: false,
        carrier: true,
      });
    }
  }
  if (lane.type === "track") {
    lane.phase = state.rng() * 3;
    lane.entities.push({
      id: state.world.nextEntityId++,
      type: "train",
      x: -15,
      width: 7,
      speed: 11,
      lethal: true,
      active: false,
    });
  }
}

export function createLane(state, index) {
  const type = index < 0 ? "safe" : laneTypeFor(state, index);
  const lane = {
    index,
    type,
    direction: state.rng() > 0.5 ? 1 : -1,
    blockers: [],
    pickups: [],
    entities: [],
    phase: 0,
    warning: false,
  };
  if (type === "safe" && index > 1) {
    const candidates = [-6, -5, -4, 4, 5, 6];
    const blockerCount = state.rng() > 0.45 ? 2 : 1;
    for (let i = 0; i < blockerCount; i += 1) {
      const candidate = choice(state.rng, candidates);
      if (!lane.blockers.includes(candidate)) lane.blockers.push(candidate);
    }
    if (state.rng() > 0.68) {
      lane.pickups.push({
        id: state.world.nextEntityId++,
        x: choice(state.rng, [-3, -2, -1, 0, 1, 2, 3]),
        collected: false,
      });
    }
  }
  buildEntities(state, lane);
  return lane;
}

export function ensureWorld(state, ahead = 30) {
  const desiredMax = Math.max(ahead, state.player.lane + ahead);
  for (
    let index = state.world.maxLane + 1;
    index <= desiredMax;
    index += 1
  ) {
    state.world.lanes.push(createLane(state, index));
    state.world.maxLane = index;
  }
}

export function pruneWorld(state, behind = 12) {
  const minimum = Math.floor(state.player.lane) - behind;
  if (minimum <= state.world.minLane) return;
  state.world.lanes = state.world.lanes.filter(
    (lane) => lane.index >= minimum,
  );
  state.world.minLane = minimum;
}

function wrapEntity(entity) {
  if (entity.x > 11) entity.x = -11 - entity.width;
  if (entity.x < -11 - entity.width) entity.x = 11;
}

export function updateEntities(state, dt) {
  for (const lane of state.world.lanes) {
    if (lane.type === "track") {
      lane.phase = (lane.phase + dt) % 8;
      lane.warning = lane.phase >= 4.9 && lane.phase < 6.5;
      const train = lane.entities[0];
      train.active = lane.phase >= 6.5;
      if (train.active) {
        train.x = -13 + (lane.phase - 6.5) * train.speed;
      } else {
        train.x = -15;
      }
      continue;
    }
    for (const entity of lane.entities) {
      entity.x += entity.speed * dt;
      wrapEntity(entity);
    }
  }
}

export function overlaps(playerX, entity) {
  const playerMin = playerX - 0.32;
  const playerMax = playerX + 0.32;
  const entityMin = entity.x - entity.width / 2;
  const entityMax = entity.x + entity.width / 2;
  return playerMax > entityMin && playerMin < entityMax;
}

export function findCarrier(state) {
  const lane = getLane(state, state.player.lane);
  if (!lane || lane.type !== "river") return null;
  return lane.entities.find(
    (entity) => entity.carrier && overlaps(state.player.x, entity),
  );
}

export function killPlayer(state, reason) {
  if (state.mode !== "playing") return;
  state.deathReason = reason;
  state.inputQueue.length = 0;
  state.newBest = state.score > state.bestScore;
  state.bestScore = Math.max(state.bestScore, state.score);
  transition(state, "dead");
}

export function resolveHazards(state, landed) {
  if (state.mode !== "playing" || state.player.moving) return;
  const lane = getLane(state, state.player.lane);
  if (!lane) {
    killPlayer(state, "Lost in the snow");
    return;
  }

  if (lane.type === "road") {
    if (lane.entities.some((entity) => overlaps(state.player.x, entity))) {
      killPlayer(state, "Traffic collision");
    }
  } else if (lane.type === "track") {
    const train = lane.entities[0];
    if (train.active && overlaps(state.player.x, train)) {
      killPlayer(state, "Train collision");
    }
  } else if (lane.type === "river") {
    const carrier = findCarrier(state);
    if (!carrier && landed) {
      killPlayer(state, "Icy water");
    } else if (carrier) {
      state.player.carrierId = carrier.id;
    }
  }
}

export function updateCarrier(state, dt) {
  const player = state.player;
  if (player.moving || !player.carrierId) return;
  const lane = getLane(state, player.lane);
  const carrier = lane?.entities.find(
    (entity) => entity.id === player.carrierId,
  );
  if (!carrier) {
    player.carrierId = null;
    return;
  }
  player.x += carrier.speed * dt;
  player.visualX = player.x;
  if (player.x < TILE_BOUNDS[0] - 0.5 || player.x > TILE_BOUNDS[1] + 0.5) {
    killPlayer(state, "Carried beyond the bank");
  }
}

export function updateScore(state) {
  if (state.player.lane > state.score) {
    state.score = state.player.lane;
    state.cameraTarget = Math.max(state.cameraTarget, state.score - 0.8);
  }
}

export function collectPickups(state, landed) {
  if (!landed || state.mode !== "playing") return false;
  const lane = getLane(state, state.player.lane);
  const pickup = lane?.pickups.find(
    (candidate) =>
      !candidate.collected && Math.abs(candidate.x - state.player.x) < 0.2,
  );
  if (!pickup) return false;
  pickup.collected = true;
  state.coins += 1;
  return true;
}

export function updateCamera(state, dt) {
  const rate = state.settings.reducedMotion ? 10 : 5.5;
  state.cameraLane +=
    (state.cameraTarget - state.cameraLane) * Math.min(1, dt * rate);
  if (state.player.lane < state.cameraLane - 5.1) {
    killPlayer(state, "Left behind");
  }
}

export function stepGame(state, dt = FIXED_STEP) {
  if (state.mode !== "playing") return state;
  state.tick += 1;
  state.elapsed += dt;
  const landed = updatePlayer(state, dt);
  updateEntities(state, dt);
  updateCarrier(state, dt);
  updateScore(state);
  collectPickups(state, landed);
  resolveHazards(state, landed);
  ensureWorld(state, 32);
  pruneWorld(state);
  updateCamera(state, dt);
  return state;
}
