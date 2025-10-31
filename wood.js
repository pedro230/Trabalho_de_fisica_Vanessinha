const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const W = canvas.width;
const H = canvas.height;

const lens = { x: W * 0.5, y: H * 0.35, r: 45 };
const focal = 80;

let isMouseDown = false;
let heat = 0;
let smokeParticles = [];
let flameParticles = [];

let mouse = {x: lens.x, y: lens.y};

const fire = { cx: W*0.5, cy: H*0.68, r: 140, burn: 0, ember: 0 };
let fireState = 'heating'; // heating | lit | wind | cooldown
let litTimer = 0; // seconds remaining while lit
let windTimer = 0; // seconds of wind gust
let windVec = {x: 0, y: 0};

function rand(min, max){ return Math.random() * (max - min) + min; }

function reset(){
    heat = 0;
    smokeParticles = [];
    flameParticles = [];
    fire.burn = 0;
    fire.ember = 0;
    fireState = 'heating';
    litTimer = 0; windTimer = 0; windVec = {x:0,y:0};
}

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    lens.x = mouse.x;
    lens.y = mouse.y;
});
canvas.addEventListener('mousedown', () => { isMouseDown = true; });
canvas.addEventListener('mouseup', () => { isMouseDown = false; });
document.getElementById('restart').addEventListener('click', reset);

function getFocus(){
    return { x: lens.x, y: lens.y + focal };
}

function drawBackground(){
    // céu
    const sky = ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#bfe1ff'); sky.addColorStop(0.5,'#e8f3ff'); sky.addColorStop(1,'#f7fbff');
    ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);

    // camadas de floresta distantes (parallax)
    function drawTreeLayer(yBase, color, scale, density){
        ctx.fillStyle = color;
        for(let i=0;i<density;i++){
            const x = (i/density)*W + (Math.sin(i*12.3)*37)%40;
            const h = 80*scale + (Math.sin(i*3.1)*20*scale);
            const w = 18*scale;
            // tronco
            ctx.fillRect(x, yBase - h, w*0.35, h);
            // copa em triângulos sobrepostos
            ctx.beginPath();
            ctx.moveTo(x - w, yBase - h*0.2);
            ctx.lineTo(x + w*0.6, yBase - h);
            ctx.lineTo(x + w*2.0, yBase - h*0.2);
            ctx.closePath(); ctx.fill();

            ctx.beginPath();
            ctx.moveTo(x - w*0.6, yBase - h*0.45);
            ctx.lineTo(x + w*0.6, yBase - h*1.15);
            ctx.lineTo(x + w*1.6, yBase - h*0.45);
            ctx.closePath(); ctx.fill();
        }
    }
    drawTreeLayer(H*0.72, '#96b3a3', 1.0, 18);
    drawTreeLayer(H*0.78, '#6f8f7f', 1.2, 16);
    drawTreeLayer(H*0.84, '#4e6b5b', 1.4, 14);

    // solo/clareira
    const ground = ctx.createLinearGradient(0,H*0.7,0,H);
    ground.addColorStop(0,'#c4d1b8'); ground.addColorStop(1,'#8aa06f');
    ctx.fillStyle = ground; ctx.fillRect(0,H*0.7,W,H*0.3);
    // grama simples
    ctx.strokeStyle = 'rgba(40,80,40,0.45)'; ctx.lineWidth = 1;
    for(let i=0;i<W; i+=8){
        const gy = H*0.7 + Math.sin(i*0.03)*3;
        ctx.beginPath(); ctx.moveTo(i, gy); ctx.lineTo(i+2, gy-5 - (i%16===0?4:0)); ctx.stroke();
    }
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

    // raios refratados até o foco
    const focus = getFocus();
    const steps = 10;
    for(let i=0;i<steps;i++){
        const ang = (i/steps) * Math.PI*2;
        const lx = lens.x + Math.cos(ang)*lens.r;
        const ly = lens.y + Math.sin(ang)*lens.r;
        ctx.save();
        ctx.globalAlpha = 0.18; ctx.lineWidth = 2; ctx.strokeStyle = '#ffd84d';
        ctx.beginPath(); ctx.moveTo(sunX, sunY); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.globalAlpha = 0.5; ctx.strokeStyle = 'rgba(255,220,120,0.7)';
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(focus.x, focus.y); ctx.stroke();
        ctx.restore();
    }
}

