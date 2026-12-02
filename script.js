
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const $ = id => document.getElementById(id);

let gameState = "menu";
let level = 1;
let score = 0;
let energy = 10;
let elapsed = 0;
let timeLeft = 60;
let lastTime = 0;
let selectedServer = 0;

let servers = [];
let attacks = [];
let particles = [];
let stars = [];

const MAX_HEALTH = 100;
const SHIELD_COST = 2;
const SHIELD_DURATION = 5;

function createStars() {
    stars = [];

    for (let i = 0; i < 100; i++) {
        stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            size: Math.random() * 2,
            alpha: Math.random()
        });
    }
}

function createServers() {
    servers = [];

    const positions = level === 1
        ? [[480, 390]]
        : [[300, 390], [660, 390]];

    positions.forEach((pos, i) => {
        servers.push({
            x: pos[0],
            y: pos[1],
            health: MAX_HEALTH,
            shield: 0,
            id: i
        });
    });

    selectedServer = 0;
}

function setupLevel() {
    createServers();

    attacks = [];
    particles = [];

    elapsed = 0;
    timeLeft = level === 1 ? 45 : 60;

    energy = level === 1 ? 10 : 14;

    $("level").textContent = level;

    $("mission").textContent = level === 1
        ? "MISSION: PROTECT THE MAIN SERVER"
        : "MISSION: PROTECT BOTH SERVERS";

    updateHUD();
}

function startGame() {
    level = 1;
    score = 0;

    setupLevel();

    gameState = "playing";
    $("overlay").classList.add("hidden");

    lastTime = performance.now();
}

function restartGame() {
    startGame();
}

$("startBtn").addEventListener("click", startGame);
$("restartBtn").addEventListener("click", restartGame);

$("allocateBtn").addEventListener("click", allocateShield);

// SERVER SELECTION

canvas.addEventListener("click", e => {
    if (gameState !== "playing") return;

    const rect = canvas.getBoundingClientRect();

    const x = (e.clientX - rect.left) * W / rect.width;
    const y = (e.clientY - rect.top) * H / rect.height;

    servers.forEach((server, i) => {
        const dx = x - server.x;
        const dy = y - server.y;

        if (Math.hypot(dx, dy) < 65) {
            selectedServer = i;
            updateHUD();
        }
    });
});

// SHIELD ALLOCATION

function allocateShield() {
    if (gameState !== "playing") return;

    if (energy < SHIELD_COST) {
        $("status").textContent = "INSUFFICIENT ENERGY";
        return;
    }

    const server = servers[selectedServer];

    if (!server || server.health <= 0) return;

    energy -= SHIELD_COST;
    server.shield = SHIELD_DURATION;

    createParticles(
        server.x,
        server.y - 25,
        "#00e5ff",
        20
    );

    $("status").textContent = "SHIELD ACTIVATED";

    updateHUD();
}

// SPAWN ATTACKS

let spawnTimer = 0;

function spawnAttack() {
    const serverIndex = Math.floor(
        Math.random() * servers.length
    );

    const target = servers[serverIndex];

    const angle = Math.random() * Math.PI * 2;

    const distance = 340;

    attacks.push({
        x: target.x + Math.cos(angle) * distance,
        y: target.y + Math.sin(angle) * distance,

        target: serverIndex,

        speed: level === 1 ? 95 : 135,

        radius: 10,

        damage: level === 1 ? 15 : 20,

        color: level === 1 ? "#ff456a" : "#ff3355"
    });
}

// PARTICLES

function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x,
            y,
            dx: (Math.random() - .5) * 200,
            dy: (Math.random() - .5) * 200,
            life: .5 + Math.random() * .5,
            color
        });
    }
}

// UPDATE

function update(dt) {
    if (gameState !== "playing") return;

    elapsed += dt;
    timeLeft -= dt;

    if (timeLeft <= 0) {
        timeLeft = 0;
        endGame(true);
        return;
    }

    spawnTimer -= dt;

    const spawnRate = level === 1 ? 2.5 : 1.3;

    if (spawnTimer <= 0) {
        spawnAttack();
        spawnTimer = spawnRate;
    }

    // UPDATE SHIELDS

    servers.forEach(server => {
        server.shield = Math.max(0, server.shield - dt);
    });

    // UPDATE ATTACKS

    attacks = attacks.filter(attack => {
        const target = servers[attack.target];

        if (!target || target.health <= 0) return false;

        const dx = target.x - attack.x;
        const dy = target.y - attack.y;

        const distance = Math.hypot(dx, dy) || 1;

        attack.x += dx / distance * attack.speed * dt;
        attack.y += dy / distance * attack.speed * dt;

        // ATTACK REACHES SERVER

        if (distance < 25) {

            if (target.shield > 0) {
                score += 50;

                createParticles(
                    target.x,
                    target.y,
                    "#00e5ff",
                    15
                );
            } else {
                target.health -= attack.damage;

                createParticles(
                    target.x,
                    target.y,
                    "#ff456a",
                    12
                );

                $("status").textContent = "SERVER UNDER ATTACK";
            }

            return false;
        }

        return true;
    });

    // UPDATE PARTICLES

    particles = particles.filter(p => {
        p.x += p.dx * dt;
        p.y += p.dy * dt;
        p.life -= dt;

        return p.life > 0;
    });

    // CHECK SERVER HEALTH

    if (servers.some(server => server.health <= 0)) {
        endGame(false);
        return;
    }

    updateHUD();
}

// HUD

