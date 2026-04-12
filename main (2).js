/* main.js */

// ── State ──────────────────────────────────────────────────────────────────

let state = 0;

let data = {
    businessName: '',
    logo: null,
    apiKey: '',
    answers: {
        colors: '',
        business: '',
        audience: '',
        vibe: '',
        nameStyle: ''
    },
    palette: []   // [primaryHex, accentHex, bgHex] — filled by AI on Build
};

const questions = [
    { question: 'What colors do you feel like using?',       key: 'colors' },
    { question: 'What is your business about?',              key: 'business' },
    { question: 'Who is your audience?',                     key: 'audience' },
    { question: 'Describe the vibe',                         key: 'vibe' },
    { question: 'Should the name feel modern or classic?',   key: 'nameStyle' }
];

// Correctly covers all 5 questions (states 2-6) + business name (0) + logo (1)
const MAX_STATE     = 2 + questions.length; // = 7  (states 2..6 = 5 questions)
const API_KEY_STATE = MAX_STATE;            // = 7  (final step: API key)

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL    = 'llama-3.3-70b-versatile';

// ── DOM ────────────────────────────────────────────────────────────────────

const app      = document.getElementById('app');
const nextBtn  = document.getElementById('nextBtn');
const backBtn  = document.getElementById('backBtn');
const buildBtn = document.getElementById('buildBtn');
const topBrand = document.getElementById('topBrand');
const topLogo  = document.getElementById('topLogo');
const bg       = document.getElementById('bg-shapes');

// ── Persistence ────────────────────────────────────────────────────────────

function save() { localStorage.setItem('companionData', JSON.stringify(data)); }

function load() {
    const saved = localStorage.getItem('companionData');
    if (saved) data = JSON.parse(saved);
}

load();

// ── Top bar ────────────────────────────────────────────────────────────────

function updateTop() {
    topBrand.textContent = data.businessName || 'companion';
    if (data.logo) topLogo.src = data.logo;
}

// ── Background shapes (physics) ────────────────────────────────────────────

const shapes = [];
let draggedShape = null;

function createShapes() {
    if (!bg) return;
    const colors     = ['#ff6b6b','#6bc1ff','#7cff6b','#ffd36b','#c06bff'];
    const shapeTypes = ['circle','triangle','star'];
    const count      = Math.floor(Math.random() * 10) + 30;

    for (let i = 0; i < count; i++) {
        const s    = document.createElement('div');
        const type = shapeTypes[Math.floor(Math.random() * shapeTypes.length)];
        s.className = `shape ${type}`;

        const r     = Math.random() * 30 + 15;
        const color = colors[Math.floor(Math.random() * colors.length)];

        s.style.width  = r * 2 + 'px';
        s.style.height = r * 2 + 'px';

        if (type === 'triangle') {
            s.style.width  = '0';
            s.style.height = '0';
            s.style.background    = 'transparent';
            s.style.borderLeft    = `${r}px solid transparent`;
            s.style.borderRight   = `${r}px solid transparent`;
            s.style.borderBottom  = `${r * 1.732}px solid ${color}`;
        } else {
            s.style.background = color;
        }
        if (type === 'star') {
            s.style.clipPath = 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)';
        }

        bg.appendChild(s);

        const shape = {
            el: s,
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            vx: Math.random() - 0.5,
            vy: Math.random() - 0.5,
            radius: r,
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 0.5,
            isDragging: false,
            dragOffsetX: 0,
            dragOffsetY: 0
        };
        shapes.push(shape);

        s.addEventListener('mousedown', e => {
            e.preventDefault();
            draggedShape        = shape;
            shape.isDragging    = true;
            shape.dragOffsetX   = e.clientX - shape.x;
            shape.dragOffsetY   = e.clientY - shape.y;
            s.classList.add('dragging');
        });
    }

    window.addEventListener('mousemove', e => {
        if (draggedShape) {
            draggedShape.x = e.clientX - draggedShape.dragOffsetX;
            draggedShape.y = e.clientY - draggedShape.dragOffsetY;
        }
    });
    window.addEventListener('mouseup', () => {
        if (draggedShape) {
            draggedShape.isDragging = false;
            draggedShape.el.classList.remove('dragging');
            draggedShape = null;
        }
    });

    animateShapes();
}