function drawLens(){
    ctx.save();
    // cabo
    const angle = Math.atan2(mouse.y - lens.y, mouse.x - lens.x) + Math.PI*0.2;
    ctx.translate(lens.x, lens.y);
    ctx.rotate(angle);
    ctx.beginPath(); ctx.lineWidth = 10; ctx.strokeStyle = '#5c5f66'; ctx.lineCap = 'round';
    ctx.moveTo(lens.r-6, 0); ctx.lineTo(lens.r+70, 0); ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = '#41454a'; ctx.beginPath(); ctx.moveTo(lens.r+8, 0); ctx.lineTo(lens.r+64, 0); ctx.stroke();
    ctx.rotate(-angle); ctx.translate(-lens.x, -lens.y);
    // aro
    ctx.beginPath(); ctx.lineWidth = 8; ctx.strokeStyle = '#7d8796'; ctx.arc(lens.x, lens.y, lens.r+2, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.lineWidth = 3; ctx.strokeStyle = '#c8d2e0'; ctx.arc(lens.x, lens.y, lens.r-3, 0, Math.PI*2); ctx.stroke();
    // vidro
    const grad = ctx.createRadialGradient(lens.x - lens.r*0.35, lens.y - lens.r*0.35, lens.r*0.25, lens.x, lens.y, lens.r);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)'); grad.addColorStop(1, 'rgba(205,230,255,0.12)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r-4, 0, Math.PI*2); ctx.fill();
    // brilho
    ctx.save(); ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r-6, 0, Math.PI*2); ctx.clip();
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(lens.x - lens.r*0.25, lens.y - lens.r*0.35, lens.r*0.55, lens.r*0.25, -0.7, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    ctx.restore();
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
    ctx.beginPath(); ctx.fillStyle='rgba(255,200,60,0.95)'; ctx.arc(focus.x, focus.y, 4, 0, Math.PI*2); ctx.fill();
    // retículo
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(20,32,60,0.8)';
    ctx.beginPath(); ctx.moveTo(focus.x-10, focus.y); ctx.lineTo(focus.x+10, focus.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(focus.x, focus.y-10); ctx.lineTo(focus.x, focus.y+10); ctx.stroke();
    ctx.restore();
}

function drawCampfire(){
    // iluminação ambiente no chão (glow)
    const glow = ctx.createRadialGradient(fire.cx, fire.cy, 10, fire.cx, fire.cy, fire.r*1.1);
    const glowStrength = Math.min(1, fire.burn/120);
    glow.addColorStop(0, 'rgba(255,200,80,' + (0.10*glowStrength) + ')');
    glow.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fire.cx, fire.cy, fire.r*1.1, 0, Math.PI*2); ctx.fill();

    // círculo de pedras (com sombra)
    const stones = 12;
    for(let i=0;i<stones;i++){
        const t = (i/stones)*Math.PI*2;
        const sx = fire.cx + Math.cos(t)*(fire.r*0.9);
        const sy = fire.cy + Math.sin(t)*(fire.r*0.45);
        const rw = 28 + Math.sin(i*1.7)*6;
        const rh = 18 + Math.cos(i*1.3)*4;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t*0.2);
        // sombra projetada
        ctx.beginPath(); ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.ellipse(6, rh*0.25, rw*0.95, rh*0.65, 0, 0, Math.PI*2); ctx.fill();
        // corpo da pedra com sombreado e brilho especular
        const body = ctx.createRadialGradient(-rw*0.3, -rh*0.2, rh*0.2, 0, 0, Math.max(rw,rh));
        body.addColorStop(0, '#d1d6dc');
        body.addColorStop(0.4, '#aab3bb');
        body.addColorStop(1, '#6c7782');
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0,0,rw,rh,0,0,Math.PI*2); ctx.fill();
        // oclusão nas bordas inferiores
        const ao = ctx.createLinearGradient(0, rh*0.4, 0, -rh*0.2);
        ao.addColorStop(0,'rgba(0,0,0,0.22)'); ao.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle = ao; ctx.beginPath(); ctx.ellipse(0, rh*0.2, rw*0.9, rh*0.7, 0, 0, Math.PI*2); ctx.fill();
        // rim light do fogo (lado interno voltado ao centro)
        const rim = ctx.createLinearGradient(-rw, 0, rw, 0);
        rim.addColorStop(0.45, 'rgba(255,210,120,0)');
        rim.addColorStop(0.55, 'rgba(255,210,120,0.45)');
        rim.addColorStop(0.80, 'rgba(255,210,120,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(0,0,rw*0.98,rh*0.92,0,0,Math.PI*2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        // brilho especular pequeno
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(-rw*0.2, -rh*0.25, rw*0.25, rh*0.18, -0.6, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    // lenhas cruzadas
    function drawLog(angle, len, thick){
        ctx.save();
        ctx.translate(fire.cx, fire.cy);
        ctx.rotate(angle);
        const w = len, h = thick;
        // lateral cilíndrica com iluminação
        const grad = ctx.createLinearGradient(-w*0.5,0,w*0.5,0);
        grad.addColorStop(0,'#3f2612'); grad.addColorStop(0.35,'#8d5b2d'); grad.addColorStop(0.65,'#a9733a'); grad.addColorStop(1,'#3a210f');
        ctx.fillStyle = grad;
        ctx.fillRect(-w*0.5, -h*0.5, w, h);
        // oclusão na base da lenha
        const oc = ctx.createLinearGradient(0, -h*0.5, 0, h*0.5);
        oc.addColorStop(0,'rgba(0,0,0,0)'); oc.addColorStop(1,'rgba(0,0,0,0.18)');
        ctx.fillStyle = oc; ctx.fillRect(-w*0.5, 0, w, h*0.5);
        // pontas com anéis (end-grain)
        function logCap(xc){
            ctx.save();
            ctx.translate(xc, 0);
            const capG = ctx.createRadialGradient(-h*0.15, -h*0.1, h*0.2, 0, 0, h*0.6);
            capG.addColorStop(0,'#c79253'); capG.addColorStop(1,'#8e5f2d');
            ctx.fillStyle = capG; ctx.beginPath(); ctx.arc(0,0,h*0.5,0,Math.PI*2); ctx.fill();
            ctx.strokeStyle = 'rgba(60,35,15,0.35)';
            for(let k=0;k<4;k++){ ctx.beginPath(); ctx.arc(0,0,h*(0.35 - k*0.07),0,Math.PI*2); ctx.stroke(); }
            // pequenas rachaduras
            ctx.strokeStyle = 'rgba(40,25,10,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(h*0.45, 0); ctx.stroke();
            ctx.restore();
        }
        logCap(-w*0.5);
        logCap(w*0.5);
        // veios na lateral
        ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-w*0.45, 0);
        for(let x=-w*0.45; x<w*0.45; x+=16){ ctx.lineTo(x+8, Math.sin((x)*0.08)*2); }
        ctx.stroke();
        ctx.restore();
    }
    drawLog(Math.PI*0.08, fire.r*1.1, 26);
    drawLog(-Math.PI*0.22, fire.r*1.0, 24);
    drawLog(Math.PI*0.42, fire.r*0.9, 22);

    // escurecimento por queima (centro)
    if(fire.burn > 0){
        const p = Math.min(1, fire.burn/150); // escala mais lenta
        const cg = ctx.createRadialGradient(fire.cx, fire.cy, 10, fire.cx, fire.cy, fire.r*0.6);
        cg.addColorStop(0, 'rgba(30,20,10,' + (0.45*p) + ')');
        cg.addColorStop(1, 'rgba(30,20,10,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(fire.cx, fire.cy, fire.r*0.6, 0, Math.PI*2); ctx.fill();
    }
}

function drawFlamesAndSmoke(){
    for(const f of flameParticles){
        ctx.globalAlpha = f.alpha;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size);
        grad.addColorStop(0, 'rgba(255,220,80,1)');
        grad.addColorStop(0.6, 'rgba(255,120,30,0.9)');
        grad.addColorStop(1, 'rgba(200,60,10,0)');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI*2); ctx.fill();
        // brilho nas pedras quando muito aceso
        if(fireState === 'lit'){
            ctx.globalAlpha = 0.06; ctx.fillStyle = 'rgba(255,210,100,1)';
            ctx.beginPath(); ctx.arc(f.x, f.y, f.size*1.6, 0, Math.PI*2); ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
    for(const p of smokeParticles){
        ctx.beginPath(); ctx.globalAlpha = p.alpha*0.9; ctx.fillStyle='rgba(120,120,130,0.9)';
        ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function updateFire(dt){
    const focus = getFocus();
    const d = Math.hypot(focus.x - fire.cx, focus.y - fire.cy);
    const inHeat = d < (30 + heat*0.2);
    if(fireState === 'heating'){
        if(isMouseDown && inHeat){
            fire.burn += (0.25 + heat*0.05) * dt * 60;
            fire.ember = Math.min(150, fire.ember + dt*25);
            if(fire.burn > 120){
                if(Math.random() < 0.45){ flameParticles.push({ x: fire.cx + rand(-16,16), y: fire.cy + rand(-20,0), size: rand(8,18), alpha: 1, vy: -rand(25,45) }); }
            } else {
                if(Math.random() < 0.25){ smokeParticles.push({ x: fire.cx + rand(-20,20), y: fire.cy + rand(-6,6), size: rand(3,9), alpha: 0.9, vy: -rand(10,30) }); }
            }
            if(fire.burn >= 100){ fireState = 'lit'; litTimer = 30; }
        } else {
            fire.ember = Math.max(0, fire.ember - dt*10);
            fire.burn = Math.max(0, fire.burn - dt*3);
        }
    } else if(fireState === 'lit'){
        litTimer -= dt;
        // mantém chamas fortes independente do clique
        if(Math.random() < 0.6){ flameParticles.push({ x: fire.cx + rand(-20,20), y: fire.cy + rand(-28,0), size: rand(10,22), alpha: 1, vy: -rand(35,60) }); }
        if(Math.random() < 0.35){ smokeParticles.push({ x: fire.cx + rand(-22,22), y: fire.cy + rand(-8,6), size: rand(4,10), alpha: 0.9, vy: -rand(12,28) }); }
        if(litTimer <= 0){
            fireState = 'wind'; windTimer = 5; // rajada de 5s
            const angle = rand(-Math.PI/4, Math.PI/4) + (Math.random()<0.5?Math.PI:0);
            const magnitude = rand(80, 140);
            windVec = { x: Math.cos(angle)*magnitude, y: Math.sin(angle)*magnitude };
        }
    } else if(fireState === 'wind'){
        windTimer -= dt;
        // vento empurra partículas e reduz chamas
        if(Math.random() < 0.15){ smokeParticles.push({ x: fire.cx + rand(-30,30), y: fire.cy + rand(-10,10), size: rand(5,12), alpha: 0.9, vy: -rand(8,18) }); }
        fire.burn = Math.max(0, fire.burn - dt*40);
        if(windTimer <= 0){ fireState = 'cooldown'; }
    } else if(fireState === 'cooldown'){
        // apaga completamente e reinicia ciclo
        fire.ember = Math.max(0, fire.ember - dt*30);
        if(fire.ember <= 0 && flameParticles.length === 0 && smokeParticles.length < 6){
            fireState = 'heating'; fire.burn = 0;
        }
    }

    // atualizar partículas (com vento)
    for(const f of flameParticles){
        const wx = (fireState==='wind'? windVec.x : 0);
        const wy = (fireState==='wind'? windVec.y : 0);
        f.x += (wx*0.02) * dt; f.y -= (f.vy||30)*dt - (wy*0.01)*dt; f.alpha -= 0.018; f.size *= 0.995;
    }
    for(const s of smokeParticles){
        const wx = (fireState==='wind'? windVec.x : 0);
        const wy = (fireState==='wind'? windVec.y : 0);
        s.x += (wx*0.05) * dt; s.y -= s.vy*dt - (wy*0.02)*dt; s.alpha -= 0.009; s.size += 0.028;
    }
    flameParticles = flameParticles.filter(f => f.alpha > 0.05);
    smokeParticles = smokeParticles.filter(s => s.alpha > 0.02);
}

function drawHUD(){
    ctx.save();
    ctx.fillStyle='rgba(15,23,42,0.06)'; ctx.fillRect(16, H-86, 360, 68);
    ctx.fillStyle='#0f172a'; ctx.font='12px Inter, Arial';
    ctx.fillText('Calor: ' + Math.round(Math.min(100, heat)), 24, H-66);
    ctx.fillText('Queima (fogueira): ' + Math.round(Math.min(150, fire.burn)) + '%', 24, H-48);
    let stateText = 'Aquecendo';
    if(fireState==='lit') stateText = 'Acesa (' + Math.ceil(Math.max(0, litTimer)) + 's)';
    if(fireState==='wind') stateText = 'Vento (' + Math.ceil(Math.max(0, windTimer)) + 's)';
    if(fireState==='cooldown') stateText = 'Resfriando';
    ctx.fillText('Estado: ' + stateText, 24, H-30);
    ctx.restore();
}

function loop(ts){
    if(!loop.last) loop.last = ts;
    const dt = Math.min(0.1, (ts - loop.last) / 1000);
    loop.last = ts;

    if(isMouseDown) heat = Math.min(100, heat + 0.9); else heat = Math.max(0, heat - 0.6);
    updateFire(dt);

    ctx.clearRect(0,0,W,H);
    drawBackground();
    drawSunAndRays();
    drawLens();
    drawFocus();
    drawCampfire();
    drawFlamesAndSmoke();
    drawHUD();
    requestAnimationFrame(loop);
}

reset();
requestAnimationFrame(loop);


