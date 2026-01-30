/**
 * C9 REFLEX TRAINER - HYPERDRIVE ENGINE (ESPORTS EDITION)
 * 
 * Architecture:
 * - Game: Main controller, state, loop
 * - Renderer: Layered rendering pipeline
 * - SoundEngine: Web Audio API for low latency
 * - GridSystem: Spatial hashing for deterministic spawning
 * - EntityManager: Manages targets with object pooling concepts
 */

// ==========================================
// GLOBAL ERROR HANDLER (CRITICAL SAFETY)
// ==========================================
window.onerror = function(msg, url, lineNo, columnNo, error) {
    const errorBox = document.createElement('div');
    errorBox.style.position = 'fixed';
    errorBox.style.top = '0';
    errorBox.style.left = '0';
    errorBox.style.width = '100%';
    errorBox.style.background = 'rgba(255, 0, 0, 0.9)';
    errorBox.style.color = 'white';
    errorBox.style.padding = '10px';
    errorBox.style.zIndex = '10000';
    errorBox.style.fontFamily = 'monospace';
    errorBox.innerHTML = `<strong>CRITICAL ERROR:</strong> ${msg} <br> ${url}:${lineNo}`;
    document.body.appendChild(errorBox);
    console.error('Global Error:', error);
    return false;
};

// ==========================================
// CONFIGURATION
// ==========================================
const CONFIG = {
    COLORS: {
        BG: '#050505',
        BLUE: '#00f3ff',
        ORANGE: '#ff9d00',
        RED: '#ff003c',
        GRID: 'rgba(0, 243, 255, 0.2)',
        GRID_RAMPAGE: 'rgba(255, 0, 60, 0.4)'
    },
    GAME_DURATION: 60,
    SPAWN_RATE_START: 1.0,
    SPAWN_RATE_END: 0.4,
    TARGET_LIFETIME: 1.5,
    GRAVITY: 500,
    GRID_ROWS: 4,
    GRID_COLS: 6
};

// ==========================================
// UTILS
// ==========================================
const Utils = {
    random: (min, max) => Math.random() * (max - min) + min,
    lerp: (start, end, t) => start * (1 - t) + end * t,
    clamp: (val, min, max) => Math.min(Math.max(val, min), max)
};

// ==========================================
// SPATIAL GRID SYSTEM (NEW)
// ==========================================
class GridSystem {
    constructor(rows, cols) {
        this.rows = rows;
        this.cols = cols;
        this.cells = new Array(rows * cols).fill(false);
        this.width = 0;
        this.height = 0;
        this.cellWidth = 0;
        this.cellHeight = 0;
        this.padding = 60; // Keep away from edges
    }

    resize(width, height) {
        this.width = width;
        this.height = height;
        // Calculate usable area
        const usableW = width - (this.padding * 2);
        const usableH = height - (this.padding * 2);
        
        this.cellWidth = usableW / this.cols;
        this.cellHeight = usableH / this.rows;
    }

    getSpawnPosition() {
        // Find all empty cells
        const available = [];
        this.cells.forEach((occupied, i) => {
            if (!occupied) available.push(i);
        });

        if (available.length === 0) return null; // Grid full

        // Pick random cell
        const index = available[Math.floor(Math.random() * available.length)];
        this.cells[index] = true;

        const col = index % this.cols;
        const row = Math.floor(index / this.cols);

        // Calculate center
        const cx = this.padding + (col * this.cellWidth) + (this.cellWidth / 2);
        const cy = this.padding + (row * this.cellHeight) + (this.cellHeight / 2);

        // Add jitter (keep within 70% of cell to guarantee no overlap)
        const maxJitterX = this.cellWidth * 0.35;
        const maxJitterY = this.cellHeight * 0.35;
        
        const x = cx + (Math.random() - 0.5) * 2 * maxJitterX;
        const y = cy + (Math.random() - 0.5) * 2 * maxJitterY;

        return { x, y, gridIndex: index };
    }