function updateHUD() {
    $("score").textContent = score;
    $("energy").textContent = energy;

    $("timer").textContent = formatTime(timeLeft);

    $("level").textContent = level;
}

function formatTime(time) {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(seconds).padStart(2, "0")
    );
}

// WIN / LOSE

function endGame(won) {
    gameState = won ? "won" : "lost";

    $("overlay").classList.remove("hidden");

    if (won && level === 1) {
        $("overlayTitle").textContent = "LEVEL 1 COMPLETE";
        $("overlaySubtitle").textContent = "NEXT: DUAL SERVER DEFENSE";

        $("overlayDescription").innerHTML =
            "Your first server survived!<br>" +
            "The next mission will have two targets.<br><br>" +
            "Press continue to begin Level 2.";

        $("startBtn").textContent = "CONTINUE";

        $("startBtn").onclick = () => {
            level = 2;
            setupLevel();

            gameState = "playing";
            $("overlay").classList.add("hidden");

            lastTime = performance.now();
        };

        return;
    }

    $("overlayTitle").textContent =
        won ? "NETWORK SECURED" : "SYSTEM BREACHED";

    $("overlaySubtitle").textContent =
        won ? "MISSION ACCOMPLISHED" : "DEFENSE FAILED";

    $("overlayDescription").innerHTML =
        (won
            ? "All servers survived the cyberattack!"
            : "Your server network has been compromised."
        ) +
        "<br><br>FINAL SCORE: " + score;

    $("startBtn").textContent = "PLAY AGAIN";
    $("startBtn").onclick = startGame;
}

// BACKGROUND

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, W, H);

    gradient.addColorStop(0, "#08182e");
    gradient.addColorStop(1, "#10102a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // GRID

    ctx.strokeStyle = "#00bfff12";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    // STARS / DATA POINTS

    stars.forEach(star => {
        ctx.globalAlpha = star.alpha;

        ctx.fillStyle = "#8bdfff";

        ctx.fillRect(
            star.x,
            star.y,
            star.size,
            star.size
        );
    });

    ctx.globalAlpha = 1;

    // NETWORK CONNECTIONS

    ctx.strokeStyle = "#00e5ff35";
    ctx.lineWidth = 2;

    servers.forEach(server => {
        ctx.beginPath();
        ctx.moveTo(W / 2, 80);
        ctx.lineTo(server.x, server.y);
        ctx.stroke();
    });

    // CONTROL CENTER

    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 13px Orbitron";

    ctx.fillText("CENTRAL SECURITY NETWORK", 20, 30);

    ctx.fillStyle = "#7794b7";
    ctx.font = "10px Inter";

    ctx.fillText("THREAT MONITORING ACTIVE", 20, 48);
}

// CENTRAL HUB

function drawHub() {
    ctx.save();

    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 25;

    ctx.fillStyle = "#102f49";
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(W / 2, 80, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 15px Orbitron";
    ctx.textAlign = "center";

    ctx.fillText("CORE", W / 2, 85);

    ctx.restore();

    ctx.textAlign = "left";
}

// SERVERS

function drawServers() {
    servers.forEach((server, i) => {
        const x = server.x;
        const y = server.y;

        ctx.save();

        // SELECTION RING

        if (selectedServer === i) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;

            ctx.beginPath();
            ctx.arc(x, y, 62, 0, Math.PI * 2);
            ctx.stroke();
        }

        // SHIELD

        if (server.shield > 0) {
            ctx.strokeStyle = "#00e5ff";
            ctx.lineWidth = 4;

            ctx.shadowColor = "#00e5ff";
            ctx.shadowBlur = 25;

            ctx.beginPath();
            ctx.arc(x, y, 55, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00e5ff";

        // SERVER BODY

        ctx.fillStyle = "#142f4d";
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 3;

        ctx.fillRect(x - 30, y - 35, 60, 70);
        ctx.strokeRect(x - 30, y - 35, 60, 70);

        // SERVER LIGHTS

        for (let i = 0; i < 3; i++) {
            ctx.fillStyle = "#00e5ff";

            ctx.fillRect(
                x - 18,
                y - 23 + i * 19,
                36,
                5
            );
        }

        ctx.shadowBlur = 0;

        // SERVER LABEL

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px Orbitron";
        ctx.textAlign = "center";

        ctx.fillText("SERVER " + (i + 1), x, y + 58);

        // HEALTH BAR

        ctx.fillStyle = "#25344a";
        ctx.fillRect(x - 35, y + 68, 70, 7);

        ctx.fillStyle = server.health > 40
            ? "#36ff9a"
            : "#ff456a";

        ctx.fillRect(
            x - 35,
            y + 68,
            70 * Math.max(0, server.health) / 100,
            7
        );

        ctx.restore();
    });
}

// ATTACKS

function drawAttacks() {
    attacks.forEach(attack => {
        ctx.save();

        ctx.shadowColor = "#ff3355";
        ctx.shadowBlur = 25;

        ctx.fillStyle = attack.color;

        ctx.beginPath();
        ctx.arc(
            attack.x,
            attack.y,
            attack.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.restore();
    });
}

// PARTICLES

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.min(1, p.life * 2);

        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

// MAIN RENDER

function draw() {
    drawBackground();
    drawHub();
    drawServers();
    drawAttacks();
    drawParticles();
}

// MAIN LOOP

function loop(timestamp) {
    const dt = Math.min(
        (timestamp - lastTime) / 1000,
        0.033
    );

    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// INITIALIZE

createStars();
setupLevel();

gameState = "menu";

requestAnimationFrame(timestamp => {
    lastTime = timestamp;
    loop(timestamp);
});
