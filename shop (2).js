/* shop.js — Customer-facing shop logic with MOCK AUTH */

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL    = 'llama-3.3-70b-versatile';

// ── MOCK AUTH ────────────────────────────────────────────────────────────────
const MockAuth = {
    USERS_KEY: 'mock_users',
    SESSION_KEY: 'mock_session',
    ADMIN_EMAIL: 'admin@gmail.com',
    ADMIN_PASS: 'admin1234',

    _getUsers() {
        try {
            return JSON.parse(localStorage.getItem(this.USERS_KEY) || '[]');
        } catch {
            return [];
        }
    },

    _saveUsers(users) {
        localStorage.setItem(this.USERS_KEY, JSON.stringify(users));
    },

    async fetchSignInMethodsForEmail(email) {
        const users = this._getUsers();
        const userExists = users.some(u => u.email === email) || email === this.ADMIN_EMAIL;
        await new Promise(res => setTimeout(res, 300));
        return userExists ? ['password'] : [];
    },

    async createUserWithEmailAndPassword(email, password) {
        if (email === this.ADMIN_EMAIL) throw new Error("Cannot create account with this email.");
        const users = this._getUsers();
        if (users.some(u => u.email === email)) {
            throw new Error("An account with this email already exists.");
        }
        users.push({ email, password });
        this._saveUsers(users);
        await this.signInWithEmailAndPassword(email, password);
        return { user: { email } };
    },

    async signInWithEmailAndPassword(email, password) {
        if (email === this.ADMIN_EMAIL && password === this.ADMIN_PASS) {
            console.log('Admin login successful, redirecting...');
            window.location.href = 'smartini.html'; // CORRECTED REDIRECT TO THE HTML PAGE
            await new Promise(res => setTimeout(res, 5000));
            return;
        }
        const users = this._getUsers();
        const user = users.find(u => u.email === email);
        if (!user || user.password !== password) {
            throw new Error("Invalid email or password.");
        }
        localStorage.setItem(this.SESSION_KEY, JSON.stringify({ email }));
        await new Promise(res => setTimeout(res, 300));
        return { user: { email } };
    },

    async signOut() {
        localStorage.removeItem(this.SESSION_KEY);
        return;
    },

    getCurrentUser() {
        try {
            return JSON.parse(localStorage.getItem(this.SESSION_KEY));
        } catch {
            return null;
        }
    },
};

