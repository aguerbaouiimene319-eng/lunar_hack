/* products.js
   Product data model, localStorage persistence, and AI-assisted catalog generation.
   The Product class defines a flexible schema; attribute keys vary by business type
   (e.g. food → calories/allergens, clothing → sizes/colors/material, etc.)
*/

const PRODUCTS_KEY          = 'storeProducts';
const PRODUCTS_INIT_KEY     = 'storeProductsInitialized';

// ── Product class ────────────────────────────────────────────────────────────

class Product {
    constructor(data = {}) {
        this.id          = data.id          || `p_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
        this.name        = data.name        || 'Unnamed Product';
        this.price       = typeof data.price === 'number' ? data.price : 0;
        this.category    = data.category    || 'General';
        this.description = data.description || '';
        this.inStock     = data.inStock     !== undefined ? data.inStock : true;
        this.quantity    = data.quantity    || 0;
        this.attributes  = data.attributes  || {};   // dynamic per business type
        this.salesCount  = data.salesCount  || 0;
        this.viewCount   = data.viewCount   || 0;
        this.createdAt   = data.createdAt   || Date.now();
    }

    /** One-line summary for product belt display */
    toShortString() {
        const status = this.inStock ? 'In Stock' : 'Out of Stock';
        return `${this.name} ($${this.price.toFixed(2)}) — ${this.category} [${status}]`;
    }

    /** Multi-line block injected into AI context */
    toContextBlock() {
        const attrLines = Object.entries(this.attributes)
            .map(([k, v]) => `    ${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
            .join('\n');
        return [
            `• ${this.name}`,
            `  Price: $${this.price.toFixed(2)}  |  Category: ${this.category}  |  ${this.inStock ? `In Stock (qty: ${this.quantity})` : 'OUT OF STOCK'}`,
            `  ${this.description}`,
            attrLines ? `  Attributes:\n${attrLines}` : ''
        ].filter(Boolean).join('\n');
    }
}

// ── ProductStore ─────────────────────────────────────────────────────────────

const ProductStore = {

    getAll() {
        try {
            const raw = localStorage.getItem(PRODUCTS_KEY);
            if (!raw) return [];
            return JSON.parse(raw).map(d => new Product(d));
        } catch (e) {
            console.error('ProductStore.getAll:', e);
            return [];
        }
    },

    save(product) {
        const all = this.getAll();
        const idx = all.findIndex(p => p.id === product.id);
        idx >= 0 ? (all[idx] = product) : all.push(product);
        localStorage.setItem(PRODUCTS_KEY, JSON.stringify(all));
        return product;
    },

    saveAll(products) {
        localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    },

    delete(id) {
        this.saveAll(this.getAll().filter(p => p.id !== id));
    },

    isInitialized() {
        return !!localStorage.getItem(PRODUCTS_INIT_KEY);
    },

    markInitialized() {
        localStorage.setItem(PRODUCTS_INIT_KEY, 'true');
    },

    /** Full catalog block for injecting into AI system prompt */
    getCatalogContext() {
        const products = this.getAll();
        if (products.length === 0) return '  (No products added yet.)';
        return products.map(p => p.toContextBlock()).join('\n\n');
    },

    // ── AI-assisted catalog generation ──────────────────────────────────────

    /**
     * Calls Groq to generate a sample product catalog based on business context.
     * Returns an array of Product instances.
     */
    async generateCatalog(businessContext, apiKey) {
        const { businessName, answers = {} } = businessContext;

        const prompt = `You are setting up a product catalog for an online store.

Store name: "${businessName}"
Business type: ${answers.business || 'retail'}
Target audience: ${answers.audience || 'general public'}
Brand vibe: ${answers.vibe || 'modern'}

Generate exactly 6 sample products that would realistically be sold by this business.

Return ONLY a valid JSON array — no markdown fences, no explanation, no extra text. Use this exact schema:
[
  {
    "name": "string",
    "price": number,
    "category": "string",
    "description": "one sentence description (max 15 words)",
    "inStock": true,
    "quantity": number (between 10 and 150),
    "attributes": {
      // choose 3-6 attributes most relevant to THIS business type:
      // FOOD/RESTAURANT: "calories": number, "ingredients": ["..."], "allergens": ["..."], "servingSize": "string", "dietaryInfo": ["vegan","gluten-free",...]
      // CLOTHING/FASHION: "sizes": ["XS","S","M","L","XL"], "colors": ["color1","color2"], "material": "string", "gender": "Unisex|Men|Women", "care": "string"
      // ELECTRONICS/TECH: "brand": "string", "warranty": "string", "connectivity": "string", "weight": "string", "specs": "string"
      // BOOKS/MEDIA: "author": "string", "genre": "string", "pages": number, "language": "string", "publisher": "string"
      // HEALTH/BEAUTY: "skinType": "string", "volume": "string", "ingredients": ["..."], "crueltyFree": boolean
      // SPORTS/OUTDOOR: "sizes": [...], "material": "string", "weight": "string", "suitableFor": ["..."]
      // GENERAL: pick the most sensible 3-5 attributes for this specific product
    }
  }
]`;

        const res = await fetch(GROQ_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: GROQ_MODEL,
                max_tokens: 2000,
                temperature: 0.6,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a product catalog generator. Always respond with valid JSON only — no markdown, no explanation, no extra text whatsoever.'
                    },
                    { role: 'user', content: prompt }
                ]
            })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err?.error?.message || `HTTP ${res.status}`);
        }

        const data = await res.json();
        const text = (data.choices?.[0]?.message?.content || '[]').trim()
            .replace(/```json|```/g, '').trim();

        const parsed = JSON.parse(text);
        return parsed.map(d => new Product(d));
    }
};

// Expose globally
window.Product      = Product;
window.ProductStore = ProductStore;
