import test from "node:test";
import assert from "node:assert/strict";
import {
  HOP_DURATION,
  beginMove,
  collectPickups,
  createGame,
  createRng,
  ensureWorld,
  findCarrier,
  getLane,
  killPlayer,
  overlaps,
  pruneWorld,
  queueMove,
  resetRun,
  stepGame,
  transition,
  updateEntities,
  updatePlayer,
} from "../src/game/core.js";

test("seeded random number generator is repeatable", () => {
  const first = createRng(42);
  const second = createRng(42);
  assert.deepEqual(
    Array.from({ length: 20 }, first),
    Array.from({ length: 20 }, second),
  );
});

test("game creates tutorial lanes and keeps a central route clear", () => {
  const state = createGame(7);
  assert.equal(getLane(state, 0).type, "safe");
  assert.equal(getLane(state, 2).type, "road");
  assert.equal(getLane(state, 5).type, "river");
  assert.equal(getLane(state, 8).type, "track");
  for (const lane of state.world.lanes) {
    assert.equal(lane.blockers.includes(0), false);
  }
});

test("generated safe lanes keep the center route clear across seeds", () => {
  for (let seed = 0; seed < 100; seed += 1) {
    const state = createGame(seed);
    ensureWorld(state, 120);
    for (const lane of state.world.lanes) {
      assert.equal(lane.blockers.includes(0), false);
    }
  }
});

test("only allowed mode transitions are accepted", () => {
  const state = createGame(8);
  assert.equal(transition(state, "dead"), false);
  assert.equal(transition(state, "playing"), true);
  assert.equal(transition(state, "menu"), false);
  assert.equal(transition(state, "paused"), true);
  assert.equal(transition(state, "menu"), true);
});

test("a hop lands exactly at the target tile", () => {
  const state = createGame(9);
  state.mode = "playing";
  assert.equal(beginMove(state, { dx: 1, dLane: 0 }), true);
  updatePlayer(state, HOP_DURATION);
  assert.equal(state.player.x, 1);
  assert.equal(state.player.lane, 0);
  assert.equal(state.player.visualX, 1);
  assert.equal(state.player.moving, false);
});

test("input queue is bounded", () => {
  const state = createGame(10);
  state.mode = "playing";
  assert.equal(queueMove(state, 0, 1), true);
  assert.equal(queueMove(state, 1, 0), true);
  assert.equal(queueMove(state, 1, 0), false);
  assert.equal(state.inputQueue.length, 2);
});

test("score never decreases when moving backward", () => {
  const state = createGame(11);
  state.mode = "playing";
  state.player.lane = 4;
  state.player.visualLane = 4;
  stepGame(state, 0);
  assert.equal(state.score, 4);
  state.player.lane = 3;
  state.player.visualLane = 3;
  stepGame(state, 0);
  assert.equal(state.score, 4);
});

test("logical overlap excludes separated bodies", () => {
  assert.equal(overlaps(0, { x: 0, width: 1 }), true);
  assert.equal(overlaps(0, { x: 0.9, width: 1 }), false);
});

test("a river carrier is detected by logical bounds", () => {
  const state = createGame(12);
  state.player.lane = 5;
  const river = getLane(state, 5);
  river.entities[0].x = 0;
  state.player.x = 0;
  assert.equal(findCarrier(state)?.id, river.entities[0].id);
});

test("landing on a winter star collects it once", () => {
  const state = createGame(121);
  state.mode = "playing";
  state.player.lane = 3;
  state.player.visualLane = 3;
  const lane = getLane(state, 3);
  lane.pickups = [{ id: 999, x: 0, collected: false }];

  assert.equal(collectPickups(state, true), true);
  assert.equal(state.coins, 1);
  assert.equal(collectPickups(state, true), false);
  assert.equal(state.coins, 1);
});

