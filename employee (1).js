/* employee.js — Employee portal: dashboard + AI business intelligence chatbot */

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL    = 'llama-3.3-70b-versatile';

// ── Load config ────────────────────────────────────────────────────────────

let companionData = {};
try { companionData = JSON.parse(localStorage.getItem('companionData') || '{}'); } catch {}

const {
    businessName = 'My Store',
    logo         = null,
    apiKey       = '',
    answers      = {},
    palette      = []
} = companionData;

// ── Apply brand ────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const brandEl = document.getElementById('empBrand');
    const logoEl  = document.getElementById('empLogo');
    if (brandEl) brandEl.textContent = businessName;
    if (logoEl && logo) logoEl.src   = logo;

    // Apply palette to accent color
    if (palette.length >= 2) {
        document.documentElement.style.setProperty('--emp-accent', palette[1]);
        document.documentElement.style.setProperty('--emp-primary', palette[0]);
    }

    // ── Panel navigation ─────────────────────────────────────────────────
    const navBtns   = document.querySelectorAll('.sidebar-nav-btn');
    const panels    = document.querySelectorAll('.panel');
    const pageTitle = document.getElementById('pageTitle');

    const panelTitles = {
        dashboard : 'Dashboard',
        products  : 'Product Catalog',
        analytics : 'Analytics',
        requests  : 'Customer Requests'
    };

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            navBtns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const id = btn.dataset.panel;
            document.getElementById(`panel-${id}`)?.classList.add('active');
            if (pageTitle) pageTitle.textContent = panelTitles[id] || id;
        });
    });

    // ── Refresh ───────────────────────────────────────────────────────────
    document.getElementById('refreshBtn')?.addEventListener('click', refreshAllPanels);

    // ── Init panels ───────────────────────────────────────────────────────
    refreshAllPanels();

    // ── Employee Chatbot ──────────────────────────────────────────────────
    initEmployeeChatbot();
});


// ── Panel rendering ────────────────────────────────────────────────────────

function refreshAllPanels() {
    renderStatCards();
    renderTopTerms();
    renderRecentMessages();
    renderProductTable();
    renderAnalytics();
    renderUnresolvedRequests();
}

function renderStatCards() {
    const container = document.getElementById('statCards');
    if (!container) return;
    const a = SharedMemory.getAnalytics();
    const p = ProductStore.getAll();

    const stats = [
        { icon: 'chat',          label: 'Total Messages',     value: a.totalMessages,         color: '#3b82f6' },
        { icon: 'group',         label: 'Customer Sessions',  value: a.totalSessions,         color: '#8b5cf6' },
        { icon: 'inventory_2',   label: 'Products in Catalog',value: p.length,                color: '#10b981' },
        { icon: 'report_problem',label: 'Unresolved Requests',value: a.unresolvedRequests.length, color: '#f59e0b' }
    ];

    container.innerHTML = stats.map(s => `
        <div class="stat-card">
            <div class="stat-icon" style="background:${s.color}20;color:${s.color}">
                <span class="material-icons">${s.icon}</span>
            </div>
            <div class="stat-info">
                <div class="stat-value">${s.value}</div>
                <div class="stat-label">${s.label}</div>
            </div>
        </div>`).join('');
}

function renderTopTerms() {
    const el = document.getElementById('topTermsList');
    if (!el) return;
    const { topTerms } = SharedMemory.getAnalytics();

    if (!topTerms.length) {
        el.innerHTML = '<p class="empty-msg">No customer searches yet.</p>';
        return;
    }
    const max = topTerms[0][1] || 1;
    el.innerHTML = topTerms.slice(0,12).map(([term, count]) => `
        <div class="term-row">
            <span class="term-label">${term}</span>
            <div class="term-bar-wrap">
                <div class="term-bar" style="width:${Math.round((count/max)*100)}%"></div>
            </div>
            <span class="term-count">${count}</span>
        </div>`).join('');
}

function renderRecentMessages() {
    const el = document.getElementById('recentMsgsList');
    if (!el) return;
    const { recentMessages } = SharedMemory.getAnalytics();

    if (!recentMessages.length) {
        el.innerHTML = '<p class="empty-msg">No customer messages yet.</p>';
        return;
    }
    el.innerHTML = recentMessages.slice(0,10).map(m => `
        <div class="msg-row">
            <span class="material-icons msg-icon">chat_bubble_outline</span>
            <span class="msg-text">${escHtml(m.query)}</span>
        </div>`).join('');
}

