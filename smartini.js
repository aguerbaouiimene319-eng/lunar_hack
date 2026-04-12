
document.addEventListener('DOMContentLoaded', () => {
    const navContainer = document.getElementById('sidebar-nav');
    const mainBody = document.getElementById('main-body');
    const headerTitle = document.getElementById('main-header-title');
    const currentDateEl = document.getElementById('current-date');
    const shopLogoEl = document.getElementById('shopLogo');
    const shopBrandEl = document.getElementById('shopBrand');

    const fab = document.getElementById('employee-fab');
    const chatWindow = document.getElementById('employee-chat-window');
    const closeChatBtn = document.getElementById('close-chat-button');
    const chatMessages = document.getElementById('employee-chat-messages');
    const chatInput = document.getElementById('employee-chat-input');
    const sendBtn = document.getElementById('employee-send-button');

    const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
    const GROQ_MODEL = 'llama-3.3-70b-versatile';

    let companionData = {};
    try {
        companionData = JSON.parse(localStorage.getItem('companionData') || '{}');
    } catch {}

    const { businessName = 'Smartini', logo = '', apiKey = '', answers = {}, palette = [] } = companionData;

    // --- Theming ---
    if (palette.length >= 3) {
        const [primary, accent, background] = palette;
        const root = document.documentElement;
        root.style.setProperty('--bg', background);
        root.style.setProperty('--bg-card', shiftLightness(background, +5)); 
        root.style.setProperty('--bg-surface', shiftLightness(background, +10));
        root.style.setProperty('--bg-hover', shiftLightness(background, +15));
        root.style.setProperty('--border', shiftLightness(primary, 0, 0.18));
        root.style.setProperty('--gold', accent);
        root.style.setProperty('--gold-light', shiftLightness(accent, +10));
        root.style.setProperty('--text', primary);
        root.style.setProperty('--text-mid', shiftLightness(primary, +10, 0.7));
        root.style.setProperty('--text-dim', shiftLightness(primary, -10, 0.5));
    } 

    if (logo) {
        shopLogoEl.src = logo;
        shopLogoEl.style.display = 'block';
    }
    shopBrandEl.textContent = businessName;


    const TABS = [
        { id: "analytics",  label: "Analytics",    icon: "📊" },
        { id: "advisor",    label: "AI Advisor",    icon: "🧠" },
        { id: "customers",  label: "Clients",       icon: "👥" },
        { id: "products",   label: "Produits",      icon: "📦" },
    ];

    let activeTab = TABS[0].id;
    let chatHistory = [];

    function render() {
        navContainer.innerHTML = TABS.map(tab => `
            <button class="nav-button ${tab.id === activeTab ? 'active' : ''}" data-tab="${tab.id}">
                <span style="font-size: 15px;">${tab.icon}</span>
                <span>${tab.label}</span>
            </button>
        `).join('');

        mainBody.innerHTML = TABS.map(tab => `<div id="page-${tab.id}" class="page ${tab.id === activeTab ? 'active' : ''}"></div>`).join('');

        const currentTab = TABS.find(t => t.id === activeTab);
        headerTitle.innerHTML = `${currentTab.icon} ${currentTab.label}`;
        currentDateEl.textContent = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: 'numeric' });

        renderActivePageContent();

        navContainer.querySelectorAll('.nav-button').forEach(btn => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.tab;
                render();
            });
        });
    }

    function renderActivePageContent() {
        const page = document.getElementById(`page-${activeTab}`);
        if (!page) return;
        page.innerHTML = '<h1>Loading content...</h1>';

        if (activeTab === 'analytics') {
            const analytics = SharedMemory.getAnalytics();
            page.innerHTML = `
                <h1>📊 Real-Time Analytics</h1>
                <p>Live metrics from your customer-facing shop.</p>
                <div class="analytics-grid">
                    ${renderStatCard('Total Sessions', analytics.totalSessions, 'leaderboard')}
                    ${renderStatCard('Total Messages', analytics.totalMessages, 'chat')}
                    ${renderStatCard('Unresolved Requests', analytics.unresolvedRequests.length, 'help')}
                </div>
                ${renderTable('Top Search Terms', ['Term', 'Count'], analytics.topTerms)}
                ${renderTable('Most Interacted Products', ['Product', 'Interactions'], analytics.topProducts.map(([name, data]) => [name, `${data.asks} asks, ${data.views} views`]))}
                ${renderTable('Unresolved Customer Requests', ['Item', 'Times Requested'], analytics.unresolvedRequests.map(r => [r.item, r.count]))}
            `;
        } else if (activeTab === 'products') {
             renderProductManagementPage(page);
        } else {
             page.innerHTML = `<h1>${TABS.find(t=>t.id === activeTab).icon} ${TABS.find(t=>t.id === activeTab).label}</h1><p>Content for ${activeTab}.</p>`;
        }
    }
    
    function renderProductManagementPage(container) {
        const products = ProductStore.getAll();
        let productHtml = products.map(p => `
            <div class="product-card">
                <img src="${p.image || ''}" class="product-image" alt="${p.name}" onerror="this.style.display='none'" />
                <div class="product-details">
                    <input class="product-input-name" data-id="${p.id}" value="${p.name}" />
                    <input class="product-input-price" data-id="${p.id}" type="number" value="${p.price}" />
                    <input class="product-input-category" data-id="${p.id}" value="${p.category}" />
                    <textarea class="product-input-desc" data-id="${p.id}">${p.description || ''}</textarea>
                    <input class="product-input-image" data-id="${p.id}" placeholder="Image URL" value="${p.image || ''}"/>
                    <button class="delete-product-btn" data-id="${p.id}">Delete</button>
                </div>
            </div>
        `).join('');

        container.innerHTML = `
            <h1>📦 Product Management</h1>
            <p>Add, edit, or remove products from your catalog.</p>
             <div class="add-product-form">
                <h3>Add New Product</h3>
                <input id="new-product-name" placeholder="Name" />
                <input id="new-product-price" type="number" placeholder="Price" />
                <input id="new-product-category" placeholder="Category" />
                <textarea id="new-product-desc" placeholder="Description"></textarea>
                <input id="new-product-image" placeholder="Image URL" />
                <button id="add-product-btn">Add Product</button>
            </div>
            <div class="product-list">${productHtml}</div>
        `;

        // Event Listeners for product management
        container.querySelector('#add-product-btn').addEventListener('click', () => {
            const newProduct = {
                id: `p_${Date.now()}`,
                name: document.getElementById('new-product-name').value,
                price: parseFloat(document.getElementById('new-product-price').value) || 0,
                category: document.getElementById('new-product-category').value,
                description: document.getElementById('new-product-desc').value,
                 image: document.getElementById('new-product-image').value,
                inStock: true,
            };
            if (!newProduct.name || !newProduct.price) { alert("Name and Price are required."); return; }
            const currentProducts = ProductStore.getAll();
            ProductStore.saveAll([newProduct, ...currentProducts]);
            render();
        });

        container.querySelectorAll('.delete-product-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.dataset.id;
                const currentProducts = ProductStore.getAll();
                ProductStore.saveAll(currentProducts.filter(p => p.id !== id));
                render();
            });
        });
        
        // Throttled update for input fields
        let timeout;
        container.querySelectorAll('.product-details input, .product-details textarea').forEach(input => {
            input.addEventListener('input', (e) => {
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    const id = e.target.dataset.id;
                    const field = e.target.className.replace('product-input-','');
                    const value = e.target.value;
                    const products = ProductStore.getAll();
                    const productIndex = products.findIndex(p => p.id === id);
                    if(productIndex > -1) {
                        if(field === 'price') products[productIndex][field] = parseFloat(value);
                        else products[productIndex][field] = value;
                        ProductStore.saveAll(products);
                    }
                }, 500);
            });
        });
    }

    function renderStatCard(title, value, icon) {
        return `<div class="stat-card"><h3><span class="material-icons">${icon}</span> ${title}</h3><p>${value}</p></div>`;
    }

    function renderTable(title, headers, rows) {
        let headerHtml = headers.map(h => `<th>${h}</th>`).join('');
        let bodyHtml = rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('');
        return `<div class="table-container"><h3>${title}</h3><table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
    }

    // --- Chatbot Logic ---
    fab.addEventListener('click', () => chatWindow.classList.toggle('hidden'));
    closeChatBtn.addEventListener('click', () => chatWindow.classList.add('hidden'));

    async function sendMessage() {
        const text = chatInput.value.trim();
        if (!text || !apiKey) return;
        addMessage('user', text);
        chatInput.value = '';

        const fullContext = SharedMemory.getEmployeeContext();

        const systemPrompt = `You are a professional, data-driven business advisor for ${businessName}. Your role is to provide actionable insights based on the real-time analytics provided. Be concise, expert, and focused on business growth. Use the data to answer questions and make recommendations.`;

        chatHistory.push({ role: 'user', content: text });

        try {
             const res = await fetch(GROQ_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
                body: JSON.stringify({
                    model: GROQ_MODEL, max_tokens: 600, temperature: 0.3,
                    messages: [
                        { role: 'system', content: `${systemPrompt}\n\n--- REAL-TIME DATA ---\n${fullContext}` },
                        ...chatHistory
                    ]
                })
            });
            const data = await res.json();
            const reply = data.choices?.[0]?.message?.content || 'Sorry, I couldn\'t get a response.';
            addMessage('bot', reply);
            chatHistory.push({ role: 'assistant', content: reply });
        } catch (err) {
            addMessage('bot', `Error: ${err.message}`);
        }
    }
    
    sendBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });

    function addMessage(role, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-msg ${role}`;
        msgDiv.innerHTML = `<div class="chat-bubble">${text.replace(/\n/g, '<br>')}</div>`;
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function shiftLightness(color, delta, alpha = 1) {
    if (!color) return '';
    try {
        let r, g, b;
        if (color.startsWith('#')) {
            r = parseInt(color.substring(1, 3), 16);
            g = parseInt(color.substring(3, 5), 16);
            b = parseInt(color.substring(5, 7), 16);
        } else {
             const match = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
             if (!match) return color;
             [,r, g, b] = match.map(Number);
        }

        r = Math.max(0, Math.min(255, r + delta));
        g = Math.max(0, Math.min(255, g + delta));
        b = Math.max(0, Math.min(255, b + delta));

        if (alpha < 1) {
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        } else {
            const toHex = c => ('0' + c.toString(16)).slice(-2);
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        }
    } catch (e) {
        console.error("Error shifting lightness: ", e, color);
        return color; 
    }
}


    // Initial Render
    addMessage('bot', `Welcome, ${businessName} manager! Ask me anything about your store's real-time performance or for strategic advice.`);
    render();
});