    release(index) {
        if (index >= 0 && index < this.cells.length) {
            this.cells[index] = false;
        }
    }

    reset() {
        this.cells.fill(false);
    }
}

// ==========================================
// SOUND ENGINE (ROBUST & SAFE)
// ==========================================
class SoundEngine {
    constructor() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported', e);
            this.ctx = null;
        }
        this.buffers = {};
        this.muted = false;
        this.bgmSource = null;
        this.bgmGain = null;
        this.isLoaded = false;
        this.audioDisabled = false;
    }

    async init() {
        if (this.isLoaded || !this.ctx) return;
        
        const sounds = {
            bgm: 'assets/audio/bgm.mp3',
            hit: 'assets/audio/hit.mp3',
            combo: 'assets/audio/combo.mp3',
            error: 'assets/audio/error.mp3'
        };

        const loadBuffer = async (url) => {
            try {
                const response = await fetch(url);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const arrayBuffer = await response.arrayBuffer();
                return await this.ctx.decodeAudioData(arrayBuffer);
            } catch (e) {
                console.warn(`Failed to load sound: ${url}`, e);
                return null;
            }
        };

        try {
            const promises = Object.entries(sounds).map(async ([key, url]) => {
                const buffer = await loadBuffer(url);
                if (buffer) this.buffers[key] = buffer;
            });
            
            await Promise.all(promises);
            this.isLoaded = true;
            console.log('Audio System Loaded');
        } catch (e) {
            console.warn('Critical Audio Failure - Disabling Sound Engine', e);
            this.audioDisabled = true;
        }
    }

    playSound(key, volume = 1.0, pitch = 1.0) {
        if (this.audioDisabled || this.muted || !this.ctx || !this.buffers[key]) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

        try {
            const source = this.ctx.createBufferSource();
            source.buffer = this.buffers[key];
            source.playbackRate.value = pitch;

            const gainNode = this.ctx.createGain();
            gainNode.gain.value = volume;

            source.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            source.start(0);
        } catch (e) {
            // Ignore play errors
        }
    }

    startBGM() {
        if (this.audioDisabled || this.muted || !this.ctx || !this.buffers.bgm) return;
        this.stopBGM();
        
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

        try {
            this.bgmSource = this.ctx.createBufferSource();
            this.bgmSource.buffer = this.buffers.bgm;
            this.bgmSource.loop = true;

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.gain.value = 0.5;

            this.bgmSource.connect(this.bgmGain);
            this.bgmGain.connect(this.ctx.destination);
            this.bgmSource.start(0);
        } catch (e) {
            console.warn('BGM Start Failed', e);
        }
    }

    stopBGM() {
        if (this.bgmSource) {
            try {
                this.bgmSource.stop();
            } catch (e) {}
            this.bgmSource = null;
        }
    }

    setRampage(active) {
        if (this.bgmSource && this.ctx) {
            try {
                const target = active ? 1.15 : 1.0;
                this.bgmSource.playbackRate.cancelScheduledValues(this.ctx.currentTime);
                this.bgmSource.playbackRate.linearRampToValueAtTime(target, this.ctx.currentTime + 0.5);
            } catch (e) {}
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) {
            this.stopBGM();
        } else {
            this.startBGM();
        }
        return this.muted;
    }
}

// ==========================================
// LEADERBOARD SYSTEM
// ==========================================
class Leaderboard {
    constructor() {
        this.storageKey = 'c9_reflex_leaderboard';
        this.scores = this.load();
    }

    load() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            return stored ? JSON.parse(stored) : [];
        } catch (e) {
            return [];
        }
    }

    save(score, combo) {
        try {
            this.scores.push({ score: Math.floor(score), combo: combo.toFixed(1), date: new Date().toISOString() });
            this.scores.sort((a, b) => b.score - a.score);
            this.scores = this.scores.slice(0, 5);
            localStorage.setItem(this.storageKey, JSON.stringify(this.scores));
        } catch (e) {}
    }

    getTop() { return this.scores; }
    isHighScore(score) {
        if (this.scores.length < 5) return true;
        return score > this.scores[this.scores.length - 1].score;
    }
}