function animateShapes() {
    shapes.forEach((shape, i) => {
        if (!shape.isDragging) {
            shape.x        += shape.vx;
            shape.y        += shape.vy;
            shape.rotation += shape.rotationSpeed;
            if (shape.x - shape.radius < 0 || shape.x + shape.radius > window.innerWidth)  shape.vx *= -1;
            if (shape.y - shape.radius < 0 || shape.y + shape.radius > window.innerHeight) shape.vy *= -1;
        }
        for (let j = i + 1; j < shapes.length; j++) {
            const o   = shapes[j];
            const dx  = o.x - shape.x;
            const dy  = o.y - shape.y;
            const d   = Math.sqrt(dx * dx + dy * dy);
            const min = shape.radius + o.radius;
            if (d < min) {
                const overlap = min - d;
                const angle   = Math.atan2(dy, dx);
                const mx      = (overlap / 2) * Math.cos(angle);
                const my      = (overlap / 2) * Math.sin(angle);
                shape.x -= mx; shape.y -= my;
                o.x     += mx; o.y     += my;
                const ar   = angle;
                const v1   = { x: shape.vx, y: shape.vy };
                const v2   = { x: o.vx,     y: o.vy };
                const r1   = { x: v1.x * Math.cos(-ar) - v1.y * Math.sin(-ar), y: v1.x * Math.sin(-ar) + v1.y * Math.cos(-ar) };
                const r2   = { x: v2.x * Math.cos(-ar) - v2.y * Math.sin(-ar), y: v2.x * Math.sin(-ar) + v2.y * Math.cos(-ar) };
                [r1.x, r2.x] = [r2.x, r1.x];
                shape.vx = r1.x * Math.cos(ar) - r1.y * Math.sin(ar);
                shape.vy = r1.x * Math.sin(ar) + r1.y * Math.cos(ar);
                o.vx     = r2.x * Math.cos(ar) - r2.y * Math.sin(ar);
                o.vy     = r2.x * Math.sin(ar) + r2.y * Math.cos(ar);
            }
        }
        shape.el.style.transform = `translate(${shape.x - shape.radius}px,${shape.y - shape.radius}px) rotate(${shape.rotation}deg)`;
    });
    requestAnimationFrame(animateShapes);
}

// ── Helpers ────────────────────────────────────────────────────────────────

function createPageContainer() {
    const c = document.createElement('div');
    c.className = 'page-container';
    app.appendChild(c);
    return c;
}

function labeledInput(container, placeholder, key, useTextarea = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'input-wrapper';

    const input = document.createElement(useTextarea ? 'textarea' : 'input');
    input.value = data.answers[key] || '';
    input.id    = `input-${key}`;

    const label = document.createElement('label');
    label.setAttribute('for', `input-${key}`);
    label.textContent = placeholder;

    function sync() {
        data.answers[key] = input.value;
        save();
        if (useTextarea) {
            input.style.height = 'auto';
            input.style.height = input.scrollHeight + 'px';
        }
    }
    input.addEventListener('input', sync);
    wrapper.appendChild(label);
    wrapper.appendChild(input);
    container.appendChild(wrapper);
    setTimeout(sync, 0);
}

// ── Render ─────────────────────────────────────────────────────────────────

function render() {
    app.innerHTML = '';

    const isLastStep = (state === API_KEY_STATE);
    nextBtn.style.display  = isLastStep ? 'none'  : 'block';
    buildBtn.style.display = isLastStep ? 'block' : 'none';
    buildBtn.disabled      = false;
    buildBtn.textContent   = 'Build';

    const container = createPageContainer();

    // STATE 0 — Business name
    if (state === 0) {
        const p = document.createElement('p');
        p.className   = 'welcome-label';
        p.textContent = 'Welcome,';
        container.appendChild(p);

        const wrapper = document.createElement('div');
        wrapper.className = 'input-wrapper';
        const input = document.createElement('input');
        input.value       = data.businessName;
        input.id          = 'business-name-input';
        input.placeholder = 'Enter business name';
        const label = document.createElement('label');
        label.setAttribute('for', 'business-name-input');
        label.textContent = 'What is your business name?';
        input.addEventListener('input', e => {
            data.businessName = e.target.value;
            save();
            updateTop();
        });
        wrapper.appendChild(label);
        wrapper.appendChild(input);
        container.appendChild(wrapper);
    }

    // STATE 1 — Logo
    if (state === 1) {
        const box   = document.createElement('label');
        box.className   = 'logo-upload-box';
        box.textContent = '+ Upload Logo';
        const input = document.createElement('input');
        input.type   = 'file';
        input.accept = 'image/*';
        input.style.display = 'none';
        const preview = document.createElement('div');
        preview.className = 'logo-preview-sm';
        if (data.logo) {
            const img = document.createElement('img');
            img.src   = data.logo;
            preview.appendChild(img);
        }
        input.addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                data.logo = reader.result;
                save();
                updateTop();
                render();
            };
            reader.readAsDataURL(file);
        });
        box.appendChild(input);
        box.appendChild(preview);
        container.appendChild(box);
    }

    // STATES 2-6 — Questions
    if (state >= 2 && state < MAX_STATE) {
        const q = questions[state - 2];
        labeledInput(container, q.question, q.key, q.key !== 'nameStyle');
    }

    // STATE 7 — API Key (final step)
    if (state === API_KEY_STATE) {
        const title = document.createElement('p');
        title.className   = 'welcome-label';
        title.textContent = 'Almost there!';
        container.appendChild(title);

        const desc = document.createElement('p');
        desc.className = 'api-key-desc';
        desc.innerHTML =
            'Enter your free <a href="https://console.groq.com/keys" target="_blank">Groq API key</a> ' +
            'to power your AI assistant and auto-generate your brand colors. ' +
            '<br>Your key is stored locally and never sent anywhere except Groq.';
        container.appendChild(desc);

        const wrapper = document.createElement('div');
        wrapper.className = 'input-wrapper';
        const input = document.createElement('input');
        input.type        = 'password';
        input.id          = 'api-key-input';
        input.value       = data.apiKey || '';
        input.placeholder = 'gsk_...';
        input.autocomplete = 'off';
        input.spellcheck   = false;
        const label = document.createElement('label');
        label.setAttribute('for', 'api-key-input');
        label.textContent = 'Groq API Key';
        input.addEventListener('input', e => {
            data.apiKey = e.target.value;
            save();
        });
        wrapper.appendChild(label);
        wrapper.appendChild(input);
        container.appendChild(wrapper);

        const hint = document.createElement('p');
        hint.className = 'api-key-hint';
        hint.innerHTML =
            '1. Visit <a href="https://console.groq.com/keys" target="_blank">console.groq.com/keys</a><br>' +
            '2. Create a free account &amp; generate a key<br>' +
            '3. Paste it above — 100% free, no credit card needed';
        container.appendChild(hint);
    }
}

