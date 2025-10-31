const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const W = canvas.width;
const H = canvas.height;

const lens = { x: W * 0.5, y: H * 0.35, r: 45 };
const focal = 80; // distância da lente até o foco

let isMouseDown = false;
let heat = 0; // carrega calor para chamar o raio
let ants = [];
let smokeParticles = [];
let score = 0;
let targetAnts = 28;
let infiniteMode = true;
let running = true;
let timeLeft = 30.0; // segundos
let lastTs = 0;

function rand(min, max){ return Math.random() * (max - min) + min; }

function spawnAnts(qtd){
    ants = [];
    for(let i=0;i<qtd;i++){
        ants.push({
            x: rand(24, W-24),
            y: rand(24, H-24),
            vx: rand(-0.6, 0.6),
            vy: rand(-0.6, 0.6),
            alive: true,
            burning: 0
        });
    }
}

function resetGame(){
    heat = 0;
    smokeParticles = [];
    score = 0;
    spawnAnts(targetAnts); // espalha várias formigas
    running = true;
    timeLeft = 30.0;
}

// entrada do mouse
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    lens.x = e.clientX - rect.left;
    lens.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', () => { isMouseDown = true; });
canvas.addEventListener('mouseup', () => { isMouseDown = false; });
let mouse = {x: W*0.5, y: H*0.35};
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});
canvas.addEventListener('click', () => {
    if(!running) return;
    // pontua apenas se clicar sobre formiga que esteja dentro do foco
    // agora: clique efetivo acontece no FOCO (ponta do raio)
    const focus = getFocus();
    for(const a of ants){
        if(!a.alive) continue;
        const dfocus = Math.hypot(a.x - focus.x, a.y - focus.y);
        if(dfocus < 18){
            a.alive = false;
            score += 1;
            for(let i=0;i<6;i++){
                smokeParticles.push({ x:a.x+rand(-4,4), y:a.y+rand(-4,4), size: rand(2,6), alpha: 1, vy: -rand(0.3,0.8) });
            }
            break;
        }
    }
});

document.getElementById('restart').addEventListener('click', resetGame);
const antCountInput = document.getElementById('antCount');
const antCountValue = document.getElementById('antCountValue');
const infiniteCheckbox = document.getElementById('infiniteMode');

antCountInput.addEventListener('input', () => {
    targetAnts = parseInt(antCountInput.value, 10);
    antCountValue.textContent = String(targetAnts);
    if(!infiniteMode){
        // se não for infinito, apenas ajusta na próxima reinicialização
        return;
    }
    // modo infinito: preenche até atingir o alvo
    ensureAntPopulation();
});

infiniteCheckbox.addEventListener('change', () => {
    infiniteMode = !!infiniteCheckbox.checked;
    if(infiniteMode){ ensureAntPopulation(); }
});

function drawBackground(){
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#fff9d6');
    g.addColorStop(0.6,'#ffffff');
    g.addColorStop(1,'#f6f7fb');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,W,H);
}

function drawSunAndRays(){
    const sunX = 70, sunY = 60, sunR = 28;
    ctx.beginPath(); ctx.fillStyle = '#ffd84d'; ctx.arc(sunX, sunY, sunR, 0, Math.PI*2); ctx.fill();
    ctx.save(); ctx.globalAlpha = 0.12;
    for(let x = sunX-200; x < W+200; x+=18){
        ctx.beginPath(); ctx.moveTo(x, sunY+sunR-6);
        ctx.lineTo(x + (lens.x - sunX)*0.04, H);
        ctx.lineWidth = 2; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
    }
    ctx.restore();

    // raios entrando na lente e sendo refratados até o foco
    const focus = getFocus();
    const steps = 10;
    for(let i=0;i<steps;i++){
        const ang = (i/steps) * Math.PI*2;
        const lx = lens.x + Math.cos(ang)*lens.r;
        const ly = lens.y + Math.sin(ang)*lens.r;
        // raio do sol até a borda da lente
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffd84d';
        ctx.beginPath(); ctx.moveTo(sunX, sunY); ctx.lineTo(lx, ly); ctx.stroke();
        // raio refratado da lente ao foco
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = 'rgba(255,220,120,0.7)';
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(focus.x, focus.y); ctx.stroke();
        ctx.restore();
    }
}