function renderProductTable() {
    const tbody = document.getElementById('productTableBody');
    if (!tbody) return;
    const products = ProductStore.getAll();

    if (!products.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#888;padding:30px">No products generated yet. Open the store to trigger AI catalog generation.</td></tr>`;
        return;
    }

    tbody.innerHTML = products.map(p => {
        const attrs = Object.entries(p.attributes)
            .slice(0,4)
            .map(([k,v]) => `<span class="attr-chip">${k}: ${Array.isArray(v) ? v.join('/') : v}</span>`)
            .join('');
        return `<tr>
            <td class="td-name">${escHtml(p.name)}</td>
            <td><span class="cat-badge">${escHtml(p.category)}</span></td>
            <td class="td-price">$${p.price.toFixed(2)}</td>
            <td>${p.inStock
                ? '<span class="stock-pill in">In Stock</span>'
                : '<span class="stock-pill out">Out</span>'}</td>
            <td>${p.quantity}</td>
            <td class="td-attrs">${attrs || '<span style="color:#bbb">—</span>'}</td>
        </tr>`;
    }).join('');
}

function renderAnalytics() {
    const grid = document.getElementById('analyticsGrid');
    if (!grid) return;
    const a = SharedMemory.getAnalytics();

    // Product interactions
    const productHtml = a.topProducts.length
        ? a.topProducts.map(([name, stats]) => `
            <div class="analytic-row">
                <span class="analytic-name">${escHtml(name)}</span>
                <span class="analytic-asks">${stats.asks} asks</span>
                <span class="analytic-views">${stats.views} views</span>
            </div>`).join('')
        : '<p class="empty-msg">No product interactions logged yet.</p>';

    grid.innerHTML = `
        <div class="dash-card">
            <div class="dash-card-header">
                <span class="material-icons">visibility</span>
                <h3>Product Interactions</h3>
            </div>
            <div class="analytic-header-row">
                <span>Product</span><span>Asks</span><span>Views</span>
            </div>
            ${productHtml}
        </div>
        <div class="dash-card">
            <div class="dash-card-header">
                <span class="material-icons">lightbulb</span>
                <h3>Quick Insights</h3>
            </div>
            <div class="insight-list" id="insightList">
                <p class="empty-msg">Ask the AI assistant for insights →</p>
            </div>
        </div>`;
}

function renderUnresolvedRequests() {
    const el = document.getElementById('unresolvedList');
    if (!el) return;
    const { unresolvedRequests } = SharedMemory.getAnalytics();

    if (!unresolvedRequests.length) {
        el.innerHTML = '<p class="empty-msg">No unresolved requests yet — great job!</p>';
        return;
    }

    el.innerHTML = unresolvedRequests.map(r => `
        <div class="unresolved-row">
            <span class="material-icons" style="color:#f59e0b">warning</span>
            <div class="unresolved-info">
                <span class="unresolved-item">${escHtml(r.item)}</span>
                <span class="unresolved-count">Requested ${r.count} time(s)</span>
            </div>
            <span class="unresolved-date">${timeAgo(r.lastAsked)}</span>
        </div>`).join('');
}


// ── Employee Chatbot ───────────────────────────────────────────────────────

function initEmployeeChatbot() {
    const panel    = document.getElementById('empChatPanel');
    const toggle   = document.getElementById('empChatToggle');
    const noKeyEl  = document.getElementById('empChatNoKey');
    const msgsEl   = document.getElementById('empChatMessages');
    const inputEl  = document.getElementById('empChatInput');
    const sendBtn  = document.getElementById('empSendBtn');

    let chatHistory = [];
    let collapsed   = false;

    // Check API key
    if (!apiKey) {
        noKeyEl.style.display = 'flex';
        msgsEl.style.display  = 'none';
        return;
    }

    // Toggle collapse
    toggle?.addEventListener('click', () => {
        collapsed = !collapsed;
        panel.classList.toggle('collapsed', collapsed);
        toggle.querySelector('.material-icons').textContent =
            collapsed ? 'chevron_left' : 'chevron_right';
    });

    // Welcome message
    addEmpMsg('bot',
        `Hello! I'm your **business intelligence assistant** for **${businessName}**.\n\n` +
        `I have full access to your product catalog and all customer interaction data. ` +
        `Ask me about:\n` +
        `• 📊 Sales trends & product performance\n` +
        `• 🔍 What customers are searching for\n` +
        `• 📦 Inventory and stock recommendations\n` +
        `• 💡 Business insights and suggestions\n` +
        `• 🛒 Frequently requested items not in your catalog`
    );

    async function sendEmpMessage() {
        const text = inputEl?.value.trim();
        if (!text || !apiKey) return;

        inputEl.value = '';
        inputEl.style.height = 'auto';

        addEmpMsg('user', text);
        chatHistory.push({ role: 'user', content: text });

        addEmpTyping();
        sendBtn.disabled = true;

        try {
            const res = await fetch(GROQ_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: GROQ_MODEL,
                    max_tokens: 800,
                    temperature: 0.6,
                    messages: [
                        { role: 'system', content: buildEmployeeSystemPrompt() },
                        ...chatHistory
                    ]
                })
            });

            removeEmpTyping();

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err?.error?.message || `HTTP ${res.status}`);
            }

            const data  = await res.json();
            const reply = data.choices?.[0]?.message?.content || 'Sorry, I couldn\'t respond.';

            chatHistory.push({ role: 'assistant', content: reply });
            addEmpMsg('bot', reply);

            // If the AI surfaces insights, push them to the analytics panel
            const insightEl = document.getElementById('insightList');
            if (insightEl && /insight|recommend|trend|suggest/i.test(text)) {
                insightEl.innerHTML = `<div class="insight-item">${reply.replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')}</div>`;
            }

        } catch (err) {
            removeEmpTyping();
            addEmpMsg('bot', `⚠️ ${err.message}`);
            chatHistory.pop();
        } finally {
            sendBtn.disabled = false;
            inputEl.focus();
        }
    }

    sendBtn?.addEventListener('click', sendEmpMessage);
    inputEl?.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendEmpMessage(); }
    });
    inputEl?.addEventListener('input', () => {
        inputEl.style.height = 'auto';
        inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
    });
}