// ==========================================
// VISUAL FX
// ==========================================
class Particle {
    constructor() {
        this.active = false;
        this.x = 0; this.y = 0;
        this.vx = 0; this.vy = 0;
        this.life = 0; this.maxLife = 0;
        this.size = 0;
        this.color = '#fff';
    }

    spawn(x, y, color) {
        this.x = x; this.y = y;
        this.color = color;
        const angle = Utils.random(0, Math.PI * 2);
        const speed = Utils.random(100, 400);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = Utils.random(0.5, 1.0);
        this.maxLife = this.life;
        this.size = Utils.random(2, 5);
        this.active = true;
    }

    update(dt) {
        if (!this.active) return;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += CONFIG.GRAVITY * dt;
        this.life -= dt;
        if (this.life <= 0) this.active = false;
    }

    draw(ctx) {
        if (!this.active) return;
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

class Shockwave {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        this.color = color;
        this.radius = 10;
        this.maxRadius = 100;
        this.life = 1.0;
        this.active = true;
    }

    update(dt) {
        if (!this.active) return;
        this.radius += dt * 300;
        this.life -= dt * 2;
        if (this.life <= 0) this.active = false;
    }

    draw(ctx) {
        if (!this.active) return;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = Utils.clamp(this.life, 0, 1);
        ctx.stroke();
    }
}

// ==========================================
// ENTITIES
// ==========================================
class Target {
    constructor(type, x, y, gridIndex) {
        this.type = type; // 'c9', 'jb', 'bug'
        this.x = x;
        this.y = y;
        this.gridIndex = gridIndex; // Track which cell owns this target
        this.radius = type === 'jb' ? 30 : 35;
        this.active = true;
        this.spawnTime = 0;
        this.rotation = 0;
        this.scale = 0;
        
        // Floating Physics
        this.vx = Utils.random(-15, 15); // Reduced movement for grid stability
        this.vy = Utils.random(-15, 15);
        
        if (type === 'c9') {
            this.color = CONFIG.COLORS.BLUE;
            this.points = 10;
        } else if (type === 'jb') {
            this.color = CONFIG.COLORS.ORANGE;
            this.points = 50;
        } else {
            this.color = CONFIG.COLORS.RED;
            this.points = -20;
        }
    }

    update(dt) {
        this.spawnTime += dt;
        this.rotation += dt * 2;
        
        // Subtle float
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Scale in
        if (this.scale < 1) {
            this.scale += dt * 5;
            if (this.scale > 1) this.scale = 1;
        }

        if (this.spawnTime > CONFIG.TARGET_LIFETIME) {
            this.active = false;
            return 'expired';
        }
        return 'active';
    }

    draw(ctx) {
        const pulse = 1 + Math.sin(Date.now() / 200) * 0.1;
        const s = this.scale * pulse;
        
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(s, s);

        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;

        if (this.type === 'c9') {
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 30, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.2;
            ctx.fill();
            ctx.globalAlpha = 1.0;

            ctx.beginPath();
            ctx.moveTo(-10, 0); ctx.lineTo(10, 0);
            ctx.moveTo(0, -10); ctx.lineTo(0, 10);
            ctx.stroke();

        } else if (this.type === 'jb') {
            ctx.rotate(this.rotation);
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 4;
            ctx.strokeRect(-25, -25, 50, 50);
            
            ctx.rotate(-this.rotation * 2);
            ctx.fillStyle = CONFIG.COLORS.BLUE;
            ctx.fillRect(-10, -10, 20, 20);

        } else if (this.type === 'bug') {
            ctx.shadowBlur = 30;
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-20, -20); ctx.lineTo(20, 20);
            ctx.moveTo(20, -20); ctx.lineTo(-20, 20);
            ctx.stroke();
            
            const jx = Utils.random(-2, 2);
            const jy = Utils.random(-2, 2);
            ctx.strokeRect(-25 + jx, -25 + jy, 50, 50);
        }

