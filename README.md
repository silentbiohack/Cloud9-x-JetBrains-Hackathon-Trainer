# Cloud9 x JetBrains Hackathon Trainer - HYPERDRIVE

A high-performance reflex training tool designed for esports athletes, featuring deterministic spawning mechanics and a low-latency audio engine. Built with vanilla JavaScript for maximum performance and zero dependencies.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-green.svg)

## 🎮 Mission Brief

Your objective is to maximize your APM (Actions Per Minute) and accuracy.
*   **Target Acquisition**: Click **BLUE** & **ORANGE** targets.
*   **Threat Avoidance**: Do NOT click **RED BUGS** (Penalty: Life loss).
*   **Precision**: Missed clicks incur a score penalty (-100) and reset your combo (Anti-Mash System).
*   **Rampage Mode**: Build a combo to trigger dynamic audio pitch shifts and visual intensity.

## ⚡ Key Features

### 1. Esports-Grade Precision
*   **Spatial Grid Spawning**: A custom `GridSystem` ensures targets never overlap, providing a fair and deterministic aim environment.
*   **Anti-Mash Mechanic**: Penalizes indiscriminate clicking to enforce disciplined aiming.
*   **High-DPI Rendering**: Automatic scaling for Retina/4K displays ensures crisp visuals.

### 2. Advanced Audio Engine
*   **Web Audio API**: Replaces standard HTML5 Audio for millisecond-level latency.
*   **Dynamic Pitch Shifting**: BGM and SFX pitch scales with your combo counter (Rampage Mode).
*   **Buffer Pooling**: Pre-decoded audio buffers prevent garbage collection stutters during gameplay.

### 3. Visual Polish ("The Juice")
*   **Layered Rendering Pipeline**: Strict Z-indexing for Background, Game, FX, and UI layers.
*   **Post-Processing**: CSS-based CRT scanlines, vignette, and chromatic aberration effects.
*   **Particle System**: Object-pooled particle explosions for hit feedback without memory leaks.

## 🛠️ Technical Architecture

The project follows a clean MVC-inspired structure with no external libraries.

```
c3po/
├── assets/
│   └── audio/          # Optimized MP3 assets
├── css/
│   └── style.css       # Neon UI styling & animations
├── js/
│   └── script.js       # Game Engine (Game Loop, GridSystem, SoundEngine)
└── index.html          # Entry point
```

### Core Classes
*   `Game`: Manages the main loop (rAF), state machine, and rendering layers.
*   `GridSystem`: Handles spatial hashing and collision-free coordinate generation.
*   `SoundEngine`: Wraps `AudioContext` for safe, robust, and rich audio playback.
*   `Particle`: Reusable visual entities for high-performance FX.

## 🚀 Installation & Usage

1.  **Clone the repository**
    ```bash
    git clone https://github.com/silentbiohack/Cloud9-x-JetBrains-Hackathon-Trainer.git
    ```
2.  **Run locally**
    Since the game uses the Web Audio API and ES6 modules, it requires a local server to avoid CORS policies.
    ```bash
    # Python 3
    python -m http.server 8000
    
    # OR Node.js (http-server)
    npx http-server .
    ```
3.  **Play**
    Open `http://localhost:8000` in your browser.

## ⌨️ Controls

*   **Mouse**: Aim & Shoot
*   **Interface**:
    *   `START MISSION`: Begin a new session.
    *   `AUDIO`: Toggle sound on/off.

## 🏆 Leaderboard

Scores are persisted locally using `localStorage`. Compete against your past self to reach "GODLIKE" status (>5000 points).

---
*Built for the Cloud9 x JetBrains Hackathon.*
