(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 600;
  const REFLECTOR_RADIUS = 41;
  const REFLECTOR_DEPTH = 31;

  const LEVELS = [
    {
      name: "Sunlit Canopy",
      subtitle: "A warm glade, just waking up.",
      sky: ["#203e42", "#83a875"],
      ground: "#334e3e",
      accent: "#f4d988",
      beam: "rgba(255, 238, 172, 0.62)",
      night: false,
      sun: { x: 760, y: 142 },
      receivers: [
        { id: "sunwell", x: 490, y: 250, radius: 14, chargeRate: 28 },
        { id: "west-bloom", x: 276, y: 274, radius: 13, chargeRate: 25 },
        { id: "east-bloom", x: 818, y: 264, radius: 13, chargeRate: 25 },
      ],
      bumperWalls: [
        { type: "bumper", start: { x: 505.5, y: 301 }, end: { x: 550.5, y: 379 } },
        { type: "bumper", start: { x: 468, y: 264 }, end: { x: 494, y: 336 } },
        { type: "bumper", start: { x: 738, y: 292 }, end: { x: 785, y: 336 } },
      ],
      beamBlockers: [
        { type: "blocker", start: { x: 150, y: 254 }, end: { x: 216, y: 280 } },
        { type: "blocker", start: { x: 859, y: 286 }, end: { x: 919, y: 254 } },
      ],
      hazards: [],
      foliage: ["#54784c", "#405f46", "#71915a"],
    },
    {
      name: "Moonlit Glasshouse",
      subtitle: "A quiet greenhouse beneath the stars.",
      sky: ["#171e3c", "#465875"],
      ground: "#34434b",
      accent: "#c5e8e4",
      beam: "rgba(179, 226, 242, 0.62)",
      night: true,
      sun: { x: 752, y: 135 },
      receivers: [
        { id: "moonwell", x: 490, y: 250, radius: 14, chargeRate: 28 },
        { id: "west-bloom", x: 276, y: 274, radius: 13, chargeRate: 25 },
        { id: "east-bloom", x: 818, y: 264, radius: 13, chargeRate: 25 },
      ],
      bumperWalls: [
        { type: "bumper", start: { x: 505.5, y: 301 }, end: { x: 550.5, y: 379 } },
        { type: "bumper", start: { x: 468, y: 264 }, end: { x: 494, y: 336 } },
        { type: "bumper", start: { x: 738, y: 292 }, end: { x: 785, y: 336 } },
      ],
      beamBlockers: [
        { type: "blocker", start: { x: 150, y: 254 }, end: { x: 216, y: 280 } },
        { type: "blocker", start: { x: 859, y: 286 }, end: { x: 919, y: 254 } },
      ],
      hazards: [
        { id: "knot-west", x: 500, y: 449, radius: 15, period: 14, activeDuration: 3, warningDuration: 3, phaseOffset: 11 },
        { id: "knot-east", x: 700, y: 449, radius: 15, period: 14, activeDuration: 3, warningDuration: 3, phaseOffset: 5 },
      ],
      foliage: ["#42625d", "#354b55", "#608078"],
    },
  ];

  const state = {
    running: false,
    elapsedTime: 0,
    deltaTime: 0,
    currentLevel: 0,
    gameOver: false,
    debugCollisions: false,
    receiverProgress: LEVELS.map((level) =>
      level.receivers.map((receiver) => ({
        id: receiver.id,
        charge: 0,
        activated: false,
        activatedAt: null,
      })),
    ),
    player: {
      x: 220,
      y: 438,
      width: 46,
      height: 48,
      velocityX: 0,
      velocityY: 0,
    },
    vehicle: {
      position: { x: 540, y: 449 },
      velocity: { x: 0, y: 0 },
      acceleration: { x: 0, y: 0 },
      throttleInput: 0,
      steeringInput: 0,
      rotation: 0,
      wheelRotation: 0,
      suspensionOffset: 0,
      suspensionVelocity: 0,
      movementBob: 0,
      reflectorRotation: 0.22,
      targetReflectorRotation: 0.22,
      reflectorLocked: false,
      reflectorPivot: { x: 13, y: -31 },
    },
  };

  const GAMEPLAY_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyR",
    "Space",
    "Digit1",
    "Digit2",
    "F3",
  ]);
  const TERRACE_BOUNDS = { left: 38, right: 922 };
  const SOLID_COLLIDERS = [
    { type: "circle", x: 364, y: 467, radius: 10, category: "rock" },
    { type: "rect", x: 310, y: 460, width: 24, height: 20, category: "rock" },
    { type: "circle", x: 841, y: 464, radius: 12, category: "rock" },
  ];
  const MAX_VEHICLE_SPEED = 148;

  class Input {
    constructor(canvas) {
      this.pressed = new Set();
      this.held = new Set();
      this.pointerPosition = null;
      this.onKeyDown = this.onKeyDown.bind(this);
      this.onKeyUp = this.onKeyUp.bind(this);
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("keyup", this.onKeyUp);
      canvas.addEventListener("pointermove", (event) => {
        const bounds = canvas.getBoundingClientRect();
        this.pointerPosition = {
          x: ((event.clientX - bounds.left) / bounds.width) * WIDTH,
          y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT,
        };
      });
      window.addEventListener("blur", () => {
        this.pressed.clear();
        this.held.clear();
      });
    }

    onKeyDown(event) {
      if (!GAMEPLAY_KEYS.has(event.code)) {
        return;
      }

      event.preventDefault();
      if (!this.held.has(event.code)) {
        this.pressed.add(event.code);
        this.held.add(event.code);
      }
    }

    onKeyUp(event) {
      this.held.delete(event.code);
    }

    consumePressed() {
      const pressed = this.pressed;
      this.pressed = new Set();
      return pressed;
    }

    isDown(code) {
      return this.held.has(code);
    }
  }

  class Player {
    constructor(playerState) {
      this.state = playerState;
    }

    getBounds() {
      return {
        x: this.state.x,
        y: this.state.y,
        width: this.state.width,
        height: this.state.height,
      };
    }
  }

  class Vehicle {
    constructor(vehicleState) {
      this.state = vehicleState;
    }

    getPivotPosition() {
      const { position, rotation, reflectorPivot } = this.state;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const bodyY = position.y + this.state.suspensionOffset + this.state.movementBob;
      return {
        x: position.x + reflectorPivot.x * cos - reflectorPivot.y * sin,
        y: bodyY + reflectorPivot.x * sin + reflectorPivot.y * cos,
      };
    }

    getReflectorAngle() {
      return this.state.rotation + this.state.reflectorRotation;
    }

    getReflectorPoint(localX, localY) {
      const pivot = this.getPivotPosition();
      const angle = this.getReflectorAngle();
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return {
        x: pivot.x + localX * cos - localY * sin,
        y: pivot.y + localX * sin + localY * cos,
      };
    }

    getReflectorSurface() {
      return {
        type: "parabola",
        origin: this.getPivotPosition(),
        angle: this.getReflectorAngle(),
        radius: REFLECTOR_RADIUS,
        depth: REFLECTOR_DEPTH,
      };
    }

    aimAt(pointerPosition) {
      if (this.state.reflectorLocked || !pointerPosition) {
        return;
      }

      const pivot = this.getPivotPosition();
      const pointerAngle = Math.atan2(pointerPosition.y - pivot.y, pointerPosition.x - pivot.x);
      const rawTargetAngle = pointerAngle + Math.PI / 2 - this.state.rotation;
      const targetAngle = Math.atan2(Math.sin(rawTargetAngle), Math.cos(rawTargetAngle));
      this.state.targetReflectorRotation = Math.max(-0.8, Math.min(0.8, targetAngle));
    }
  }

  class Physics {
    constructor(collision) {
      this.collision = collision;
    }

    update(player, deltaTime) {
      player.x += player.velocityX * deltaTime;
      player.y += player.velocityY * deltaTime;
    }

    updateVehicle(vehicle, input, deltaTime, colliders = SOLID_COLLIDERS) {
      const fixedStep = 1 / 120;
      const stepCount = Math.max(1, Math.ceil(deltaTime / fixedStep));
      const stepDuration = deltaTime / stepCount;
      const throttle =
        Number(input.isDown("KeyW") || input.isDown("ArrowUp")) -
        Number(input.isDown("KeyS") || input.isDown("ArrowDown"));
      const steering =
        Number(input.isDown("KeyD") || input.isDown("ArrowRight")) -
        Number(input.isDown("KeyA") || input.isDown("ArrowLeft"));

      let firstImpact = null;
      for (let step = 0; step < stepCount; step += 1) {
        const impact = this.stepVehicle(vehicle, throttle, steering, stepDuration, colliders);
        if (impact && (!firstImpact || impact.category === "hazard")) {
          firstImpact = impact;
        }
      }
      return firstImpact;
    }

    stepVehicle(vehicle, throttle, steering, deltaTime, colliders) {
      const model = vehicle.state;
      const { position, velocity, acceleration } = model;
      model.throttleInput += (throttle - model.throttleInput) * Math.min(1, deltaTime * 9);
      model.steeringInput += (steering - model.steeringInput) * Math.min(1, deltaTime * 11);

      acceleration.x = model.throttleInput * 420;
      acceleration.y = 0;
      velocity.x += acceleration.x * deltaTime;
      velocity.x *= Math.exp(-2.4 * deltaTime);
      velocity.x = Math.max(-MAX_VEHICLE_SPEED, Math.min(MAX_VEHICLE_SPEED, velocity.x));
      velocity.y += acceleration.y * deltaTime;

      const targetRotation = model.steeringInput * 0.16;
      model.rotation += (targetRotation - model.rotation) * Math.min(1, deltaTime * 7);

      const previousX = position.x;
      position.x += velocity.x * deltaTime;
      const impact = this.collision.detectVehicleImpact(vehicle, previousX, colliders);
      this.collision.resolveVehicleImpact(vehicle, impact);

      position.y += velocity.y * deltaTime;
      model.wheelRotation += (velocity.x / 14) * deltaTime;
      model.movementBob = Math.sin(model.wheelRotation * 2) * Math.min(Math.abs(velocity.x) / MAX_VEHICLE_SPEED, 1) * 0.55;

      const suspensionTarget =
        -Math.min(Math.abs(acceleration.x) * 0.0015, 0.65) -
        Math.min(Math.abs(velocity.x) * 0.002, 0.3);
      const suspensionAcceleration =
        (suspensionTarget - model.suspensionOffset) * 62 - model.suspensionVelocity * 13;
      model.suspensionVelocity += suspensionAcceleration * deltaTime;
      model.suspensionOffset += model.suspensionVelocity * deltaTime;

      model.reflectorRotation +=
        (model.targetReflectorRotation - model.reflectorRotation) * Math.min(1, deltaTime * 8);
      return impact;
    }
  }

  class Optics {
    constructor(collision) {
      this.collision = collision;
    }

    getScene(level, vehicle) {
      const source = level.sun;
      const surfaces = [
        vehicle.getReflectorSurface(),
        ...level.bumperWalls,
        ...level.beamBlockers,
        ...(level.extraReflectors ?? []),
      ];
      const vertex = vehicle.getReflectorPoint(0, REFLECTOR_DEPTH);
      const incoming = this.normalize(this.subtract(vertex, source));
      const trace = this.traceMultipleReflections(source, incoming, surfaces, 6, level.receivers);
      const receiverCharged = trace.receiverHits.length > 0;

      return {
        source,
        receivers: level.receivers,
        segments: trace.segments,
        reflections: trace.reflections,
        blockerImpacts: trace.blockerImpacts,
        receiverHits: trace.receiverHits,
        bumperBounces: trace.bumperBounces,
        receiverCharged,
        aligned: receiverCharged,
        beamColor: level.beam,
      };
    }

    traceMultipleReflections(origin, direction, surfaces, maxReflections = 6, receivers = []) {
      const segments = [];
      const reflections = [];
      const receiverHits = new Map();
      const blockerImpacts = [];
      let rayOrigin = origin;
      let rayDirection = this.normalize(direction);
      let bumperBounces = 0;

      for (let bounce = 0; bounce < maxReflections; bounce += 1) {
        let closestHit = null;
        surfaces.forEach((surface, surfaceIndex) => {
          const hit = this.intersectSurface(rayOrigin, rayDirection, surface);
          if (hit && (!closestHit || hit.distance < closestHit.distance)) {
            closestHit = { ...hit, surfaceIndex };
          }
        });

        const maxDistance = closestHit ? closestHit.distance : 1200;
        if (bumperBounces > 0) {
          receivers.forEach((receiver) => {
            if (receiverHits.has(receiver.id)) return;
            const hit = this.intersectReceiver(rayOrigin, rayDirection, maxDistance, receiver);
            if (hit) {
              receiverHits.set(receiver.id, {
                id: receiver.id,
                point: hit.point,
                bumperBounces,
              });
            }
          });
        }

        const segmentEnd = closestHit
          ? closestHit.point
          : this.add(rayOrigin, this.scale(rayDirection, maxDistance));
        segments.push({
          start: rayOrigin,
          end: segmentEnd,
          reflected: reflections.length > 0,
          bumperBounces,
        });

        if (!closestHit) {
          return {
            segments,
            reflections,
            direction: rayDirection,
            bumperBounces,
            receiverHits: Array.from(receiverHits.values()),
            blockerImpacts,
          };
        }

        const surface = surfaces[closestHit.surfaceIndex];
        if (surface.type === "blocker") {
          blockerImpacts.push({ point: closestHit.point, surfaceIndex: closestHit.surfaceIndex });
          return {
            segments,
            reflections,
            direction: rayDirection,
            bumperBounces,
            receiverHits: Array.from(receiverHits.values()),
            blockerImpacts,
          };
        }

        const outgoing = this.reflect(rayDirection, closestHit.normal);
        reflections.push({
          point: closestHit.point,
          normal: closestHit.normal,
          incoming: rayDirection,
          outgoing,
          surfaceIndex: closestHit.surfaceIndex,
          type: surface.type,
        });
        if (surface.type === "bumper") {
          bumperBounces += 1;
        }
        rayOrigin = this.add(closestHit.point, this.scale(outgoing, 0.01));
        rayDirection = outgoing;
      }

      if (bumperBounces > 0) {
        receivers.forEach((receiver) => {
          if (receiverHits.has(receiver.id)) return;
          const hit = this.intersectReceiver(rayOrigin, rayDirection, 1200, receiver);
          if (hit) {
            receiverHits.set(receiver.id, { id: receiver.id, point: hit.point, bumperBounces });
          }
        });
      }
      segments.push({
        start: rayOrigin,
        end: this.add(rayOrigin, this.scale(rayDirection, 1200)),
        reflected: reflections.length > 0,
        bumperBounces,
      });
      return {
        segments,
        reflections,
        direction: rayDirection,
        bumperBounces,
        receiverHits: Array.from(receiverHits.values()),
        blockerImpacts,
      };
    }

    intersectSurface(origin, direction, surface) {
      if (surface.type === "parabola") {
        return this.intersectParabola(origin, direction, surface);
      }
      if (surface.type === "bumper" || surface.type === "blocker") {
        return this.collision.raySegmentIntersection(origin, direction, surface);
      }
      return null;
    }

    intersectReceiver(origin, direction, maxDistance, receiver) {
      const toReceiver = this.subtract(receiver, origin);
      const projection = this.dot(toReceiver, direction);
      if (projection < 0 || projection > maxDistance) {
        return null;
      }
      const closestPoint = this.add(origin, this.scale(direction, projection));
      const perpendicularDistance = Math.hypot(receiver.x - closestPoint.x, receiver.y - closestPoint.y);
      if (perpendicularDistance > receiver.radius) {
        return null;
      }
      const entryDistance = Math.max(
        0,
        projection - Math.sqrt(receiver.radius * receiver.radius - perpendicularDistance * perpendicularDistance),
      );
      if (entryDistance > maxDistance) {
        return null;
      }
      return {
        distance: entryDistance,
        point: this.add(origin, this.scale(direction, entryDistance)),
      };
    }

    intersectParabola(origin, direction, surface) {
      const cos = Math.cos(surface.angle);
      const sin = Math.sin(surface.angle);
      const offsetX = origin.x - surface.origin.x;
      const offsetY = origin.y - surface.origin.y;
      const localOrigin = {
        x: offsetX * cos + offsetY * sin,
        y: -offsetX * sin + offsetY * cos,
      };
      const localDirection = {
        x: direction.x * cos + direction.y * sin,
        y: -direction.x * sin + direction.y * cos,
      };
      const curve = surface.depth / (surface.radius * surface.radius);
      const a = curve * localDirection.x * localDirection.x;
      const b = 2 * curve * localOrigin.x * localDirection.x + localDirection.y;
      const c = curve * localOrigin.x * localOrigin.x + localOrigin.y - surface.depth;
      let roots = [];

      if (Math.abs(a) < 1e-8) {
        if (Math.abs(b) < 1e-8) {
          return null;
        }
        roots = [-c / b];
      } else {
        const discriminant = b * b - 4 * a * c;
        if (discriminant < 0) {
          return null;
        }
        const root = Math.sqrt(discriminant);
        roots = [(-b - root) / (2 * a), (-b + root) / (2 * a)];
      }

      for (const distance of roots.filter((root) => root > 0.01).sort((first, second) => first - second)) {
        const localX = localOrigin.x + localDirection.x * distance;
        if (Math.abs(localX) > surface.radius) {
          continue;
        }
        const localY = localOrigin.y + localDirection.y * distance;
        const localNormal = this.normalize({ x: -2 * curve * localX, y: -1 });
        const normal = this.normalize({
          x: localNormal.x * cos - localNormal.y * sin,
          y: localNormal.x * sin + localNormal.y * cos,
        });
        return {
          distance,
          point: this.add(origin, this.scale(direction, distance)),
          normal,
        };
      }
      return null;
    }

    reflect(direction, normal) {
      const incoming = this.normalize(direction);
      const surfaceNormal = this.normalize(normal);
      return this.normalize(
        this.subtract(incoming, this.scale(surfaceNormal, 2 * this.dot(incoming, surfaceNormal))),
      );
    }

    normalize(vector) {
      const length = Math.hypot(vector.x, vector.y) || 1;
      return { x: vector.x / length, y: vector.y / length };
    }

    subtract(first, second) {
      return { x: first.x - second.x, y: first.y - second.y };
    }

    add(first, second) {
      return { x: first.x + second.x, y: first.y + second.y };
    }

    scale(vector, scalar) {
      return { x: vector.x * scalar, y: vector.y * scalar };
    }

    dot(first, second) {
      return first.x * second.x + first.y * second.y;
    }

    cross(first, second) {
      return first.x * second.y - first.y * second.x;
    }
  }

  class LevelManager {
    getLevel(index) {
      return LEVELS[index] ?? LEVELS[0];
    }

    selectLevel(index) {
      if (index >= 0 && index < LEVELS.length) {
        state.currentLevel = index;
      }
    }

    get currentLevel() {
      return this.getLevel(state.currentLevel);
    }
  }

  class HazardManager {
    constructor(levels) {
      this.levelTimes = levels.map(() => 0);
      this.runtime = levels.map((level) =>
        level.hazards.map(() => ({ state: "inactive", growth: 0.45, warningProgress: 0 })),
      );
    }

    update(levelIndex, deltaTime) {
      const level = LEVELS[levelIndex];
      this.levelTimes[levelIndex] += deltaTime;
      const elapsedTime = this.levelTimes[levelIndex];

      return level.hazards.map((hazard, index) => {
        const cycle = (elapsedTime + hazard.phaseOffset) % hazard.period;
        const warningStart = hazard.period - hazard.warningDuration;
        const status =
          cycle < hazard.activeDuration
            ? "active"
            : cycle >= warningStart
              ? "warning"
              : "inactive";
        const warningProgress =
          status === "warning" ? (cycle - warningStart) / hazard.warningDuration : 0;
        const runtime = this.runtime[levelIndex][index];
        const targetGrowth =
          status === "active"
            ? 1.08 + Math.sin(elapsedTime * 8 + index) * 0.07
            : status === "warning"
              ? 0.72 + warningProgress * 0.25
              : 0.45;
        runtime.state = status;
        runtime.warningProgress = warningProgress;
        runtime.growth += (targetGrowth - runtime.growth) * Math.min(1, deltaTime * 4);

        return {
          ...hazard,
          state: runtime.state,
          growth: runtime.growth,
          warningProgress: runtime.warningProgress,
          currentRadius: hazard.radius * runtime.growth,
        };
      });
    }

    reset() {
      this.levelTimes.fill(0);
      this.runtime.forEach((hazards) => {
        hazards.forEach((hazard) => {
          hazard.state = "inactive";
          hazard.growth = 0.45;
          hazard.warningProgress = 0;
        });
      });
    }
  }

  class ReceiverManager {
    update(levelIndex, receivers, opticalScene, deltaTime) {
      const hitNodes = new Set(
        opticalScene.receiverHits
          .filter((hit) => hit.bumperBounces > 0)
          .map((hit) => hit.id),
      );
      const progress = state.receiverProgress[levelIndex];

      progress.forEach((node) => {
        if (node.activated || !hitNodes.has(node.id)) {
          return;
        }
        const receiver = receivers.find((candidate) => candidate.id === node.id);
        if (!receiver) {
          throw new Error(`Receiver progress references unknown receiver "${node.id}".`);
        }
        node.charge = Math.min(100, node.charge + receiver.chargeRate * deltaTime);
        node.activated = node.charge >= 100;
        if (node.activated) {
          node.activatedAt = state.elapsedTime;
        }
      });
    }

    reset() {
      state.receiverProgress.forEach((level) => {
        level.forEach((node) => {
          node.charge = 0;
          node.activated = false;
          node.activatedAt = null;
        });
      });
    }
  }

  class Collision {
    overlaps(first, second) {
      return (
        first.x < second.x + second.width &&
        first.x + first.width > second.x &&
        first.y < second.y + second.height &&
        first.y + first.height > second.y
      );
    }

    circlesOverlap(first, second) {
      const dx = first.x - second.x;
      const dy = first.y - second.y;
      const radius = first.radius + second.radius;
      return dx * dx + dy * dy <= radius * radius;
    }

    circleIntersectsRectangle(circle, rectangle) {
      const closestX = Math.max(rectangle.x, Math.min(circle.x, rectangle.x + rectangle.width));
      const closestY = Math.max(rectangle.y, Math.min(circle.y, rectangle.y + rectangle.height));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    }

    raySegmentIntersection(origin, direction, segment) {
      const wallDirection = { x: segment.end.x - segment.start.x, y: segment.end.y - segment.start.y };
      const offset = { x: segment.start.x - origin.x, y: segment.start.y - origin.y };
      const cross = direction.x * wallDirection.y - direction.y * wallDirection.x;
      if (Math.abs(cross) < 1e-8) {
        return null;
      }

      const distance = (offset.x * wallDirection.y - offset.y * wallDirection.x) / cross;
      const wallPosition = (offset.x * direction.y - offset.y * direction.x) / cross;
      if (distance <= 0.01 || wallPosition < 0 || wallPosition > 1) {
        return null;
      }
      const length = Math.hypot(wallDirection.x, wallDirection.y) || 1;
      return {
        distance,
        point: { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance },
        normal: { x: -wallDirection.y / length, y: wallDirection.x / length },
      };
    }

    getVehicleBounds(vehicle, position = vehicle.state.position) {
      const { rotation } = vehicle.state;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const corners = [
        { x: -62, y: -17 },
        { x: 62, y: -17 },
        { x: -62, y: 32 },
        { x: 62, y: 32 },
      ];
      const worldCorners = corners.map((corner) => ({
        x: position.x + corner.x * cos - corner.y * sin,
        y: position.y + corner.x * sin + corner.y * cos,
      }));
      const xs = worldCorners.map((corner) => corner.x);
      const ys = worldCorners.map((corner) => corner.y);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      return { x: left, y: top, width: right - left, height: bottom - top };
    }

    detectVehicleImpact(vehicle, previousX, colliders) {
      const model = vehicle.state;
      const previousBounds = this.getVehicleBounds(vehicle, { ...model.position, x: previousX });
      const bounds = this.getVehicleBounds(vehicle);
      const direction = Math.sign(model.position.x - previousX);
      const sweptTop = Math.min(previousBounds.y, bounds.y);
      const sweptBottom = Math.max(previousBounds.y + previousBounds.height, bounds.y + bounds.height);

      for (const collider of colliders) {
        if (
          collider.category === "hazard" &&
          collider.type === "circle" &&
          this.circleIntersectsRectangle(collider, bounds)
        ) {
          return {
            category: collider.category,
            collider,
            positionX: previousX,
            direction,
            impactSpeed: Math.abs(model.velocity.x),
          };
        }
      }

      if (direction !== 0) {
        for (const collider of colliders) {
          if (collider.type === "circle") {
            const verticalGap = Math.max(sweptTop - collider.y, 0, collider.y - sweptBottom);
            if (verticalGap > collider.radius) continue;

            const halfWidth = Math.max(previousBounds.width, bounds.width) / 2;
            const horizontalReach = halfWidth + Math.sqrt(collider.radius ** 2 - verticalGap ** 2);
            const contactX = collider.x - direction * horizontalReach;
            const crossed = direction > 0
              ? previousX <= contactX && model.position.x >= contactX
              : previousX >= contactX && model.position.x <= contactX;
            if (crossed) {
              return {
                category: collider.category,
                collider,
                positionX: contactX,
                direction,
                impactSpeed: Math.abs(model.velocity.x),
              };
            }
            continue;
          }

          const overlapsVertically =
            sweptBottom > collider.y && sweptTop < collider.y + collider.height;
          const crossed =
            overlapsVertically &&
            ((direction > 0 &&
              previousBounds.x + previousBounds.width <= collider.x &&
              bounds.x + bounds.width >= collider.x) ||
              (direction < 0 &&
                previousBounds.x >= collider.x + collider.width &&
                bounds.x <= collider.x + collider.width));
          if (crossed) {
            if (direction > 0) {
              return {
                category: collider.category,
                collider,
                positionX: model.position.x + collider.x - (bounds.x + bounds.width),
                direction,
                impactSpeed: Math.abs(model.velocity.x),
              };
            }
            return {
              category: collider.category,
              collider,
              positionX: model.position.x + collider.x + collider.width - bounds.x,
              direction,
              impactSpeed: Math.abs(model.velocity.x),
            };
          }
        }
      }

      if (bounds.x < TERRACE_BOUNDS.left) {
        if (direction < 0) {
          return {
            category: "boundary",
            positionX: model.position.x + TERRACE_BOUNDS.left - bounds.x,
            direction,
            impactSpeed: Math.abs(model.velocity.x),
          };
        }
      } else if (bounds.x + bounds.width > TERRACE_BOUNDS.right) {
        if (direction > 0) {
          return {
            category: "boundary",
            positionX: model.position.x - (bounds.x + bounds.width - TERRACE_BOUNDS.right),
            direction,
            impactSpeed: Math.abs(model.velocity.x),
          };
        }
      }

      return null;
    }

    resolveVehicleImpact(vehicle, impact) {
      if (!impact) {
        return;
      }
      vehicle.state.position.x = impact.positionX;
      vehicle.state.velocity.x = 0;
      if (impact.impactSpeed > 12) {
        vehicle.state.suspensionVelocity += Math.min(impact.impactSpeed * 0.035, 4);
      }
      return impact;
    }
  }

  class Renderer {
    constructor(context) {
      this.context = context;
    }

    render(level, player, vehicle, scene, elapsedTime, receiverProgress, hazards, debugData) {
      const context = this.context;
      const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
      sky.addColorStop(0, level.sky[0]);
      sky.addColorStop(1, level.sky[1]);

      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = sky;
      context.fillRect(0, 0, WIDTH, HEIGHT);
      this.drawAtmosphere(level, elapsedTime);
      this.drawHills(level);
      this.drawSun(scene.source, level.accent, level.night);
      this.drawDistantGarden(level, elapsedTime);
      this.drawTerraces(level);
      this.drawBonsai(level, { x: 181, y: 359, scale: 0.83, lean: -1 });
      this.drawBonsai(level, { x: 790, y: 351, scale: 0.98, lean: 1 });
      this.drawBonsai(level, { x: 504, y: 411, scale: 0.63, lean: -1 });
      this.drawGardenDetails(level, elapsedTime);
      this.drawBranchKnots(hazards, elapsedTime, level.accent);
      this.drawBumperWalls(level, elapsedTime, level.accent);
      this.drawBeamBlockers(level);
      this.drawBeam(scene);
      this.drawWallImpacts(scene, elapsedTime, level.accent);
      this.drawReceivers(level.receivers, receiverProgress, scene, elapsedTime, level.accent);
      this.drawVehicle(vehicle, level);
      this.drawPlayer(player);
      this.drawFireflies(level, elapsedTime);
      if (debugData) {
        this.drawCollisionDebug(debugData, level);
      }
    }

    drawAtmosphere(level, elapsedTime) {
      const context = this.context;
      const glow = context.createRadialGradient(478, 210, 24, 478, 210, 460);
      glow.addColorStop(0, level.night ? "rgba(149, 196, 209, 0.11)" : "rgba(245, 228, 163, 0.13)");
      glow.addColorStop(1, "rgba(10, 22, 30, 0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, WIDTH, HEIGHT);

      if (level.night) {
        context.save();
        context.fillStyle = "rgba(225, 238, 223, 0.72)";
        for (let index = 0; index < 38; index += 1) {
          const x = (index * 173 + 31) % WIDTH;
          const y = 28 + ((index * 83) % 230);
          const twinkle = 0.45 + Math.sin(elapsedTime * 1.4 + index) * 0.2;
          context.globalAlpha = twinkle;
          context.beginPath();
          context.arc(x, y, index % 7 === 0 ? 1.5 : 0.8, 0, Math.PI * 2);
          context.fill();
        }
        context.restore();
      } else {
        context.save();
        context.strokeStyle = "rgba(255, 237, 177, 0.055)";
        context.lineWidth = 28;
        for (let index = 0; index < 5; index += 1) {
          const sway = Math.sin(elapsedTime * 0.16 + index) * 11;
          context.beginPath();
          context.moveTo(716 + index * 30, 110);
          context.lineTo(450 + index * 69 + sway, 458);
          context.stroke();
        }
        context.restore();
      }
    }

    drawHills(level) {
      const context = this.context;
      context.fillStyle = level.night ? "rgba(35, 54, 72, 0.74)" : "rgba(64, 101, 82, 0.62)";
      context.beginPath();
      context.moveTo(0, 315);
      context.bezierCurveTo(150, 236, 218, 278, 356, 300);
      context.bezierCurveTo(507, 320, 572, 240, 731, 278);
      context.bezierCurveTo(824, 301, 886, 258, 960, 274);
      context.lineTo(960, 430);
      context.lineTo(0, 430);
      context.closePath();
      context.fill();

      context.fillStyle = level.night ? "rgba(31, 52, 65, 0.64)" : "rgba(48, 82, 68, 0.52)";
      context.beginPath();
      context.moveTo(0, 345);
      context.bezierCurveTo(131, 299, 227, 331, 359, 326);
      context.bezierCurveTo(537, 319, 623, 292, 779, 333);
      context.bezierCurveTo(862, 354, 919, 322, 960, 329);
      context.lineTo(960, 454);
      context.lineTo(0, 454);
      context.closePath();
      context.fill();
    }

    drawSun(source, color, isMoon) {
      const context = this.context;
      context.save();
      context.shadowColor = color;
      context.shadowBlur = isMoon ? 38 : 54;
      context.fillStyle = isMoon ? "rgba(220, 240, 225, 0.95)" : color;
      context.beginPath();
      context.arc(source.x, source.y, isMoon ? 22 : 29, 0, Math.PI * 2);
      context.fill();
      if (isMoon) {
        context.shadowBlur = 0;
        context.fillStyle = "#303f5a";
        context.beginPath();
        context.arc(source.x + 10, source.y - 7, 20, 0, Math.PI * 2);
        context.fill();
      } else {
        context.globalAlpha = 0.22;
        context.strokeStyle = color;
        context.lineWidth = 1;
        context.beginPath();
        context.arc(source.x, source.y, 42, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }

    drawDistantGarden(level, elapsedTime) {
      const context = this.context;
      context.save();
      context.strokeStyle = level.night ? "rgba(24, 39, 43, 0.86)" : "rgba(40, 62, 46, 0.82)";
      context.lineWidth = 13;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(0, 222);
      context.bezierCurveTo(112, 172, 135, 203, 202, 177);
      context.moveTo(960, 211);
      context.bezierCurveTo(858, 174, 837, 205, 775, 176);
      context.stroke();
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(116, 196);
      context.lineTo(87, 161);
      context.moveTo(165, 190);
      context.lineTo(197, 149);
      context.moveTo(850, 195);
      context.lineTo(824, 153);
      context.moveTo(808, 190);
      context.lineTo(785, 160);
      context.stroke();
      context.restore();

      for (let index = 0; index < 8; index += 1) {
        const x = 70 + index * 116;
        const y = 323 + Math.sin(index * 2.4) * 15;
        const radius = 31 + (index % 3) * 8;
        context.fillStyle = level.foliage[(index + 1) % level.foliage.length];
        context.beginPath();
        context.ellipse(x, y, radius, radius * 0.57, 0, 0, Math.PI * 2);
        context.fill();
      }

      const glintX = 134 + ((elapsedTime * 9) % 700);
      const glintY = 244 + Math.sin(elapsedTime * 0.55) * 21;
      const glint = context.createRadialGradient(glintX, glintY, 1, glintX, glintY, 38);
      glint.addColorStop(0, level.night ? "rgba(188, 231, 234, 0.2)" : "rgba(255, 237, 174, 0.22)");
      glint.addColorStop(1, "rgba(255, 255, 220, 0)");
      context.fillStyle = glint;
      context.fillRect(glintX - 40, glintY - 40, 80, 80);
    }

    drawBumperWalls(level, elapsedTime, accent) {
      const context = this.context;
      level.bumperWalls.forEach((wall, index) => {
        const gradient = context.createLinearGradient(wall.start.x, wall.start.y, wall.end.x, wall.end.y);
        gradient.addColorStop(0, "#78847a");
        gradient.addColorStop(0.48, accent);
        gradient.addColorStop(1, "#66746f");

        context.save();
        context.lineCap = "round";
        context.shadowColor = accent;
        context.shadowBlur = 10;
        context.strokeStyle = "rgba(12, 24, 25, 0.86)";
        context.lineWidth = 12;
        context.beginPath();
        context.moveTo(wall.start.x, wall.start.y);
        context.lineTo(wall.end.x, wall.end.y);
        context.stroke();
        context.strokeStyle = gradient;
        context.lineWidth = 7;
        context.stroke();
        context.shadowBlur = 0;
        context.strokeStyle = "rgba(255, 255, 235, 0.72)";
        context.lineWidth = 1.2;
        context.beginPath();
        context.moveTo(wall.start.x, wall.start.y);
        context.lineTo(wall.end.x, wall.end.y);
        context.stroke();

        const shimmer = (elapsedTime * 0.38 + index * 0.31) % 1;
        const glintX = wall.start.x + (wall.end.x - wall.start.x) * shimmer;
        const glintY = wall.start.y + (wall.end.y - wall.start.y) * shimmer;
        context.fillStyle = "#fff6ca";
        context.globalAlpha = 0.35 + Math.sin(elapsedTime * 3 + index) * 0.15;
        context.beginPath();
        context.arc(glintX, glintY, 2, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    }

    drawBeamBlockers(level) {
      const context = this.context;
      level.beamBlockers.forEach((blocker) => {
        context.save();
        context.lineCap = "round";
        context.strokeStyle = "rgba(25, 30, 27, 0.94)";
        context.lineWidth = 13;
        context.beginPath();
        context.moveTo(blocker.start.x, blocker.start.y);
        context.lineTo(blocker.end.x, blocker.end.y);
        context.stroke();
        context.strokeStyle = "#79583b";
        context.lineWidth = 8;
        context.stroke();
        context.strokeStyle = "rgba(207, 165, 105, 0.46)";
        context.lineWidth = 2;
        context.stroke();
        context.restore();
      });
    }

    drawBeam(scene) {
      const context = this.context;
      context.save();
      context.beginPath();
      context.rect(0, 0, WIDTH, HEIGHT);
      context.clip();
      context.lineCap = "round";

      scene.segments.forEach((segment) => {
        const hasBounced = segment.bumperBounces > 0;
        context.beginPath();
        context.moveTo(segment.start.x, segment.start.y);
        context.lineTo(segment.end.x, segment.end.y);
        context.strokeStyle = scene.beamColor;
        context.globalAlpha = hasBounced ? (scene.aligned ? 1 : 0.86) : 0.64;
        context.lineWidth = hasBounced ? (scene.aligned ? 3 : 2.5) : 1.8;
        context.shadowColor = scene.beamColor;
        context.shadowBlur = hasBounced ? (scene.aligned ? 20 : 13) : 8;
        context.stroke();

        context.shadowBlur = 0;
        context.globalAlpha *= hasBounced ? 0.9 : 0.55;
        context.strokeStyle = "#fff4c4";
        context.lineWidth = 0.8;
        context.stroke();
      });
      context.restore();
    }

    drawWallImpacts(scene, elapsedTime, accent) {
      const context = this.context;
      scene.reflections.forEach((reflection, index) => {
        if (reflection.type !== "bumper") {
          return;
        }
        const pulse = (Math.sin(elapsedTime * 8 + index * 1.7) + 1) * 0.5;
        const { x, y } = reflection.point;
        context.save();
        context.globalAlpha = 0.22 + pulse * 0.25;
        context.fillStyle = accent;
        context.shadowColor = accent;
        context.shadowBlur = 12;
        context.beginPath();
        context.arc(x, y, 4 + pulse * 2, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 0.65 + pulse * 0.3;
        context.shadowBlur = 0;
        context.strokeStyle = "#fff7d4";
        context.lineWidth = 1;
        context.beginPath();
        context.arc(x, y, 2 + pulse * 1.5, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      });
      scene.blockerImpacts.forEach((impact, index) => {
        const pulse = (Math.sin(elapsedTime * 6 + index) + 1) * 0.5;
        context.save();
        context.globalAlpha = 0.18 + pulse * 0.2;
        context.fillStyle = "#c5d5c4";
        context.shadowColor = "#e9f1d8";
        context.shadowBlur = 9;
        context.beginPath();
        context.arc(impact.point.x, impact.point.y, 3 + pulse, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    }

    drawReceivers(receivers, progress, scene, elapsedTime, accent) {
      const context = this.context;
      receivers.forEach((receiver) => {
        const status = progress.find((node) => node.id === receiver.id);
        const charge = status ? status.charge : 0;
        const activated = status ? status.activated : false;
        const hit = scene.receiverHits.some((entry) => entry.id === receiver.id);
        const pulse = activated
          ? 0.76 + Math.sin((elapsedTime - status.activatedAt) * 4) * 0.18
          : 0.4 + charge * 0.004;
        const color = activated || hit ? accent : "#aab9a4";

        context.save();
        context.translate(receiver.x, receiver.y);
        context.globalAlpha = 0.78;
        context.fillStyle = "rgba(16, 29, 31, 0.8)";
        context.beginPath();
        context.arc(0, 0, receiver.radius + 3, 0, Math.PI * 2);
        context.fill();

        context.strokeStyle = "rgba(206, 214, 174, 0.42)";
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(0, 0, receiver.radius, 0, Math.PI * 2);
        context.stroke();

        if (charge > 0) {
          context.strokeStyle = color;
          context.lineWidth = 3;
          context.shadowColor = color;
          context.shadowBlur = 9 + pulse * 7;
          context.beginPath();
          context.arc(0, 0, receiver.radius + 4, -Math.PI / 2, -Math.PI / 2 + (charge / 100) * Math.PI * 2);
          context.stroke();
        }

        context.shadowColor = hit || activated ? color : "transparent";
        context.shadowBlur = activated ? 17 : hit ? 12 : 0;
        context.fillStyle = `rgba(169, 210, 183, ${0.18 + charge * 0.004})`;
        context.beginPath();
        context.arc(0, 0, receiver.radius * 0.56, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = color;
        context.lineWidth = 1.4;
        context.beginPath();
        context.arc(0, 0, receiver.radius * 0.35, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.moveTo(-4, 0);
        context.lineTo(4, 0);
        context.moveTo(0, -4);
        context.lineTo(0, 4);
        context.stroke();

        context.shadowBlur = 0;
        context.fillStyle = activated ? accent : "#e4e9d4";
        context.font = "10px Trebuchet MS, sans-serif";
        context.textAlign = "center";
        context.fillText(`${Math.floor(charge)}%`, 0, receiver.radius + 16);
        context.restore();
      });
    }

    drawCollisionDebug(debugData, level) {
      const context = this.context;
      context.save();
      context.lineWidth = 1.5;
      context.setLineDash([5, 3]);
      context.strokeStyle = "#ff53d8";
      const vehicle = debugData.vehicleBounds;
      context.strokeRect(vehicle.x, vehicle.y, vehicle.width, vehicle.height);

      debugData.colliders.forEach((collider) => {
        context.strokeStyle = collider.category === "hazard" ? "#ff554f" : "#54e8ff";
        context.beginPath();
        if (collider.type === "circle") {
          context.arc(collider.x, collider.y, collider.radius, 0, Math.PI * 2);
          context.stroke();
        } else {
          context.strokeRect(collider.x, collider.y, collider.width, collider.height);
        }
      });

      debugData.hazards.forEach((hazard) => {
        context.strokeStyle = hazard.state === "active" ? "#ff554f" : "#ffc95c";
        context.beginPath();
        context.arc(hazard.x, hazard.y, hazard.currentRadius, 0, Math.PI * 2);
        context.stroke();
      });
      level.bumperWalls.forEach((wall) => {
        context.strokeStyle = "#ffe95d";
        context.beginPath();
        context.moveTo(wall.start.x, wall.start.y);
        context.lineTo(wall.end.x, wall.end.y);
        context.stroke();
      });
      level.beamBlockers.forEach((blocker) => {
        context.strokeStyle = "#ff8c56";
        context.beginPath();
        context.moveTo(blocker.start.x, blocker.start.y);
        context.lineTo(blocker.end.x, blocker.end.y);
        context.stroke();
      });
      context.restore();
    }

    drawTerraces(level) {
      const context = this.context;
      const color = level.night ? "#293a39" : "#374b39";
      context.fillStyle = level.night ? "#192a2e" : "#26382f";
      context.fillRect(0, 526, WIDTH, HEIGHT - 526);

      this.drawTerrace({ x: 38, y: 357, width: 312, height: 39, color });
      this.drawTerrace({ x: 686, y: 349, width: 236, height: 43, color });
      this.drawTerrace({ x: 413, y: 405, width: 288, height: 36, color });
      this.drawTerrace({ x: 38, y: 480, width: 884, height: 58, color });

      context.fillStyle = level.night ? "#4c6352" : "#708357";
      context.fillRect(46, 472, 868, 8);
      context.fillStyle = level.night ? "rgba(190, 208, 155, 0.17)" : "rgba(228, 220, 158, 0.3)";
      context.fillRect(47, 472, 866, 2);
    }

    drawTerrace(terrace) {
      const context = this.context;
      const { x, y, width, height, color } = terrace;
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x, y + 9);
      context.quadraticCurveTo(x, y, x + 12, y);
      context.lineTo(x + width - 12, y);
      context.quadraticCurveTo(x + width, y, x + width, y + 10);
      context.lineTo(x + width, y + height - 12);
      context.quadraticCurveTo(x + width, y + height, x + width - 12, y + height);
      context.lineTo(x + 12, y + height);
      context.quadraticCurveTo(x, y + height, x, y + height - 12);
      context.closePath();
      context.fill();

      context.fillStyle = "#493b32";
      context.fillRect(x + 8, y + 13, width - 16, height - 15);
      context.fillStyle = "#644c39";
      context.fillRect(x + 10, y + 18, width - 20, 4);
      context.fillStyle = "#566a46";
      context.beginPath();
      context.moveTo(x, y + 11);
      context.quadraticCurveTo(x + 2, y + 2, x + 14, y + 3);
      context.lineTo(x + width - 18, y + 3);
      context.quadraticCurveTo(x + width - 4, y + 3, x + width, y + 14);
      context.lineTo(x + width, y + 18);
      context.quadraticCurveTo(x + width * 0.68, y + 14, x + width * 0.46, y + 19);
      context.quadraticCurveTo(x + width * 0.19, y + 23, x, y + 16);
      context.closePath();
      context.fill();

      context.fillStyle = "rgba(179, 190, 118, 0.55)";
      for (let index = 0; index < Math.floor(width / 47); index += 1) {
        const patchX = x + 20 + index * 43;
        context.beginPath();
        context.ellipse(patchX, y + 7 + (index % 2) * 5, 9 + (index % 3) * 2, 2.5, 0, 0, Math.PI * 2);
        context.fill();
      }
    }

    drawBonsai(level, tree) {
      const context = this.context;
      context.save();
      context.translate(tree.x, tree.y);
      context.scale(tree.scale, tree.scale);
      context.lineCap = "round";
      context.lineJoin = "round";

      context.fillStyle = "rgba(11, 20, 18, 0.2)";
      context.beginPath();
      context.ellipse(0, 1, 63, 8, 0, 0, Math.PI * 2);
      context.fill();

      context.strokeStyle = "#624432";
      context.lineWidth = 10;
      context.beginPath();
      context.moveTo(0, 0);
      context.bezierCurveTo(-8, -23, 8, -44, tree.lean * 4, -78);
      context.stroke();

      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-2, -33);
      context.bezierCurveTo(-24, -45, -32, -58, -43, -73);
      context.moveTo(2, -49);
      context.bezierCurveTo(24, -58, 31, -71, 37, -87);
      context.moveTo(0, -66);
      context.bezierCurveTo(-2, -80, 8, -91, 13, -101);
      context.stroke();

      const pads = [
        { x: -47, y: -76, rx: 34, ry: 16 },
        { x: 37, y: -90, rx: 33, ry: 15 },
        { x: 9, y: -104, rx: 30, ry: 14 },
        { x: -12, y: -56, rx: 28, ry: 12 },
      ];
      pads.forEach((pad, index) => {
        context.fillStyle = level.foliage[index % level.foliage.length];
        context.beginPath();
        context.ellipse(pad.x, pad.y, pad.rx, pad.ry, index % 2 ? -0.08 : 0.08, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = level.night ? "rgba(190, 211, 172, 0.14)" : "rgba(224, 225, 160, 0.23)";
        context.lineWidth = 1;
        context.beginPath();
        context.ellipse(pad.x - 3, pad.y - 5, pad.rx * 0.7, 3, 0, Math.PI, Math.PI * 2);
        context.stroke();
      });

      context.restore();
    }

    drawGardenDetails(level, elapsedTime) {
      const context = this.context;
      const stones = [
        { x: 322, y: 470, rx: 25, ry: 10 },
        { x: 364, y: 467, rx: 17, ry: 8 },
        { x: 666, y: 470, rx: 28, ry: 11 },
        { x: 714, y: 468, rx: 17, ry: 8 },
        { x: 127, y: 465, rx: 14, ry: 7 },
        { x: 841, y: 464, rx: 18, ry: 8 },
      ];

      stones.forEach((stone, index) => {
        const gradient = context.createLinearGradient(stone.x, stone.y - stone.ry, stone.x, stone.y + stone.ry);
        gradient.addColorStop(0, index % 2 ? "#a29b7f" : "#8e927f");
        gradient.addColorStop(1, "#515c53");
        context.fillStyle = gradient;
        context.beginPath();
        context.ellipse(stone.x, stone.y, stone.rx, stone.ry, (index % 3 - 1) * 0.12, Math.PI, Math.PI * 2);
        context.lineTo(stone.x + stone.rx, stone.y);
        context.ellipse(stone.x, stone.y, stone.rx, stone.ry, (index % 3 - 1) * 0.12, 0, Math.PI);
        context.closePath();
        context.fill();
        context.strokeStyle = "rgba(224, 220, 190, 0.25)";
        context.lineWidth = 1;
        context.beginPath();
        context.ellipse(stone.x - stone.rx * 0.12, stone.y - stone.ry * 0.3, stone.rx * 0.48, 1.5, -0.12, Math.PI, Math.PI * 2);
        context.stroke();
      });

      for (let index = 0; index < 25; index += 1) {
        const x = 57 + ((index * 137) % 842);
        const y = index % 2 === 0 ? 475 : 518;
        const size = 1.4 + (index % 3);
        context.fillStyle = index % 2 ? "rgba(203, 178, 126, 0.52)" : "rgba(147, 158, 109, 0.48)";
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fill();
      }

      const plants = [
        { x: 75, y: 468 }, { x: 294, y: 468 }, { x: 392, y: 398 },
        { x: 610, y: 398 }, { x: 729, y: 468 }, { x: 886, y: 468 },
        { x: 102, y: 346 }, { x: 310, y: 346 }, { x: 891, y: 338 },
      ];
      plants.forEach((plant, index) => {
        const sway = Math.sin(elapsedTime * 1.2 + index * 2) * 2;
        context.strokeStyle = level.foliage[index % level.foliage.length];
        context.lineWidth = 2;
        for (let blade = -1; blade <= 1; blade += 1) {
          context.beginPath();
          context.moveTo(plant.x, plant.y);
          context.quadraticCurveTo(plant.x + blade * 5 + sway, plant.y - 9, plant.x + blade * 9 + sway, plant.y - 18 - Math.abs(blade) * 2);
          context.stroke();
        }
        context.fillStyle = level.night ? "rgba(181, 222, 179, 0.52)" : "rgba(217, 220, 153, 0.56)";
        context.beginPath();
        context.arc(plant.x, plant.y - 18, 1.5, 0, Math.PI * 2);
        context.fill();
      });

      context.strokeStyle = level.night ? "rgba(172, 194, 154, 0.23)" : "rgba(224, 208, 148, 0.24)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(58, 452);
      context.bezierCurveTo(249, 443, 353, 457, 477, 447);
      context.bezierCurveTo(625, 436, 730, 454, 899, 443);
      context.stroke();
    }

    drawBranchKnots(hazards, elapsedTime, accent) {
      const context = this.context;
      hazards.forEach((hazard, index) => {
        const warning = hazard.state === "warning";
        const active = hazard.state === "active";
        const pulse = (Math.sin(elapsedTime * (active ? 9 : 3) + index) + 1) * 0.5;
        const bark = active ? "#9b513e" : "#75533a";
        context.save();
        context.translate(hazard.x, hazard.y);
        context.scale(hazard.growth, hazard.growth);

        if (warning || active) {
          context.globalAlpha = active ? 0.18 + pulse * 0.16 : 0.12 + pulse * 0.12;
          context.fillStyle = active ? "#ff7551" : "#f3ca69";
          context.beginPath();
          context.arc(0, 0, hazard.radius + 12 + pulse * 4, 0, Math.PI * 2);
          context.fill();
        }

        context.globalAlpha = 1;
        context.strokeStyle = bark;
        context.lineWidth = 7;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(-hazard.radius, 3);
        context.bezierCurveTo(-hazard.radius * 1.25, -hazard.radius, -2, -hazard.radius * 0.8, 0, 1);
        context.bezierCurveTo(3, hazard.radius, hazard.radius * 1.1, hazard.radius * 0.9, hazard.radius, -4);
        context.stroke();

        context.strokeStyle = active ? "#e79766" : "#b28a55";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, -2, hazard.radius * 0.38, 0.2, Math.PI * 1.85);
        context.moveTo(-hazard.radius * 0.55, -3);
        context.quadraticCurveTo(-hazard.radius, -hazard.radius * 1.1, -hazard.radius * 1.15, -hazard.radius * 0.7);
        context.moveTo(hazard.radius * 0.45, 0);
        context.quadraticCurveTo(hazard.radius * 1.2, hazard.radius * 0.2, hazard.radius * 1.15, hazard.radius * 0.75);
        context.stroke();

        if (warning || active) {
          context.strokeStyle = active ? "#ff8861" : "#f3d37e";
          context.globalAlpha = 0.65 + pulse * 0.3;
          context.lineWidth = 1.5;
          context.setLineDash([3, 4]);
          context.beginPath();
          context.arc(0, 0, hazard.radius + 9 + pulse * 2, 0, Math.PI * 2);
          context.stroke();
          context.setLineDash([]);
          context.fillStyle = active ? "#ffb06e" : accent;
          context.font = "bold 12px Trebuchet MS, sans-serif";
          context.textAlign = "center";
          context.fillText(active ? "!" : "!", 0, -hazard.radius - 14);
        }
        context.restore();
      });
    }

    drawFireflies(level, elapsedTime) {
      const context = this.context;
      context.save();
      context.shadowColor = level.night ? "#c4ebcf" : "#ffe5a0";
      context.shadowBlur = 11;
      for (let index = 0; index < 11; index += 1) {
        const x = 95 + ((index * 127 + elapsedTime * (8 + index % 4)) % 780);
        const y = 282 + ((index * 61 + Math.sin(elapsedTime * 0.7 + index) * 13) % 166);
        context.globalAlpha = 0.28 + (Math.sin(elapsedTime * 2 + index * 1.7) + 1) * 0.25;
        context.fillStyle = level.night ? "#c4ebcf" : "#ffe5a0";
        context.beginPath();
        context.arc(x, y, index % 4 === 0 ? 2 : 1.4, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    drawVehicle(vehicle, level) {
      const context = this.context;
      const model = vehicle.state;
      context.save();
      context.translate(model.position.x, model.position.y + model.suspensionOffset + model.movementBob);
      context.rotate(model.rotation);

      context.fillStyle = "rgba(10, 19, 17, 0.28)";
      context.beginPath();
      context.ellipse(0, 27, 73, 9, 0, 0, Math.PI * 2);
      context.fill();

      this.drawVehicleWheel(-43, 17, model.wheelRotation);
      this.drawVehicleWheel(43, 17, model.wheelRotation);

      context.strokeStyle = "#b49a65";
      context.lineWidth = 4;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(-44, 13);
      context.lineTo(-34, -4);
      context.lineTo(39, -4);
      context.lineTo(46, 13);
      context.stroke();

      context.fillStyle = "#25383a";
      context.strokeStyle = "#d1b877";
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(-62, -10, 124, 22, 7);
      context.fill();
      context.stroke();

      context.fillStyle = "#385451";
      context.beginPath();
      context.roundRect(-52, -17, 45, 10, 3);
      context.fill();
      context.strokeStyle = "rgba(176, 222, 209, 0.72)";
      context.lineWidth = 1;
      for (let index = 0; index < 4; index += 1) {
        const x = -44 + index * 9;
        context.beginPath();
        context.moveTo(x, -16);
        context.lineTo(x - 3, -8);
        context.stroke();
      }

      context.fillStyle = "#b98648";
      context.fillRect(-61, -2, 5, 6);
      context.fillRect(56, -2, 5, 6);
      context.fillStyle = level.accent;
      context.globalAlpha = 0.9;
      context.beginPath();
      context.arc(-58.5, 1, 1.4, 0, Math.PI * 2);
      context.arc(58.5, 1, 1.4, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;

      context.strokeStyle = "#c69b58";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(5, -8);
      context.lineTo(13, -31);
      context.stroke();
      context.strokeStyle = "rgba(244, 224, 172, 0.7)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(5, -9);
      context.lineTo(13, -30);
      context.stroke();

      context.save();
      context.translate(model.reflectorPivot.x, model.reflectorPivot.y);
      context.rotate(model.reflectorRotation);
      const dishGradient = context.createLinearGradient(0, 0, 0, 29);
      dishGradient.addColorStop(0, "#e5e3c9");
      dishGradient.addColorStop(0.45, "#9ac1ba");
      dishGradient.addColorStop(1, "#527c7e");
      context.fillStyle = dishGradient;
      context.strokeStyle = "#e8d59b";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-REFLECTOR_RADIUS, 0);
      context.quadraticCurveTo(0, REFLECTOR_DEPTH * 2, REFLECTOR_RADIUS, 0);
      context.quadraticCurveTo(0, (REFLECTOR_DEPTH - 6) * 2, -REFLECTOR_RADIUS, 0);
      context.closePath();
      context.fill();
      context.stroke();

      context.strokeStyle = "rgba(250, 249, 221, 0.8)";
      context.lineWidth = 1.4;
      context.beginPath();
      context.moveTo(-36, -1);
      context.quadraticCurveTo(0, (REFLECTOR_DEPTH - 4) * 2, 36, -1);
      context.stroke();

      context.strokeStyle = "#c99b54";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, 5);
      context.lineTo(0, 18);
      context.stroke();
      context.fillStyle = level.accent;
      context.shadowColor = level.accent;
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(0, 17, 4, 0, Math.PI * 2);
      context.fill();
      context.restore();

      context.fillStyle = "#e0c779";
      context.strokeStyle = "#453d2d";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(model.reflectorPivot.x, model.reflectorPivot.y, 6.5, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = "#fff1bd";
      context.beginPath();
      context.arc(model.reflectorPivot.x, model.reflectorPivot.y, 2.2, 0, Math.PI * 2);
      context.fill();

      context.restore();
    }

    drawVehicleWheel(x, y, rotation) {
      const context = this.context;
      context.save();
      context.translate(x, y);
      context.rotate(rotation);
      context.fillStyle = "#182325";
      context.strokeStyle = "#bbc0aa";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, 15, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = "#899485";
      context.beginPath();
      context.arc(0, 0, 8, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#e5d6a5";
      context.lineWidth = 1.5;
      for (let spoke = 0; spoke < 6; spoke += 1) {
        const angle = (spoke / 6) * Math.PI * 2;
        context.beginPath();
        context.moveTo(Math.cos(angle) * 3, Math.sin(angle) * 3);
        context.lineTo(Math.cos(angle) * 7, Math.sin(angle) * 7);
        context.stroke();
      }
      context.fillStyle = "#263739";
      context.beginPath();
      context.arc(0, 0, 2.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    drawPlayer(player) {
      const context = this.context;
      context.save();
      context.translate(player.x, player.y);
      context.fillStyle = "#e7d2a4";
      context.beginPath();
      context.ellipse(23, 30, 17, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(23, 16, 15, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(10, 9);
      context.lineTo(12, -3);
      context.lineTo(20, 6);
      context.moveTo(26, 6);
      context.lineTo(35, -3);
      context.lineTo(36, 11);
      context.fill();
      context.fillStyle = "#24383b";
      context.beginPath();
      context.arc(18, 17, 1.8, 0, Math.PI * 2);
      context.arc(28, 17, 1.8, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  class HUD {
    constructor(context) {
      this.context = context;
    }

    render(level, levelIndex, vehicle, scene, receiverProgress, hazards, gameOver) {
      const context = this.context;
      context.save();
      context.fillStyle = "rgba(13, 26, 30, 0.72)";
      context.beginPath();
      context.roundRect(24, 22, 374, 143, 14);
      context.fill();
      context.fillStyle = "#f3efd8";
      context.font = "600 21px Trebuchet MS, sans-serif";
      context.fillText(level.name, 44, 58);
      context.fillStyle = "#b8cdb5";
      context.font = "14px Trebuchet MS, sans-serif";
      context.fillText(level.subtitle, 44, 83);
      context.fillStyle = "#e2dba9";
      context.font = "11px Trebuchet MS, sans-serif";
      context.fillText("W / ↑ THROTTLE     S / ↓ REVERSE", 44, 106);
      context.fillText("A / ←, D / → STEER     MOUSE: AIM DISH", 44, 124);
      context.fillText(
        `SPACE ${vehicle.state.reflectorLocked ? "UNLOCK" : "LOCK"} DISH  R RESTART  1/2 LEVEL  F3 DEBUG`,
        44,
        142,
      );
      context.fillStyle = "#e2dba9";
      context.textAlign = "right";
      context.fillText(`LEVEL ${levelIndex + 1} / ${LEVELS.length}   ·   PRESS 1 OR 2`, 936, 40);
      context.fillStyle = scene.receiverCharged ? "#f4d988" : "#b8cdb5";
      context.fillText(
        scene.receiverCharged ? "VALID REFLECTED BEAM" : "BOUNCE BEAM OFF A WALL",
        936,
        59,
      );
      const chargedCount = receiverProgress.filter((receiver) => receiver.activated).length;
      context.fillStyle = "#f3efd8";
      context.fillText(`NODES ${chargedCount} / ${receiverProgress.length}`, 936, 80);
      const hazardStatus = hazards.some((hazard) => hazard.state === "active")
        ? "BRANCH KNOT ACTIVE"
        : hazards.some((hazard) => hazard.state === "warning")
          ? "BRANCH KNOT WARNING"
          : "";
      context.fillStyle = hazardStatus.includes("ACTIVE") ? "#ff9c77" : "#f1d991";
      context.fillText(hazardStatus, 936, 101);
      if (state.debugCollisions) {
        context.fillStyle = "#ff8be6";
        context.fillText("COLLISION DEBUG", 936, 122);
      }
      context.restore();

      if (gameOver) {
        this.drawFailureOverlay();
      }
    }

    drawFailureOverlay() {
      const context = this.context;
      context.save();
      context.fillStyle = "rgba(10, 19, 23, 0.78)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#241f1c";
      context.strokeStyle = "#d1845c";
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(258, 220, 444, 158, 18);
      context.fill();
      context.stroke();
      context.fillStyle = "#f3d9b2";
      context.textAlign = "center";
      context.font = "600 28px Trebuchet MS, sans-serif";
      context.fillText("THE CANOPY CAUGHT YOU", WIDTH / 2, 272);
      context.fillStyle = "#c9c4aa";
      context.font = "16px Trebuchet MS, sans-serif";
      context.fillText("An active branch knot tangled the solar cart.", WIDTH / 2, 308);
      context.fillStyle = "#f3d982";
      context.font = "600 14px Trebuchet MS, sans-serif";
      context.fillText("PRESS R TO RESTART", WIDTH / 2, 346);
      context.restore();
    }
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.input = new Input(canvas);
      this.player = new Player(state.player);
      this.vehicle = new Vehicle(state.vehicle);
      this.collision = new Collision();
      this.physics = new Physics(this.collision);
      this.optics = new Optics(this.collision);
      this.levelManager = new LevelManager();
      this.receiverManager = new ReceiverManager();
      this.hazardManager = new HazardManager(LEVELS);
      this.hazards = [];
      this.renderer = new Renderer(this.context);
      this.hud = new HUD(this.context);
      this.lastFrameTime = 0;
      this.frame = this.frame.bind(this);
    }

    start() {
      state.running = true;
      requestAnimationFrame(this.frame);
    }

    frame(timestamp) {
      if (!state.running) {
        return;
      }

      state.deltaTime = this.lastFrameTime
        ? Math.min((timestamp - this.lastFrameTime) / 1000, 0.05)
        : 0;
      state.elapsedTime += state.deltaTime;
      this.lastFrameTime = timestamp;

      this.update(state.deltaTime);
      this.render();
      requestAnimationFrame(this.frame);
    }

    update(deltaTime) {
      const pressed = this.input.consumePressed();
      if (pressed.has("KeyR")) {
        this.restart();
        return;
      }
      if (state.gameOver) {
        return;
      }
      if (pressed.has("F3")) {
        state.debugCollisions = !state.debugCollisions;
      }
      if (pressed.has("Space")) {
        state.vehicle.reflectorLocked = !state.vehicle.reflectorLocked;
        if (state.vehicle.reflectorLocked) {
          state.vehicle.targetReflectorRotation = state.vehicle.reflectorRotation;
        }
      }
      if (pressed.has("Digit1")) this.levelManager.selectLevel(0);
      if (pressed.has("Digit2")) this.levelManager.selectLevel(1);

      this.vehicle.aimAt(this.input.pointerPosition);
      this.physics.update(state.player, deltaTime);
      this.hazards = this.hazardManager.update(state.currentLevel, deltaTime);
      const hazards = this.hazards;
      const hazardColliders = hazards
        .filter((hazard) => hazard.state === "active")
        .map((hazard) => ({
          type: "circle",
          x: hazard.x,
          y: hazard.y,
          radius: hazard.currentRadius,
          category: "hazard",
          id: hazard.id,
        }));
      const impact = this.physics.updateVehicle(
        this.vehicle,
        this.input,
        deltaTime,
        [...SOLID_COLLIDERS, ...hazardColliders],
      );
      if (impact && impact.category === "hazard") {
        state.gameOver = true;
        return;
      }

      const opticalScene = this.optics.getScene(this.levelManager.currentLevel, this.vehicle);
      this.receiverManager.update(
        state.currentLevel,
        this.levelManager.currentLevel.receivers,
        opticalScene,
        deltaTime,
      );
    }

    restart() {
      state.elapsedTime = 0;
      state.currentLevel = 0;
      state.gameOver = false;
      state.debugCollisions = false;
      this.receiverManager.reset();
      this.hazardManager.reset();
      this.hazards = [];
      Object.assign(state.player, {
        x: 220,
        y: 438,
        width: 46,
        height: 48,
        velocityX: 0,
        velocityY: 0,
      });
      Object.assign(state.vehicle, {
        position: { x: 540, y: 449 },
        velocity: { x: 0, y: 0 },
        acceleration: { x: 0, y: 0 },
        throttleInput: 0,
        steeringInput: 0,
        rotation: 0,
        wheelRotation: 0,
        suspensionOffset: 0,
        suspensionVelocity: 0,
        movementBob: 0,
        reflectorRotation: 0.22,
        targetReflectorRotation: 0.22,
        reflectorLocked: false,
        reflectorPivot: { x: 13, y: -31 },
      });
      this.input.pointerPosition = null;
      this.lastFrameTime = 0;
    }

    render() {
      const level = this.levelManager.currentLevel;
      const opticalScene = this.optics.getScene(level, this.vehicle);
      const hazards = this.hazards;
      const colliders = [
        ...SOLID_COLLIDERS,
        ...hazards
          .filter((hazard) => hazard.state === "active")
          .map((hazard) => ({
            type: "circle",
            x: hazard.x,
            y: hazard.y,
            radius: hazard.currentRadius,
            category: "hazard",
            id: hazard.id,
          })),
      ];
      const debugData = state.debugCollisions
        ? {
            vehicleBounds: this.collision.getVehicleBounds(this.vehicle),
            colliders,
            hazards,
          }
        : null;
      const receiverProgress = state.receiverProgress[state.currentLevel];
      this.renderer.render(
        level,
        state.player,
        this.vehicle,
        opticalScene,
        state.elapsedTime,
        receiverProgress,
        hazards,
        debugData,
      );
      this.hud.render(
        level,
        state.currentLevel,
        this.vehicle,
        opticalScene,
        receiverProgress,
        hazards,
        state.gameOver,
      );
    }
  }

  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error('Required game canvas "#game-canvas" was not found.');
  }

  new Game(canvas).start();
})();
