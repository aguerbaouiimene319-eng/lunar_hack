
const ProductStore = {
    DB_KEY: 'product_catalog',
    INIT_KEY: 'product_catalog_initialized',
    _initialized: false,

    getAll() {
        try {
            return JSON.parse(localStorage.getItem(this.DB_KEY) || '[]');
        } catch {
            return [];
        }
    },

    saveAll(products) {
        localStorage.setItem(this.DB_KEY, JSON.stringify(products));
    },
    
    isInitialized() {
        if (this._initialized) return true;
        this._initialized = localStorage.getItem(this.INIT_KEY) === 'true';
        return this._initialized;
    },

    markInitialized() {
        this._initialized = true;
        localStorage.setItem(this.INIT_KEY, 'true');
    },

    getCatalogContext() {
        const products = this.getAll();
        if (products.length === 0) return 'No products are currently in the catalog.';

        return products.map(p => {
            const attributes = Object.entries(p.attributes || {}).map(([k, v]) => `${k}: ${v}`).join(', ');
            return `- ${p.name} (ID: ${p.id}, Price: $${p.price}, Category: ${p.category}, In Stock: ${p.inStock ? 'Yes' : 'No'}${attributes ? `, ${attributes}` : ''})`
        }).join('\n');
    },

    async generateCatalog(businessContext, apiKey) {
        const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
        const GROQ_MODEL = 'llama-3.3-70b-versatile';
        
        const systemPrompt = `You are a product catalog generator for a new online store. Based on the business context, create a realistic and appealing list of 10-15 products. For each product, provide a unique ID (e.g., p_123), name, price (number), category, a short description (1-2 sentences), an image URL (use placeholder images from unsplash or pexels), and an inStock status (boolean). Respond with ONLY a valid, minified JSON array of product objects, with no other text or explanations.`;
        
        const userPrompt = `Generate a product catalog for my business, "${businessContext.businessName}". Context: ${JSON.stringify(businessContext.answers)}`;
        
        const res = await fetch(GROQ_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: GROQ_MODEL, temperature: 0.8, max_tokens: 2000,
                messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
                response_format: { type: 'json_object' }
            })
        });

        if (!res.ok) throw new Error(`Catalog generation failed: HTTP ${res.status}`);
        const data = await res.json();
        // The model might return a JSON object with a 'products' key
        const productArray = data.choices[0].message.content.products || JSON.parse(data.choices[0].message.content);
        if(!Array.isArray(productArray)) throw new Error("Invalid format from API, did not return an array.")
        return productArray;
    }
};