        ctx.restore();
    }

    checkHit(mx, my) {
        const dist = Math.hypot(this.x - mx, this.y - my);
        return dist < (this.radius * 1.2);
    }
}

// ==========================================
// GAME CONTROLLER
// ==========================================
class Game {
    constructor() {
        try {
            this.canvas = document.getElementById('game-canvas');
            if (!this.canvas) throw new Error('Canvas not found');
            this.ctx = this.canvas.getContext('2d');
            
            // Subsystems
            this.sound = new SoundEngine();
            this.grid = new GridSystem(CONFIG.GRID_ROWS, CONFIG.GRID_COLS);
            this.leaderboard = new Leaderboard();
            
            // Pools
            this.particles = [];
            for(let i=0; i<200; i++) this.particles.push(new Particle());
            
            // State
            this.targets = [];
            this.shockwaves = [];
            this.floatingTexts = []; 
            this.hitMarkers = [];
            
            this.mouse = { x: 0, y: 0, rawX: 0, rawY: 0 };
            this.score = 0;
            this.lives = 3;
            this.combo = 0;
            this.multiplier = 1.0;
            this.timeLeft = CONFIG.GAME_DURATION;
            this.isPlaying = false;
            this.isRampage = false;
            
            this.lastTime = 0;
            this.spawnTimer = 0;
            this.currentSpawnRate = CONFIG.SPAWN_RATE_START;
            
            this.shake = { x: 0, y: 0, strength: 0 };
            this.chromaticAberration = 0;

            // Init
            // We do NOT await here to avoid blocking construction
            // Errors inside init() are caught within the SoundEngine class
            this.sound.init(); 

            this.bindEvents();
            this.resize();
            
            // Start Loop
            requestAnimationFrame(t => this.loop(t));

        } catch (e) {
            console.error('Game Initialization Failed:', e);
            if (window.onerror) window.onerror(e.message, 'script.js', 0, 0, e);
        }
    }

    bindEvents() {
        window.addEventListener('resize', () => this.resize());
        this.canvas.addEventListener('mousemove', e => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.rawX = (e.clientX - rect.left) * (this.canvas.width / rect.width);
            this.mouse.rawY = (e.clientY - rect.top) * (this.canvas.height / rect.height);
        });
        
        this.canvas.addEventListener('mousedown', e => this.onMouseDown(e));
        
        const bindBtn = (id, cb) => {
            const btn = document.getElementById(id);
            if(btn) btn.addEventListener('click', cb);
        };
        
