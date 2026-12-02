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
      night: false,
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
      night: true,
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

    render(level, player, elapsedTime) {
      const context = this.context;
      const scene = this.optics.getScene(level);
      const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
      sky.addColorStop(0, level.sky[0]);
      sky.addColorStop(1, level.sky[1]);

      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = sky;
      context.fillRect(0, 0, WIDTH, HEIGHT);
      this.drawAtmosphere(level, elapsedTime);
      this.drawHills(level);
      this.drawSun(scene.source, level.accent, level.night);
      this.drawBeam(scene);
      this.drawDistantGarden(level, elapsedTime);
      this.drawTerraces(level);
      this.drawBonsai(level, { x: 181, y: 359, scale: 0.83, lean: -1 });
      this.drawBonsai(level, { x: 790, y: 351, scale: 0.98, lean: 1 });
      this.drawBonsai(level, { x: 504, y: 411, scale: 0.63, lean: -1 });
      this.drawGardenDetails(level, elapsedTime);
      this.drawMirror(scene.mirror, level.accent);
      this.drawPlayer(player);
      this.drawFireflies(level, elapsedTime);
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
      this.renderer.render(level, state.player, state.elapsedTime);
      this.hud.render(level, state.currentLevel);
    }
  }

  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error('Required game canvas "#game-canvas" was not found.');
  }

  new Game(canvas).start();
})();