document.addEventListener('DOMContentLoaded', async () => {
    const auth = MockAuth;

    let companionData = {};
    try {
        companionData = JSON.parse(localStorage.getItem('companionData') || '{}');
    } catch {}

    const {
        businessName = 'My Store',
        logo         = null,
        apiKey       = '',
        answers      = {},
        palette      = []
    } = companionData;

    const root = document.documentElement;
    if (palette.length >= 3) {
        const [primary, accent, background] = palette;
        root.style.setProperty('--amazon-blue', primary);
        root.style.setProperty('--amazon-light-blue', shiftLightness(primary, +15));
        root.style.setProperty('--amazon-orange', accent);
        root.style.setProperty('--background-color', background);
        root.style.setProperty('--section-bg-color', '#ffffff');
        root.style.setProperty('--section-border-color', shiftLightness(primary, +55));
    }

    const shopBrandEl = document.getElementById('shopBrand');
    const shopLogoEl  = document.getElementById('shopLogo');
    if (shopBrandEl) shopBrandEl.textContent = businessName;
    if (shopLogoEl && logo) shopLogoEl.src = logo;
    
    const adBanner          = document.querySelector('.ad-placeholder');
    const adBannerContainer = document.querySelector('.left-banner');
    const header            = document.querySelector('.top-banner');
    const footer            = document.querySelector('.site-footer');

    if (adBanner && adBannerContainer && header && footer) {
        const topMargin = 20;
        const onScroll  = () => {
            if (window.innerWidth <= 1024) {
                adBanner.classList.remove('is-sticky');
                adBanner.style.top = null;
                return;
            }
            const hh     = header.offsetHeight;
            const ah     = adBanner.offsetHeight;
            const scrollY = window.scrollY;
            const cTop   = adBannerContainer.getBoundingClientRect().top + scrollY;
            const fTop   = footer.getBoundingClientRect().top + scrollY;
            const start  = cTop - hh - topMargin;
            const defTop = hh + topMargin;

            if (scrollY > start) {
                adBanner.classList.add('is-sticky');
                adBanner.style.top = (scrollY + defTop + ah > fTop)
                    ? `${fTop - scrollY - ah}px`
                    : `${defTop}px`;
            } else {
                adBanner.classList.remove('is-sticky');
                adBanner.style.top = null;
            }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
    }

    const signInBtn = document.getElementById('signInHeaderButton');
    const currentUser = auth.getCurrentUser();

    if (currentUser) {
        if (signInBtn) {
            signInBtn.innerHTML = `<span class="material-icons">logout</span><span class="nav-button-text">Sign Out</span>`;
            signInBtn.id = 'signOutButton';
            signInBtn.addEventListener('click', e => {
                e.preventDefault();
                auth.signOut().then(() => location.reload());
            });
        }
        const recSection = document.getElementById('recommended-products-section');
        if(recSection) recSection.style.display = 'block';
    } else {
        const notifBtn = document.getElementById('notificationsButton');
        const cartBtn  = document.getElementById('cartButton');
        const showTooltip = el => {
            if (el) {
                el.classList.add('active');
                setTimeout(() => el.classList.remove('active'), 2000);
            }
        };
        notifBtn?.addEventListener('click', e => { e.preventDefault(); showTooltip(notifBtn); });
        cartBtn?.addEventListener('click', e => { e.preventDefault(); showTooltip(cartBtn); });
    }

    const authModal     = document.getElementById('authModal');
    const closeModalBtn = document.getElementById('closeModalButton');
    const modalContent  = document.getElementById('modal-content-container');

    const showModal = () => authModal.classList.remove('hidden');
    const hideModal = () => authModal.classList.add('hidden');

    const templates = {
        emailPrompt: () => `
            <div class="auth-form">
                <div class="auth-logo-area"><span class="material-icons auth-icon">storefront</span></div>
                <h2>Sign In</h2>
                <p class="auth-subtitle">Enter your email to continue</p>
                <div class="form-group">
                    <label for="emailInput">Email address</label>
                    <input type="email" id="emailInput" placeholder="you@example.com" autocomplete="email">
                </div>
                <button class="form-button" id="continueButton">Continue</button>
                <p class="auth-footer-note">By continuing, you agree to our <a href="terms.txt" target="_blank">Terms of Service</a>.</p>
            </div>`,

        signIn: email => `
            <div class="auth-form">
                <button class="auth-back-btn" id="backToEmailBtn"><span class="material-icons">arrow_back</span></button>
                <div class="auth-logo-area"><span class="material-icons auth-icon">lock</span></div>
                <h2>Welcome back</h2>
                <p class="auth-subtitle">Signing in as <strong>${email}</strong></p>
                <div class="form-group">
                    <label for="passwordInput">Password</label>
                    <div class="password-wrapper">
                        <input type="password" id="passwordInput" placeholder="Your password" autocomplete="current-password">
                        <button type="button" class="toggle-pw" id="togglePw1"><span class="material-icons">visibility</span></button>
                    </div>
                </div>
                <a href="#" class="forgot-password-link" id="forgotPasswordLink">Forgot password?</a>
                <button class="form-button" id="signInSubmit">Sign In</button>
            </div>`,

        signUp: email => `
            <div class="auth-form">
                <button class="auth-back-btn" id="backToEmailBtn"><span class="material-icons">arrow_back</span></button>
                <div class="auth-logo-area"><span class="material-icons auth-icon">person_add</span></div>
                <h2>Create account</h2>
                <p class="auth-subtitle">New account for <strong>${email}</strong></p>
                <div class="form-group">
                    <label for="newPassword">Create password</label>
                    <div class="password-wrapper">
                        <input type="password" id="newPassword" placeholder="Min. 6 characters" autocomplete="new-password">
                        <button type="button" class="toggle-pw" id="togglePw2"><span class="material-icons">visibility</span></button>
                    </div>
                </div>
                <div class="form-group">
                    <label for="confirmPassword">Confirm password</label>
                    <input type="password" id="confirmPassword" placeholder="Re-enter password">
                </div>
                <div class="terms-checkbox">
                    <input type="checkbox" id="agreeTerms">
                    <label for="agreeTerms">I agree to the <a href="terms.txt" target="_blank">Terms of Service</a></label>
                </div>
                <button class="form-button" id="signUpSubmit">Create Account</button>
            </div>`,

        loading: msg => `
            <div class="auth-form auth-loading">
                <div class="auth-spinner"></div>
                <p>${msg || 'Please wait…'}</p>
            </div>`,

        success: msg => `
            <div class="auth-form auth-success">
                <span class="material-icons auth-success-icon">check_circle</span>
                <h2>${msg || 'Success!'}</h2>
            </div>`
    };

    const showView = (view, ...args) => {
        modalContent.innerHTML = templates[view](...args);
        const togPw = (btnId, inpId) => {
            document.getElementById(btnId)?.addEventListener('click', () => {
                const inp = document.getElementById(inpId);
                inp.type  = inp.type === 'password' ? 'text' : 'password';
                document.getElementById(btnId).querySelector('.material-icons').textContent =
                    inp.type === 'password' ? 'visibility' : 'visibility_off';
            });
        };
        togPw('togglePw1', 'passwordInput');
        togPw('togglePw2', 'newPassword');
        document.getElementById('backToEmailBtn')?.addEventListener('click', () => showView('emailPrompt'));
    };

    document.body.addEventListener('click', e => {
        if (e.target.closest('#signInHeaderButton')) {
            e.preventDefault();
            showView('emailPrompt');
            showModal();
        }
    });
    closeModalBtn?.addEventListener('click', hideModal);
    authModal?.addEventListener('click', e => { if (e.target === authModal) hideModal(); });

    modalContent.addEventListener('click', async e => {
        const t = e.target.closest('button,a');
        if (!t) return;
        e.preventDefault();
        const id = t.id;

        if (id === 'continueButton') {
            const email = document.getElementById('emailInput')?.value.trim();
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                markError('emailInput', 'Please enter a valid email.'); return;
            }
            showView('loading', 'Checking account…');
            try {
                const methods = await auth.fetchSignInMethodsForEmail(email);
                showView(methods.length > 0 ? 'signIn' : 'signUp', email);
            } catch (err) { showView('emailPrompt'); markError('emailInput', err.message); }
        }

        if (id === 'signInSubmit') {
            const pw    = document.getElementById('passwordInput')?.value;
            const email = modalContent.querySelector('strong')?.textContent;
            showView('loading', 'Signing you in…');
            try {
                await auth.signInWithEmailAndPassword(email, pw);
                 // No reload here, redirect handles it for admin
                if (email !== MockAuth.ADMIN_EMAIL) {
                    showView('success', 'Signed in!');
                    setTimeout(()=> location.reload(), 1000);
                }
            } catch (err) { showView('signIn', email); markError('passwordInput', err.message); }
        }

        if (id === 'signUpSubmit') {
            const pw      = document.getElementById('newPassword')?.value;
            const confirm = document.getElementById('confirmPassword')?.value;
            const agreed  = document.getElementById('agreeTerms')?.checked;
            const email   = modalContent.querySelector('strong')?.textContent;
            if (!agreed)       { markError('agreeTerms', 'You must agree to the terms.'); return; }
            if (pw !== confirm) { markError('confirmPassword', 'Passwords do not match.'); return; }
            if (pw.length < 6)  { markError('newPassword', 'Minimum 6 characters.'); return; }
            showView('loading', 'Creating your account…');
            try {
                await auth.createUserWithEmailAndPassword(email, pw);
                showView('success', 'Account created!');
                setTimeout(()=> location.reload(), 1000);
            } catch (err) { showView('signUp', email); markError('newPassword', err.message); }
        }
    });
    
    function markError(inputId, msg) {
        const el = document.getElementById(inputId);
        if (!el) return;
        const existingError = el.parentNode.querySelector('.input-error');
        if(existingError) existingError.remove();

        el.style.borderColor = '#e53935';
        const e = document.createElement('span');
        e.className   = 'input-error';
        e.textContent = msg;
        el.parentNode.insertBefore(e, el.nextSibling);
        
        el.addEventListener('input', () => {
            el.style.borderColor = '';
            e.remove();
        }, { once: true });
    }

    const searchBtn   = document.getElementById('searchButton');
    const searchInput = document.getElementById('searchInput');
    const beltContainer = document.getElementById('product-belt-container');

    const filterProducts = () => {
        const term = searchInput.value.toLowerCase();
        beltContainer?.querySelectorAll('.product-card-placeholder').forEach(c => {
            const name = c.querySelector('.product-name')?.textContent.toLowerCase() || '';
            c.style.display = name.includes(term) ? 'flex' : 'none';
        });
    };
    searchBtn?.addEventListener('click', filterProducts);
    searchInput?.addEventListener('keyup', e => { if (e.key === 'Enter') filterProducts(); });
    searchInput?.addEventListener('input', () => { if (!searchInput.value) filterProducts(); });

    await initProductCatalog(apiKey, { businessName, answers });
    renderProductCards('product-belt-container', ProductStore.getAll());
    if (currentUser) renderRecommendedProducts();
    renderCategories();

    const fab         = document.getElementById('support-fab');
    const chatWindow  = document.getElementById('chat-window');
    const closeChatBtn = document.getElementById('closeChatButton');
    const chatMsgs    = document.getElementById('chat-messages');
    const chatInput   = document.getElementById('chatInput');
    const sendBtn     = document.getElementById('sendChatButton');
    const noKeyPanel  = document.getElementById('chat-no-key');
    const genPanel    = document.getElementById('chat-generating');
    const genText     = document.getElementById('chat-gen-text');
    const inputArea   = document.getElementById('chat-input-area');

    let chatHistory   = [];
    let sessionId     = `s_${Date.now()}`;

    SharedMemory.incrementSession();

    fab?.addEventListener('click', () => {
        chatWindow.classList.toggle('hidden');
        if (!chatWindow.classList.contains('hidden')) initChatView();
    });
    closeChatBtn?.addEventListener('click', () => chatWindow.classList.add('hidden'));

    function showChatPanel(panel) {
        [noKeyPanel, genPanel, chatMsgs, inputArea].forEach(p => {
            if (p) p.style.display = 'none';
        });
        if (panel) panel.style.display = 'flex';
    }

    function initChatView() {
        if (!apiKey) {
            showChatPanel(noKeyPanel);
            return;
        }
        if (chatHistory.length > 0) {
            showChatPanel(chatMsgs);
            inputArea.style.display = 'flex';
            return;
        }
        showChatPanel(chatMsgs);
        inputArea.style.display = 'flex';
        addMsg('bot',
            `Hi! I'm your shopping assistant at **${businessName}**. I know every product in the store — ask me anything! 🛍️`
        );
    }

    function buildSystemPrompt() {
        const catalog = ProductStore.getCatalogContext();
        const memCtx  = SharedMemory.getCustomerContext();

        return `You are a friendly, knowledgeable shopping assistant working at "${businessName}".\n\nBUSINESS CONTEXT:\n- What we sell : ${answers.business || 'a variety of products'}\n- Our customers: ${answers.audience || 'general public'}\n- Our brand vibe: ${answers.vibe   || 'warm and helpful'}\n\nFULL PRODUCT CATALOG (use this as your source of truth):\n${catalog}\n\nYOUR RESPONSIBILITIES:\n1. Help customers find products that match their taste, budget, and needs.\n2. Answer detailed product questions — if the product has calorie info, provide it; if it has sizes/colors, list them; if it has specs, explain them. Use the attributes in the catalog.\n3. Recommend products proactively based on what the customer tells you about themselves.\n4. If a customer asks for something NOT in the catalog, acknowledge it warmly, suggest the closest alternative, and note that you'll pass the request to the team.\n5. Keep responses concise but complete. Use bullet points for product details.\n6. Be warm, enthusiastic, and genuinely helpful — you love this store.\n\n${memCtx ? `CURRENT SESSION CONTEXT:\n${memCtx}` : ''}\n\nIMPORTANT: Never make up products that are not in the catalog. If something isn't available, say so honestly and offer an alternative.`;
    }

    async function sendMessage() {
        const text = chatInput?.value.trim();
        if (!text || !apiKey) return;

        chatInput.value = '';
        chatInput.style.height = 'auto';

        addMsg('user', text);
        SharedMemory.addCustomerRequest(text, sessionId);
        chatHistory.push({ role: 'user', content: text });

        ProductStore.getAll().forEach(p => {
            if (text.toLowerCase().includes(p.name.toLowerCase())) {
                SharedMemory.addProductInteraction(p.name, 'ask');
            }
        });

        addTyping();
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
                    max_tokens: 600,
                    temperature: 0.7,
                    messages: [
                        { role: 'system', content: buildSystemPrompt() },
                        ...chatHistory
                    ]
                })
            });

            removeTyping();

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err?.error?.message || `HTTP ${res.status}`);
            }

            const data   = await res.json();
            const reply  = data.choices?.[0]?.message?.content || 'Sorry, I couldn\'t respond. Please try again.';

            chatHistory.push({ role: 'assistant', content: reply });
            addMsg('bot', reply);

            if (/not (in|available|carry|have|stock)|don't (carry|have|sell)|out of stock/i.test(reply)) {
                SharedMemory.addUnresolvedRequest(text.slice(0, 80));
            }

        } catch (err) {
            removeTyping();
            addMsg('bot', `⚠️ ${err.message}`);
            chatHistory.pop();
            console.error('Chat error:', err);
        } finally {
            sendBtn.disabled = false;
            chatInput.focus();
        }
    }

    function addMsg(role, text) {
        const wrap   = document.createElement('div');
        wrap.className = `chat-msg chat-msg--${role}`;
        const bubble = document.createElement('div');
        bubble.className = 'chat-bubble';
        bubble.innerHTML = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
        wrap.appendChild(bubble);
        chatMsgs.appendChild(wrap);
        chatMsgs.scrollTop = chatMsgs.scrollHeight;
    }

    function addTyping() {
        const wrap    = document.createElement('div');
        wrap.className = 'chat-msg chat-msg--bot';
        wrap.id        = 'typing-indicator';
        wrap.innerHTML = `<div class="chat-bubble typing-bubble"><span></span><span></span><span></span></div>`;
        chatMsgs.appendChild(wrap);
        chatMsgs.scrollTop = chatMsgs.scrollHeight;
    }
    function removeTyping() { document.getElementById('typing-indicator')?.remove(); }

    sendBtn?.addEventListener('click', sendMessage);
    chatInput?.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
    chatInput?.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
    });
});