function drawLens(){
    ctx.save();
    // sombra suave
    ctx.beginPath(); ctx.fillStyle='rgba(0,0,0,0.09)';
    ctx.ellipse(lens.x+6, lens.y+10, lens.r*0.9, lens.r*0.6, 0, 0, Math.PI*2); ctx.fill();

    // cabo da lupa (ângulo levemente para baixo/direita)
    const angle = Math.atan2(mouse.y - lens.y, mouse.x - lens.x) + Math.PI*0.2;
    ctx.translate(lens.x, lens.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#5c5f66';
    ctx.lineCap = 'round';
    ctx.moveTo(lens.r-6, 0);
    ctx.lineTo(lens.r+70, 0);
    ctx.stroke();
    // detalhe do cabo
    ctx.lineWidth = 6; ctx.strokeStyle = '#41454a';
    ctx.beginPath(); ctx.moveTo(lens.r+8, 0); ctx.lineTo(lens.r+64, 0); ctx.stroke();
    ctx.rotate(-angle); // volta rotação
    ctx.translate(-lens.x, -lens.y);

    // aro metálico externo
    ctx.beginPath(); ctx.lineWidth = 8; ctx.strokeStyle = '#7d8796';
    ctx.arc(lens.x, lens.y, lens.r+2, 0, Math.PI*2); ctx.stroke();
    // aro interno
    ctx.beginPath(); ctx.lineWidth = 3; ctx.strokeStyle = '#c8d2e0';
    ctx.arc(lens.x, lens.y, lens.r-3, 0, Math.PI*2); ctx.stroke();

    // vidro com leve tonalidade e brilho
    const grad = ctx.createRadialGradient(
        lens.x - lens.r*0.35, lens.y - lens.r*0.35, lens.r*0.25,
        lens.x, lens.y, lens.r
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(205,230,255,0.12)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r-4, 0, Math.PI*2); ctx.fill();

    // reflexo do vidro
    ctx.save();
    ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r-6, 0, Math.PI*2);
    ctx.clip();
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(lens.x - lens.r*0.25, lens.y - lens.r*0.35, lens.r*0.55, lens.r*0.25, -0.7, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
}

function getFocus(){
    return { x: lens.x, y: lens.y + focal };
}

function drawFocus(){
    const focus = getFocus();
    ctx.save();
    ctx.beginPath(); ctx.fillStyle='rgba(255,210,90,0.14)';
    ctx.arc(focus.x, focus.y, 24 + Math.min(16, heat*0.4), 0, Math.PI*2); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle='rgba(255,210,60,0.8)';
    const steps = 12;
    for(let i=0;i<steps;i++){
        const angle = (i/steps)*Math.PI*2;
        const lx = lens.x + Math.cos(angle)*(lens.r*0.8);
        const ly = lens.y + Math.sin(angle)*(lens.r*0.8);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(focus.x, focus.y); ctx.stroke();
    }
    ctx.beginPath(); ctx.fillStyle='rgba(255,200,60,0.95)';
    ctx.arc(focus.x, focus.y, 4, 0, Math.PI*2); ctx.fill();
    // cursor visual travado no foco (retículo)
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(20,32,60,0.8)';
    ctx.beginPath(); ctx.moveTo(focus.x-10, focus.y); ctx.lineTo(focus.x+10, focus.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(focus.x, focus.y-10); ctx.lineTo(focus.x, focus.y+10); ctx.stroke();
    ctx.restore();
}

function drawAnt(ant){
    if(!ant.alive) return;
    ctx.save(); ctx.translate(ant.x, ant.y);
    ctx.beginPath(); ctx.fillStyle='#1f2937'; ctx.ellipse(0,0,8,6,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-8,0,5,4,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10,0,4,3,0,0,Math.PI*2); ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle='#0f1724';
    for(let i=-1;i<=1;i++){
        ctx.beginPath(); ctx.moveTo(-5, i*2); ctx.lineTo(-13, i*5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i*2); ctx.lineTo(6, i*5); ctx.stroke();
    }
    if(ant.burning>0){
        const p = Math.min(1, ant.burning/100);
        ctx.globalAlpha = 0.4 * p;
        ctx.beginPath(); ctx.fillStyle='rgba(255,100,20,0.9)';
        ctx.ellipse(0,0,10 + p*8,6 + p*6,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
    }
    ctx.restore();
}

function updateAnts(){
    const focus = getFocus();
    for(const a of ants){
        if(!a.alive) continue;
        a.x += a.vx; a.y += a.vy;
        if(a.x < 12 || a.x > W-12) a.vx *= -1;
        if(a.y < 12 || a.y > H-12) a.vy *= -1;

        const dx = a.x - focus.x;
        const dy = a.y - focus.y;
        const d2 = dx*dx + dy*dy;
        const radius = 26 + heat*0.6; // mais quente = maior área
        if(d2 < radius*radius){
            a.burning += 0.8 + heat*0.12; // queima mais rápido com calor acumulado
            if(Math.random() < 0.2){
                smokeParticles.push({ x:a.x+rand(-2,2), y:a.y+rand(-2,2), size: rand(2,5), alpha: 0.9, vy: -rand(0.2,0.6) });
            }
            if(a.burning >= 100){
                a.alive = false;
                score += 1; // pontua também ao queimar
                for(let i=0;i<6;i++){
                    smokeParticles.push({ x:a.x+rand(-4,4), y:a.y+rand(-4,4), size: rand(2,6), alpha: 1, vy: -rand(0.3,0.8) });
                }
            }
        } else {
            a.burning = Math.max(0, a.burning - 0.2);
        }
    }
}

function ensureAntPopulation(){
    const alive = ants.filter(a=>a.alive).length;
    const missing = Math.max(0, targetAnts - alive);
    // adiciona em lotes para não travar
    const toAdd = Math.min(missing, 20);
    for(let i=0;i<toAdd;i++){
        ants.push({
            x: rand(24, W-24), y: rand(24, H-24),
            vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.6),
            alive: true, burning: 0
        });
    }
}

function drawSmoke(){
    for(const p of smokeParticles){
        ctx.beginPath(); ctx.globalAlpha = p.alpha*0.9;
        ctx.fillStyle='rgba(120,120,130,0.9)';
        ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function updateSmoke(){
    for(const p of smokeParticles){
        p.y += p.vy; p.alpha -= 0.01; p.size += 0.02;
    }
    smokeParticles = smokeParticles.filter(p => p.alpha > 0.02);
}

function castLightning(){
    const focus = getFocus();
    // cria um feixe do topo até o foco
    const pathPoints = [];
    const segments = 12;
    let x = focus.x;
    let y = 0;
    for(let i=0;i<=segments;i++){
        const ty = (i/segments) * focus.y;
        const tx = focus.x + Math.sin(i*0.8 + Math.random()*0.6) * (10 + 14*(1 - i/segments));
        pathPoints.push({x: tx, y: ty});
    }
    beams.push({ points: pathPoints, life: 12 });

    // dano nas formigas próximo à linha do raio
    for(const a of ants){
        if(!a.alive) continue;
        // menor distância do ponto à polilinha
        let minD2 = Infinity;
        for(let i=1;i<pathPoints.length;i++){
            const p1 = pathPoints[i-1], p2 = pathPoints[i];
            const vx = p2.x - p1.x, vy = p2.y - p1.y;
            const wx = a.x - p1.x, wy = a.y - p1.y;
            const t = Math.max(0, Math.min(1, (vx*wx + vy*wy)/(vx*vx + vy*vy)));
            const px = p1.x + t*vx, py = p1.y + t*vy;
            const dx = a.x - px, dy = a.y - py;
            const d2 = dx*dx + dy*dy;
            if(d2 < minD2) minD2 = d2;
        }
        if(minD2 < 18*18){
            a.burning += 50; // raio é forte
            if(a.burning >= 100){ a.alive = false; }
        }
    }
}

function drawBeams(){
    for(const b of beams){
        ctx.save();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,180,255,0.9)';
        ctx.beginPath();
        for(let i=0;i<b.points.length;i++){
            const p = b.points[i];
            if(i===0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(220,240,255,0.9)';
        ctx.stroke();
        ctx.restore();
    }
}

function updateBeams(){
    for(const b of beams){ b.life--; }
    beams = beams.filter(b => b.life > 0);
}

function drawHUD(){
    ctx.save();
    ctx.fillStyle='rgba(15,23,42,0.06)'; ctx.fillRect(16, H-84, 340, 66);
    ctx.fillStyle='#0f172a'; ctx.font='12px Inter, Arial';
    ctx.fillText('Calor: ' + Math.round(Math.min(100, heat)), 24, H-64);
    const alive = ants.filter(a=>a.alive).length;
    ctx.fillText('Pontuação: ' + score + '  |  Restantes: ' + alive, 24, H-46);
    ctx.fillText('Tempo: ' + Math.max(0, Math.ceil(timeLeft)) + 's', 24, H-28);
    ctx.restore();
}

function loop(ts){
    if(!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000); // s
    lastTs = ts;

    if(running){
        timeLeft -= dt;
        if(timeLeft <= 0){ running = false; }
    }
    // atualizar
    if(running){
        if(isMouseDown) heat = Math.min(100, heat + 0.9); else heat = Math.max(0, heat - 0.6);
        updateAnts();
        updateSmoke();
        if(infiniteMode){ ensureAntPopulation(); }
    }

    // desenhar
    ctx.clearRect(0,0,W,H);
    drawBackground();
    drawSunAndRays();
    drawLens();
    drawFocus();
    for(const a of ants) drawAnt(a);
    drawSmoke();
    drawHUD();
    if(!running){
        ctx.save();
        ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(0,0,W,H);
        ctx.fillStyle='#ffffff'; ctx.font='bold 22px Inter, Arial';
        ctx.fillText('Tempo esgotado! Pontuação: ' + score, 24, 42);
        ctx.fillStyle='#e2e8f0'; ctx.font='14px Inter, Arial';
        ctx.fillText('Clique em Reiniciar para jogar novamente.', 24, 64);
        ctx.restore();
    }

    requestAnimationFrame(loop);
}

// start
resetGame();
requestAnimationFrame(loop);