// ── Validation ─────────────────────────────────────────────────────────────

function validateCurrent() {
    if (state === 0) {
        if (!data.businessName.trim()) { alert('Business name cannot be empty.'); return false; }
    } else if (state === 1) {
        if (!data.logo) { alert('Please upload a logo.'); return false; }
    } else if (state >= 2 && state < MAX_STATE) {
        const key = questions[state - 2].key;
        if (!data.answers[key].trim()) { alert('Please provide an answer.'); return false; }
    }
    return true;
}

// ── Navigation ─────────────────────────────────────────────────────────────

nextBtn.addEventListener('click', () => {
    if (!validateCurrent()) return;
    state++;
    render();
});

backBtn.addEventListener('click', () => {
    state = Math.max(state - 1, 0);
    render();
});

// ── Build — AI color generation then navigate ──────────────────────────────

buildBtn.addEventListener('click', async () => {
    const apiKey = data.apiKey.trim();
    if (!apiKey) { alert('Please enter your Groq API key.'); return; }
    if (!apiKey.startsWith('gsk_')) { alert('Invalid key format. Groq keys start with "gsk_".'); return; }

    buildBtn.textContent = '✦ Generating palette…';
    buildBtn.disabled    = true;

    try {
        data.palette = await generateColorPalette(data.answers, apiKey);
        save();

        document.body.classList.add('fade-out');
        setTimeout(() => { window.location.href = 'shop.html'; }, 420);

    } catch (err) {
        console.error('Color generation failed:', err);
        // Fall back to a neutral palette so the shop still works
        data.palette = ['#232f3e', '#febd69', '#f0f2f5'];
        save();
        document.body.classList.add('fade-out');
        setTimeout(() => { window.location.href = 'shop.html'; }, 420);
    }
});

// ── Groq: color palette generation ────────────────────────────────────────

async function generateColorPalette(answers, apiKey) {
    const prompt =
`You are a professional brand color designer. Based on these brand preferences, output EXACTLY 3 hex color codes separated by single spaces. Nothing else — no labels, no explanation.

Preferred colors / inspiration : ${answers.colors    || 'none specified'}
Brand vibe                      : ${answers.vibe      || 'none specified'}
Style preference                : ${answers.nameStyle || 'none specified'}
Business type                   : ${answers.business  || 'general retail'}

Rules:
  • Color 1 (primary)   — dark, strong; used for headers, navbar, footer
  • Color 2 (accent)    — vibrant highlight; used for buttons, stars, price tags
  • Color 3 (background)— very light / pastel; used for the page background

Output format: #RRGGBB #RRGGBB #RRGGBB`;

    const res = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            max_tokens: 20,
            temperature: 0.65,
            messages: [{ role: 'user', content: prompt }]
        })
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
    }

    const json   = await res.json();
    const text   = (json.choices?.[0]?.message?.content || '').trim();
    const hexes  = (text.match(/#[0-9A-Fa-f]{6}/g) || []).slice(0, 3);

    if (hexes.length < 3) throw new Error('Could not parse palette from response: ' + text);
    return hexes;   // [primaryHex, accentHex, bgHex]
}

// ── Init ───────────────────────────────────────────────────────────────────

createShapes();
render();
updateTop();
document.body.classList.add('fade-in');