function renderProductCards(containerId, products) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    if (!products || products.length === 0) {
        container.innerHTML = '<p style="color:#888;padding:20px">No products to display.</p>';
        return;
    }

    products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'product-card-placeholder';
        const rating = p.attributes?.rating || (4 + Math.random()).toFixed(1);
        const stockBadge = p.inStock ? '<span class="stock-badge in-stock">In Stock</span>' : '<span class="stock-badge out-stock">Out of Stock</span>';

        card.innerHTML = `
            <div class="product-image-placeholder">
                <span class="material-icons product-img-icon">inventory_2</span>
            </div>
            <div class="product-info">
                <span class="product-name" title="${p.name}">${p.name}</span>
                <span class="product-category">${p.category}</span>
                <div class="product-rating">
                    <span>${rating}</span>
                    <span class="material-icons">star</span>
                </div>
                <div class="product-price">$${p.price.toFixed(2)}</div>
                ${stockBadge}
            </div>`;
        card.addEventListener('mouseenter', () => {
            SharedMemory.addProductInteraction(p.name, 'view');
        });
        container.appendChild(card);
    });
}

function renderRecommendedProducts() {
    const allProducts = ProductStore.getAll();
    if (allProducts.length === 0) return;

    const interactions = SharedMemory.get().productInteractions; // CORRECTED FUNCTION CALL
    let recommended = [];

    if (Object.keys(interactions).length > 0) {
        const interactedNames = Object.keys(interactions);
        recommended = allProducts.filter(p => interactedNames.includes(p.name));
    }

    if (recommended.length === 0) {
        const randomIndex = Math.floor(Math.random() * allProducts.length);
        recommended.push(allProducts[randomIndex]);
    }

    renderProductCards('recommended-belt-container', recommended);
}