function buildEmployeeSystemPrompt() {
    const catalog   = ProductStore.getCatalogContext();
    const analytics = SharedMemory.getEmployeeContext();

    return `You are an AI business intelligence assistant for the employee/owner of "${businessName}".

BUSINESS OVERVIEW:
- What we sell       : ${answers.business  || 'retail products'}
- Target audience    : ${answers.audience  || 'general public'}
- Brand vibe         : ${answers.vibe      || 'modern and helpful'}
- Name style         : ${answers.nameStyle || 'not specified'}

CURRENT PRODUCT CATALOG:
${catalog}

${analytics}

YOUR ROLE AS EMPLOYEE ASSISTANT:
1. **Product Intelligence** — Identify which products are trending vs. underperforming based on customer interactions.
2. **Gap Analysis** — Surface items that customers frequently request but that are NOT in the catalog. These are potential new products.
3. **Customer Insights** — Analyze patterns in customer messages. What are people interested in? What problems do they have?
4. **Inventory Advice** — Flag low-stock products, recommend reorder points.
5. **Business Recommendations** — Suggest pricing adjustments, new product ideas, marketing angles.
6. **Catalog Management** — Help the employee understand and improve product attributes.

Be analytical, specific, and actionable. When you recommend something, explain WHY using the data you have.
Use bullet points and headers to keep your answers scannable.
You are speaking to the business owner/employee, not a customer — be direct and professional.`;
}

// ── Chatbot DOM helpers ────────────────────────────────────────────────────

function addEmpMsg(role, text) {
    const msgsEl = document.getElementById('empChatMessages');
    if (!msgsEl) return;
    const wrap   = document.createElement('div');
    wrap.className = `emp-msg emp-msg--${role}`;
    const bubble = document.createElement('div');
    bubble.className = 'emp-bubble';
    bubble.innerHTML = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
    wrap.appendChild(bubble);
    msgsEl.appendChild(wrap);
    msgsEl.scrollTop = msgsEl.scrollHeight;
}

function addEmpTyping() {
    const msgsEl = document.getElementById('empChatMessages');
    const wrap   = document.createElement('div');
    wrap.className = 'emp-msg emp-msg--bot';
    wrap.id        = 'emp-typing';
    wrap.innerHTML = `<div class="emp-bubble emp-typing"><span></span><span></span><span></span></div>`;
    msgsEl?.appendChild(wrap);
    if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
}
function removeEmpTyping() { document.getElementById('emp-typing')?.remove(); }

// ── Utilities ──────────────────────────────────────────────────────────────

function escHtml(str) {
    return String(str)
        .replace(/&/g,'&amp;')
        .replace(/</g,'&lt;')
        .replace(/>/g,'&gt;')
        .replace(/"/g,'&quot;');
}

function timeAgo(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    const m    = Math.floor(diff / 60000);
    if (m < 1)   return 'just now';
    if (m < 60)  return `${m}m ago`;
    const h = Math.floor(m/60);
    if (h < 24)  return `${h}h ago`;
    return `${Math.floor(h/24)}d ago`;
}