test("death records the reason and preserves the best score", () => {
  const state = createGame(13);
  state.mode = "playing";
  state.score = 17;
  state.bestScore = 12;
  killPlayer(state, "Traffic collision");
  assert.equal(state.mode, "dead");
  assert.equal(state.bestScore, 17);
  assert.equal(state.newBest, true);
  assert.equal(state.deathReason, "Traffic collision");
});

test("a fatal landing records the reached lane as the best score", () => {
  const state = createGame(131);
  state.mode = "playing";
  state.bestScore = 1;
  state.player.lane = 2;
  state.player.visualLane = 2;
  getLane(state, 2).entities[0].x = 0;

  stepGame(state, 0);

  assert.equal(state.mode, "dead");
  assert.equal(state.score, 2);
  assert.equal(state.bestScore, 2);
  assert.equal(state.newBest, true);
});

test("landing in a river without a carrier causes death", () => {
  const state = createGame(132);
  state.mode = "playing";
  const river = getLane(state, 5);
  river.entities.forEach((entity) => {
    entity.x = 6;
    entity.speed = 0;
  });
  state.player.lane = 4;
  state.player.visualLane = 4;
  beginMove(state, { dx: 0, dLane: 1 });

  stepGame(state, HOP_DURATION);

  assert.equal(state.mode, "dead");
  assert.equal(state.deathReason, "Icy water");
});

test("a carrier moving beyond the bank causes death", () => {
  const state = createGame(133);
  state.mode = "playing";
  const river = getLane(state, 5);
  const carrier = river.entities[0];
  carrier.x = 7.4;
  carrier.speed = 1;
  state.player.lane = 5;
  state.player.visualLane = 5;
  state.player.x = 7.4;
  state.player.visualX = 7.4;
  state.player.carrierId = carrier.id;

  stepGame(state, 0.2);

  assert.equal(state.mode, "dead");
  assert.equal(state.deathReason, "Carried beyond the bank");
});

test("an active train collision causes death", () => {
  const state = createGame(134);
  state.mode = "playing";
  const track = getLane(state, 8);
  track.phase = 7.6818;
  state.player.lane = 8;
  state.player.visualLane = 8;

  stepGame(state, 0);

  assert.equal(state.mode, "dead");
  assert.equal(state.deathReason, "Train collision");
});

test("train warning ends before the train becomes active", () => {
  const state = createGame(135);
  const track = getLane(state, 8);
  track.phase = 4.9;

  updateEntities(state, 1.5);
  assert.equal(track.warning, true);
  assert.equal(track.entities[0].active, false);

  updateEntities(state, 0.2);
  assert.equal(track.warning, false);
  assert.equal(track.entities[0].active, true);
});

test("falling behind the camera causes death", () => {
  const state = createGame(136);
  state.mode = "playing";
  state.cameraLane = 6;

  stepGame(state, 0);

  assert.equal(state.mode, "dead");
  assert.equal(state.deathReason, "Left behind");
});

test("old lane chunks are pruned during long runs", () => {
  const state = createGame(137);
  state.player.lane = 500;
  state.player.visualLane = 500;
  ensureWorld(state, 32);
  pruneWorld(state);

  assert.equal(state.world.minLane, 488);
  assert.ok(state.world.lanes.length <= 45);
  assert.equal(getLane(state, 487), undefined);
  assert.ok(getLane(state, 500));
});

test("reset starts a fresh run while preserving settings and best score", () => {
  const state = createGame(14);
  state.bestScore = 22;
  state.settings.muted = true;
  resetRun(state, 15);
  assert.equal(state.mode, "playing");
  assert.equal(state.score, 0);
  assert.equal(state.bestScore, 22);
  assert.equal(state.settings.muted, true);
});

test("the same seed produces the same lane model", () => {
  const first = createGame(91);
  const second = createGame(91);
  const simplify = (state) =>
    state.world.lanes.map((lane) => ({
      index: lane.index,
      type: lane.type,
      blockers: lane.blockers,
      entities: lane.entities.map((entity) => ({
        type: entity.type,
        x: entity.x,
        speed: entity.speed,
      })),
    }));
  assert.deepEqual(simplify(first), simplify(second));
});