async function initProductCatalog(apiKey, businessContext) {
    if (ProductStore.isInitialized()) return;
    if (!apiKey) { ProductStore.markInitialized(); return; }
    try {
        const products = await ProductStore.generateCatalog(businessContext, apiKey);
        ProductStore.saveAll(products);
        ProductStore.markInitialized();
    } catch (err) {
        console.error('Catalog generation failed:', err);
        ProductStore.markInitialized();
    }
}

function renderCategories() {
    const grid = document.getElementById('category-grid');
    if (!grid) return;

    const products    = ProductStore.getAll();
    const categories  = [...new Set(products.map(p => p.category))];
    grid.innerHTML = '';
    const fallback = ['Electronics','Books','Home & Kitchen','Fashion','Toys & Games','Sports'];
    const list     = categories.length > 0 ? categories : fallback;

    list.forEach(cat => {
        const card = document.createElement('div');
        card.className   = 'category-card-placeholder';
        card.innerHTML   = `<span>${cat}</span>`;
        grid.appendChild(card);
    });
}

function shiftLightness(color, delta) {
    try {
        const el = document.createElement('div');
        el.style.color = color;
        document.body.appendChild(el);
        const computed = window.getComputedStyle(el).color;
        document.body.removeChild(el);

        const m = computed.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        if (!m) return color;

        let [r, g, b] = [+m[1]/255, +m[2]/255, +m[3]/255];
        const max = Math.max(r,g,b), min = Math.min(r,g,b);
        let h=0, s=0, l=(max+min)/2;

        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d/(2-max-min) : d/(max+min);
            switch (max) {
                case r: h = (g-b)/d + (g<b ? 6:0); break;
                case g: h = (b-r)/d + 2; break;
                case b: h = (r-g)/d + 4; break;
            }
            h /= 6;
        }

        l = Math.min(1, Math.max(0, l + delta/100));
        return `hsl(${Math.round(h*360)},${Math.round(s*100)}%,${Math.round(l*100)}%)`;
    } catch { return color; }
}
