const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TANK_SIZE = 40;
const BULLET_SIZE = 5;
const ENEMY_SIZE = 35;
const BULLET_SPEED = 7;
const PLAYER_SPEED = 3;
const ENEMY_SPEED = 1.5;

let gameState = {
    running: false,
    paused: false,
    score: 0,
    lives: 3,
    level: 1,
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    keys: {},
    lastShot: 0,
    shootCooldown: 300
};

class Tank {
    constructor(x, y, color, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.width = isPlayer ? TANK_SIZE : ENEMY_SIZE;
        this.height = isPlayer ? TANK_SIZE : ENEMY_SIZE;
        this.color = color;
        this.direction = 0;
        this.speed = isPlayer ? PLAYER_SPEED : ENEMY_SPEED;
        this.isPlayer = isPlayer;
        this.lastShot = 0;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.direction);

        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        ctx.fillStyle = this.isPlayer ? '#1a1a1a' : '#660000';
        ctx.fillRect(-this.width / 2 + 5, -this.height / 2 + 5, this.width - 10, this.height - 10);

        ctx.fillStyle = this.color;
        ctx.fillRect(-5, -this.height / 2 - 10, 10, 15);

        ctx.restore();
    }

    move(dx, dy) {
        const newX = this.x + dx;
        const newY = this.y + dy;

        if (newX >= 0 && newX <= canvas.width - this.width &&
            newY >= 0 && newY <= canvas.height - this.height) {
            this.x = newX;
            this.y = newY;
        }
    }

    shoot() {
        const now = Date.now();
        if (now - this.lastShot < gameState.shootCooldown) return null;

        this.lastShot = now;
        const bulletX = this.x + this.width / 2;
        const bulletY = this.y + this.height / 2;

        return new Bullet(bulletX, bulletY, this.direction, this.isPlayer);
    }
}

class Bullet {
    constructor(x, y, direction, isPlayerBullet) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.speed = BULLET_SPEED;
        this.size = BULLET_SIZE;
        this.isPlayerBullet = isPlayerBullet;
    }

    draw() {
        ctx.fillStyle = this.isPlayerBullet ? '#ffff00' : '#ff0000';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }

    update() {
        this.x += Math.sin(this.direction) * this.speed;
        this.y -= Math.cos(this.direction) * this.speed;
    }

    isOffScreen() {
        return this.x < 0 || this.x > canvas.width ||
               this.y < 0 || this.y > canvas.height;
    }
}

function initGame() {
    gameState.player = new Tank(canvas.width / 2 - TANK_SIZE / 2,
                                 canvas.height - TANK_SIZE - 20,
                                 '#00ff00', true);
    gameState.enemies = [];
    gameState.bullets = [];
    gameState.enemyBullets = [];

    spawnEnemies();
}

function spawnEnemies() {
    const enemyCount = 3 + gameState.level;
    for (let i = 0; i < enemyCount; i++) {
        const x = Math.random() * (canvas.width - ENEMY_SIZE);
        const y = Math.random() * (canvas.height / 3);
        gameState.enemies.push(new Tank(x, y, '#ff0000', false));
    }
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function checkBulletCollision(bullet, tank) {
    return bullet.x > tank.x && bullet.x < tank.x + tank.width &&
           bullet.y > tank.y && bullet.y < tank.y + tank.height;
}

function updateGame() {
    if (!gameState.running || gameState.paused) return;

    if (gameState.keys['w']) {
        gameState.player.move(0, -gameState.player.speed);
        gameState.player.direction = 0;
    }
    if (gameState.keys['s']) {
        gameState.player.move(0, gameState.player.speed);
        gameState.player.direction = Math.PI;
    }
    if (gameState.keys['a']) {
        gameState.player.move(-gameState.player.speed, 0);
        gameState.player.direction = -Math.PI / 2;
    }
    if (gameState.keys['d']) {
        gameState.player.move(gameState.player.speed, 0);
        gameState.player.direction = Math.PI / 2;
    }
    if (gameState.keys[' ']) {
        const bullet = gameState.player.shoot();
        if (bullet) {
            gameState.bullets.push(bullet);
        }
    }

    gameState.enemies.forEach(enemy => {
        const dx = gameState.player.x - enemy.x;
        const dy = gameState.player.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 100) {
            enemy.move(dx / distance * enemy.speed, dy / distance * enemy.speed);
        }

        enemy.direction = Math.atan2(dx, -dy);

        if (Math.random() < 0.01) {
            const bullet = enemy.shoot();
            if (bullet) {
                gameState.enemyBullets.push(bullet);
            }
        }
    });

    gameState.bullets = gameState.bullets.filter(bullet => {
        bullet.update();
        if (bullet.isOffScreen()) return false;

        for (let i = gameState.enemies.length - 1; i >= 0; i--) {
            if (checkBulletCollision(bullet, gameState.enemies[i])) {
                gameState.enemies.splice(i, 1);
                gameState.score += 100;
                updateScore();
                return false;
            }
        }
        return true;
    });

    gameState.enemyBullets = gameState.enemyBullets.filter(bullet => {
        bullet.update();
        if (bullet.isOffScreen()) return false;

        if (checkBulletCollision(bullet, gameState.player)) {
            gameState.lives--;
            updateLives();
            if (gameState.lives <= 0) {
                endGame();
            }
            return false;
        }
        return true;
    });

    if (gameState.enemies.length === 0) {
        gameState.level++;
        updateLevel();
        spawnEnemies();
    }
}

function drawGame() {
    ctx.fillStyle = '#2d2d2d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 40) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }

    if (gameState.player) {
        gameState.player.draw();
    }

    gameState.enemies.forEach(enemy => enemy.draw());
    gameState.bullets.forEach(bullet => bullet.draw());
    gameState.enemyBullets.forEach(bullet => bullet.draw());
}

function gameLoop() {
    updateGame();
    drawGame();
    requestAnimationFrame(gameLoop);
}

function startGame() {
    gameState.running = true;
    gameState.paused = false;
    gameState.score = 0;
    gameState.lives = 3;
    gameState.level = 1;

    updateScore();
    updateLives();
    updateLevel();

    initGame();

    document.getElementById('startBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    document.getElementById('gameOver').classList.add('hidden');
}

function pauseGame() {
    gameState.paused = !gameState.paused;
    document.getElementById('pauseBtn').textContent = gameState.paused ? '继续' : '暂停';
}

function restartGame() {
    startGame();
}

function endGame() {
    gameState.running = false;
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('gameOver').classList.remove('hidden');
    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
}

function updateScore() {
    document.getElementById('score').textContent = gameState.score;
}

function updateLives() {
    document.getElementById('lives').textContent = gameState.lives;
}

function updateLevel() {
    document.getElementById('level').textContent = gameState.level;
}

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', pauseGame);
document.getElementById('restartBtn').addEventListener('click', restartGame);
document.getElementById('playAgainBtn').addEventListener('click', startGame);

document.addEventListener('keydown', (e) => {
    gameState.keys[e.key.toLowerCase()] = true;

    if (e.key.toLowerCase() === 'p') {
        pauseGame();
    }
    if (e.key.toLowerCase() === 'r') {
        restartGame();
    }
});

document.addEventListener('keyup', (e) => {
    gameState.keys[e.key.toLowerCase()] = false;
});

gameLoop();