        bindBtn('start-btn', () => this.start());
        bindBtn('restart-btn', () => this.start());
        bindBtn('mute-btn', () => this.toggleMute());
    }

    resize() {
        const dpr = window.devicePixelRatio || 1;
        this.width = window.innerWidth * dpr;
        this.height = window.innerHeight * dpr;
        
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.ctx.scale(1, 1); // We manage scale manually for simplicity or use logic coords
        
        // Pass logical dimensions to grid
        this.grid.resize(this.width, this.height);
    }

    start() {
        this.score = 0;
        this.lives = 3;
        this.combo = 0;
        this.multiplier = 1.0;
        this.timeLeft = CONFIG.GAME_DURATION;
        this.isPlaying = true;
        this.isRampage = false;
        
        // Reset Arrays
        this.targets = [];
        this.shockwaves = [];
        this.floatingTexts = [];
        this.hitMarkers = [];
        this.grid.reset();
        
        this.currentSpawnRate = CONFIG.SPAWN_RATE_START;
        this.spawnTimer = -0.5;
        
        this.sound.startBGM();
        
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('new-high-score-msg').classList.add('hidden');
        this.updateHUD();
        this.renderLives();
    }

    spawnTarget() {
        const pos = this.grid.getSpawnPosition();
        if (!pos) return; // Grid full

        const rand = Math.random();
        let type = 'c9';
        if (rand > 0.9) type = 'bug';
        else if (rand > 0.7) type = 'jb';

        this.targets.push(new Target(type, pos.x, pos.y, pos.gridIndex));
    }

    onMouseDown(e) {
        if (!this.isPlaying) return;

        const mx = this.mouse.rawX;
        const my = this.mouse.rawY;
        let hit = false;

        // Iterate backwards (render order top-to-bottom)
        for (let i = this.targets.length - 1; i >= 0; i--) {
            const target = this.targets[i];
            if (target.checkHit(mx, my)) {
                this.handleHit(target, i);
                hit = true;
                break; // Only hit one
            }
        }

        if (!hit) {
            // ANTI-MASH PENALTY
            this.handleMiss(mx, my);
        }
    }

    handleHit(target, index) {
        // Remove from Grid
        this.grid.release(target.gridIndex);
        this.targets.splice(index, 1);

        // Visuals
        this.shockwaves.push(new Shockwave(target.x, target.y, target.color));
        this.hitMarkers.push({ x: target.x, y: target.y, life: 0.3 });
        this.spawnParticles(target.x, target.y, target.color);
        this.shake.strength = 10;

        if (target.type === 'bug') {
            this.loseLife();
            this.sound.playSound('error', 0.6, 1.0);
            this.chromaticAberration = 1.0;
        } else {
            // Score Logic
            const points = Math.floor(target.points * this.multiplier);
            this.score += points;
            this.combo++;
            this.multiplier = Math.min(4.0, 1.0 + (this.combo * 0.1));
            
            // Floating Text
            this.floatingTexts.push({
                x: target.x, y: target.y - 20,
                text: `+${points}`,
                color: target.color,
                life: 1.0
            });

            // Audio
            if (this.combo > 1 && this.combo % 5 === 0) {
                this.sound.playSound('combo', 0.6, 1.0 + (this.combo * 0.05));
            } else {
                this.sound.playSound('hit', 0.5, 1.0 + (Math.random() * 0.2));
            }
        }
    }

    handleMiss(x, y) {
        this.score -= 100; // Penalty
        this.combo = 0;
        this.multiplier = 1.0;
        
        this.floatingTexts.push({
            x: x, y: y,
            text: "-100",
            color: '#ff003c',
            life: 0.8
        });
        
        this.sound.playSound('error', 0.4, 0.8);
    }

    loseLife() {
        this.lives--;
        this.combo = 0;
        this.multiplier = 1.0;
        this.shake.strength = 30;
        this.renderLives();
        if (this.lives <= 0) this.gameOver();
    }

    spawnParticles(x, y, color) {
        let spawned = 0;
        for (const p of this.particles) {
            if (!p.active) {
                p.spawn(x, y, color);
                spawned++;
                if (spawned >= 10) break;
            }
        }
    }

    loop(timestamp) {
        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
        this.lastTime = timestamp;

        if (this.isPlaying) this.update(dt);
        this.draw();
        requestAnimationFrame(t => this.loop(t));
    }

    update(dt) {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) this.gameOver();

        // Difficulty & Rampage
        if (this.combo >= 10 && !this.isRampage) {
            this.isRampage = true;
            this.sound.setRampage(true);
            document.getElementById('rampage-msg').classList.remove('hidden');
        } else if (this.combo < 10 && this.isRampage) {
            this.isRampage = false;
            this.sound.setRampage(false);
            document.getElementById('rampage-msg').classList.add('hidden');
        }

        // Spawn Logic
        const progress = 1 - (this.timeLeft / CONFIG.GAME_DURATION);
        this.currentSpawnRate = Utils.lerp(CONFIG.SPAWN_RATE_START, CONFIG.SPAWN_RATE_END, progress);
        if (this.isRampage) this.currentSpawnRate *= 0.5;

        this.spawnTimer += dt;
        if (this.spawnTimer > this.currentSpawnRate) {
            this.spawnTarget();
            this.spawnTimer = 0;
        }

        // Update Entities
        for (let i = this.targets.length - 1; i >= 0; i--) {
            const status = this.targets[i].update(dt);
            if (status === 'expired') {
                this.grid.release(this.targets[i].gridIndex); // FREE THE GRID CELL
                if (this.targets[i].type !== 'bug') this.loseLife();
                this.targets.splice(i, 1);
            }
        }

        // Update FX
        this.shockwaves.forEach((s, i) => {
            s.update(dt);
            if (!s.active) this.shockwaves.splice(i, 1);
        });

        this.particles.forEach(p => p.update(dt));

        // Screen FX Decay
        if (this.shake.strength > 0) {
            this.shake.x = (Math.random() - 0.5) * this.shake.strength;
            this.shake.y = (Math.random() - 0.5) * this.shake.strength;
            this.shake.strength -= dt * 50;
            if (this.shake.strength < 0) this.shake.strength = 0;
        }
        if (this.chromaticAberration > 0) {
            this.chromaticAberration -= dt * 2;
            if (this.chromaticAberration < 0) this.chromaticAberration = 0;
        }

        // Mouse Smoothing
        this.mouse.x = Utils.lerp(this.mouse.x, this.mouse.rawX, dt * 20);
        this.mouse.y = Utils.lerp(this.mouse.y, this.mouse.rawY, dt * 20);

        // UI Texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const t = this.floatingTexts[i];
            t.y -= dt * 50;
            t.life -= dt;
            if (t.life <= 0) this.floatingTexts.splice(i, 1);
        }
        // Hit Markers
        for (let i = this.hitMarkers.length - 1; i >= 0; i--) {
            this.hitMarkers[i].life -= dt;
            if (this.hitMarkers[i].life <= 0) this.hitMarkers.splice(i, 1);
        }

        this.updateHUD();
    }

    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Clear
        ctx.fillStyle = CONFIG.COLORS.BG;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        
        // Screen Shake
        if (this.shake.strength > 0) ctx.translate(this.shake.x, this.shake.y);

        // LAYER 1: Background
        this.drawBackground(ctx, w, h);

        // LAYER 2: Game World (Targets)
        // Chromatic Aberration
        if (this.chromaticAberration > 0.1) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.translate(5 * this.chromaticAberration, 0);
            this.drawGameLayer(ctx);
            ctx.restore();
            
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.translate(-5 * this.chromaticAberration, 0);
            this.drawGameLayer(ctx);
            ctx.restore();
        } else {
            this.drawGameLayer(ctx);
        }

        // LAYER 3: FX (Particles, Shockwaves)
        this.drawFXLayer(ctx);

        // LAYER 4: UI (Text, Cursor)
        this.drawUILayer(ctx);

        ctx.restore();
    }

    drawBackground(ctx, w, h) {
        // 3D Grid Effect
        ctx.strokeStyle = this.isRampage ? CONFIG.COLORS.GRID_RAMPAGE : CONFIG.COLORS.GRID;
        ctx.lineWidth = 1;
        
        const time = Date.now() / 1000;
        const offset = (time * 50) % 50;
        
        ctx.beginPath();
        // Horizontal lines (perspective)
        for (let i = 0; i < h; i += 50) {
            const y = i + offset;
            if(y > h) continue;
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
        }
        // Vertical lines (perspective fan)
        const cx = w / 2;
        for (let i = -w; i < w * 2; i += 100) {
            ctx.moveTo(i, h);
            ctx.lineTo(cx + (i - cx) * 0.2, 0);
        }
        ctx.stroke();

        // Vignette
        const grad = ctx.createRadialGradient(w/2, h/2, h/3, w/2, h/2, h);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(1, 'rgba(0,0,0,0.8)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }

    drawGameLayer(ctx) {
        this.targets.forEach(t => t.draw(ctx));
    }

    drawFXLayer(ctx) {
        // Shockwaves
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.shockwaves.forEach(s => s.draw(ctx));
        this.particles.forEach(p => p.draw(ctx));
        ctx.restore();
    }

    drawUILayer(ctx) {
        // Hit Markers
        ctx.save();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 10;
        this.hitMarkers.forEach(m => {
            ctx.globalAlpha = Utils.clamp(m.life / 0.3, 0, 1);
            const size = 8;
            ctx.beginPath();
            ctx.moveTo(m.x - size, m.y - size); ctx.lineTo(m.x + size, m.y + size);
            ctx.moveTo(m.x + size, m.y - size); ctx.lineTo(m.x - size, m.y + size);
            ctx.stroke();
        });
        ctx.restore();

        // Floating Text
        ctx.save();
        ctx.font = "bold 24px 'Courier New'";
        ctx.textAlign = 'center';
        this.floatingTexts.forEach(t => {
            ctx.fillStyle = t.color;
            ctx.globalAlpha = Utils.clamp(t.life, 0, 1);
            ctx.fillText(t.text, t.x, t.y);
        });
        ctx.restore();

        // Cursor
        ctx.save();
        ctx.strokeStyle = CONFIG.COLORS.BLUE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.mouse.x, this.mouse.y, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(this.mouse.x, this.mouse.y - 15); ctx.lineTo(this.mouse.x, this.mouse.y + 15);
        ctx.moveTo(this.mouse.x - 15, this.mouse.y); ctx.lineTo(this.mouse.x + 15, this.mouse.y);
        ctx.stroke();
        ctx.restore();
    }

    updateHUD() {
        const scoreEl = document.getElementById('score');
        if (scoreEl) scoreEl.textContent = this.score;

        const timerEl = document.getElementById('timer');
        if (timerEl) timerEl.textContent = Math.ceil(this.timeLeft);

        const comboEl = document.getElementById('combo-display');
        if (comboEl) comboEl.textContent = `x${this.multiplier.toFixed(1)}`;
    }

    renderLives() {
        const container = document.getElementById('lives-display');
        if(container) {
            container.innerHTML = '';
            for (let i = 0; i < this.lives; i++) {
                const pip = document.createElement('div');
                pip.className = 'life-pip active';
                container.appendChild(pip);
            }
        }
    }

    toggleMute() {
        const isMuted = this.sound.toggleMute();
        const btn = document.getElementById('mute-btn');
        if (btn) {
            btn.textContent = isMuted ? 'AUDIO: OFF' : 'AUDIO: ON';
            btn.classList.toggle('muted', isMuted);
        }
    }

    gameOver() {
        this.isPlaying = false;
        this.sound.stopBGM();
        
        document.getElementById('game-over-screen').classList.remove('hidden');
        document.getElementById('final-score').textContent = Math.floor(this.score);
        document.getElementById('final-combo').textContent = `x${this.multiplier.toFixed(1)}`;
        
        const isHigh = this.leaderboard.isHighScore(this.score);
        if (isHigh) {
            this.leaderboard.save(this.score, this.multiplier);
            document.getElementById('new-high-score-msg').classList.remove('hidden');
        }
        this.renderLeaderboard();
        
        let msg = "STATUS: UNKNOWN";
        if (this.score > 5000) msg = "STATUS: GODLIKE";
        else if (this.score > 3000) msg = "STATUS: PRO PLAYER";
        else msg = "STATUS: NEED PRACTICE";
        document.getElementById('performance-msg').textContent = msg;
    }

    renderLeaderboard() {
        const tbody = document.getElementById('leaderboard-body');
        if(!tbody) return;
        tbody.innerHTML = '';
        const scores = this.leaderboard.getTop();
        
        scores.forEach((entry, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>#${index + 1}</td><td>${entry.score}</td><td>x${entry.combo}</td>`;
            tbody.appendChild(tr);
        });
    }
}

// ==========================================
// BOOTSTRAP
// ==========================================
window.onload = () => {
    try {
        const game = new Game();
    } catch (e) {
        console.error('Bootstrap Failed:', e);
    }
};