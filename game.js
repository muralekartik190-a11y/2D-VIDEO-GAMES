(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 600;

  const LEVELS = [
    {
      name: "Sunlit Canopy",
      subtitle: "A warm glade, just waking up.",
      sky: ["#203e42", "#83a875"],
      ground: "#334e3e",
      accent: "#f4d988",
      beam: "rgba(255, 238, 172, 0.2)",
      sun: { x: 760, y: 142 },
      mirror: { x: 628, y: 326, rotation: -0.3 },
      foliage: ["#54784c", "#405f46", "#71915a"],
    },
    {
      name: "Moonlit Glasshouse",
      subtitle: "A quiet greenhouse beneath the stars.",
      sky: ["#171e3c", "#465875"],
      ground: "#34434b",
      accent: "#c5e8e4",
      beam: "rgba(179, 226, 242, 0.2)",
      sun: { x: 752, y: 135 },
      mirror: { x: 622, y: 324, rotation: 0.34 },
      foliage: ["#42625d", "#354b55", "#608078"],
    },
  ];

  const state = {
    running: false,
    elapsedTime: 0,
    deltaTime: 0,
    currentLevel: 0,
    player: {
      x: 220,
      y: 438,
      width: 46,
      height: 48,
      velocityX: 0,
      velocityY: 0,
    },
  };

  class Input {
    constructor() {
      this.pressed = new Set();
      this.onKeyDown = this.onKeyDown.bind(this);
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("blur", () => this.pressed.clear());
    }

    onKeyDown(event) {
      if (event.code === "Digit1" || event.code === "Digit2") {
        event.preventDefault();
        this.pressed.add(event.code);
      }
    }

    consumePressed() {
      const pressed = this.pressed;
      this.pressed = new Set();
      return pressed;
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

  class Physics {
    update(player, deltaTime) {
      player.x += player.velocityX * deltaTime;
      player.y += player.velocityY * deltaTime;
    }
  }

  class Optics {
    getScene(level) {
      return {
        source: level.sun,
        mirror: level.mirror,
        beamColor: level.beam,
      };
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

  class Collision {
    overlaps(first, second) {
      return (
        first.x < second.x + second.width &&
        first.x + first.width > second.x &&
        first.y < second.y + second.height &&
        first.y + first.height > second.y
      );
    }
  }

  class Renderer {
    constructor(context, optics) {
      this.context = context;
      this.optics = optics;
    }

    render(level, player) {
      const context = this.context;
      const scene = this.optics.getScene(level);
      const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
      sky.addColorStop(0, level.sky[0]);
      sky.addColorStop(1, level.sky[1]);

      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = sky;
      context.fillRect(0, 0, WIDTH, HEIGHT);
      this.drawSun(scene.source, level.accent);
      this.drawCanopy(level);
      this.drawBeam(scene);
      this.drawGround(level.ground);
      this.drawMirror(scene.mirror, level.accent);
      this.drawPlayer(player);
    }

    drawSun(source, color) {
      const context = this.context;
      context.save();
      context.shadowColor = color;
      context.shadowBlur = 32;
      context.fillStyle = color;
      context.beginPath();
      context.arc(source.x, source.y, 26, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    drawCanopy(level) {
      const context = this.context;
      const clusters = [
        { x: 72, y: 183, radius: 146 },
        { x: 287, y: 124, radius: 112 },
        { x: 498, y: 170, radius: 135 },
        { x: 891, y: 166, radius: 161 },
      ];

      clusters.forEach((cluster, index) => {
        context.fillStyle = level.foliage[index % level.foliage.length];
        context.beginPath();
        context.arc(cluster.x, cluster.y, cluster.radius, 0, Math.PI * 2);
        context.fill();
      });

      context.fillStyle = "rgba(12, 27, 30, 0.32)";
      context.fillRect(0, 365, WIDTH, 28);
    }

    drawBeam(scene) {
      const context = this.context;
      context.save();
      context.fillStyle = scene.beamColor;
      context.beginPath();
      context.moveTo(scene.source.x - 12, scene.source.y + 16);
      context.lineTo(scene.mirror.x - 132, scene.mirror.y + 74);
      context.lineTo(scene.mirror.x + 98, scene.mirror.y + 106);
      context.lineTo(scene.source.x + 14, scene.source.y + 19);
      context.closePath();
      context.fill();
      context.restore();
    }

    drawGround(color) {
      const context = this.context;
      context.fillStyle = color;
      context.fillRect(0, 400, WIDTH, HEIGHT - 400);
      context.fillStyle = "rgba(225, 222, 164, 0.13)";
      context.fillRect(0, 400, WIDTH, 3);
    }

    drawMirror(mirror, accent) {
      const context = this.context;
      context.save();
      context.translate(mirror.x, mirror.y);
      context.rotate(mirror.rotation);
      context.fillStyle = "rgba(192, 230, 226, 0.8)";
      context.strokeStyle = accent;
      context.lineWidth = 5;
      context.beginPath();
      context.roundRect(-5, -63, 10, 126, 5);
      context.fill();
      context.stroke();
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

    render(level, levelIndex) {
      const context = this.context;
      context.save();
      context.fillStyle = "rgba(13, 26, 30, 0.72)";
      context.beginPath();
      context.roundRect(24, 22, 322, 92, 14);
      context.fill();
      context.fillStyle = "#f3efd8";
      context.font = "600 21px Trebuchet MS, sans-serif";
      context.fillText(level.name, 44, 58);
      context.fillStyle = "#b8cdb5";
      context.font = "14px Trebuchet MS, sans-serif";
      context.fillText(level.subtitle, 44, 83);
      context.fillStyle = "#e2dba9";
      context.textAlign = "right";
      context.fillText(`LEVEL ${levelIndex + 1} / ${LEVELS.length}   ·   PRESS 1 OR 2`, 936, 40);
      context.restore();
    }
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.input = new Input();
      this.player = new Player(state.player);
      this.physics = new Physics();
      this.optics = new Optics();
      this.levelManager = new LevelManager();
      this.collision = new Collision();
      this.renderer = new Renderer(this.context, this.optics);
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
      if (pressed.has("Digit1")) this.levelManager.selectLevel(0);
      if (pressed.has("Digit2")) this.levelManager.selectLevel(1);

      this.physics.update(state.player, deltaTime);
    }

    render() {
      const level = this.levelManager.currentLevel;
      this.renderer.render(level, state.player);
      this.hud.render(level, state.currentLevel);
    }
  }

  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error('Required game canvas "#game-canvas" was not found.');
  }

  new Game(canvas).start();
})();
