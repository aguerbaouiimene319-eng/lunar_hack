
const SharedMemory = {
    DB_KEY: 'shared_memory_db',

    _getData() {
        try {
            const data = localStorage.getItem(this.DB_KEY);
            return data ? JSON.parse(data) : this._getDefaults();
        } catch {
            return this._getDefaults();
        }
    },

    _saveData(data) {
        localStorage.setItem(this.DB_KEY, JSON.stringify(data));
    },

    _getDefaults() {
        return {
            totalSessions: 0,
            customerRequests: [], // { text, sessionId, timestamp }
            productInteractions: {}, // { productName: { views: N, asks: N } }
            unresolvedRequests: [], // { item, count }
        };
    },
    
    get() {
        return this._getData();
    },

    incrementSession() {
        const data = this._getData();
        data.totalSessions += 1;
        this._saveData(data);
    },

    addCustomerRequest(text, sessionId) {
        const data = this._getData();
        data.customerRequests.push({ text, sessionId, timestamp: new Date().toISOString() });
        // Keep it from getting too big
        if (data.customerRequests.length > 200) {
            data.customerRequests.shift();
        }
        this._saveData(data);
    },

    addProductInteraction(productName, type = 'view') {
        const data = this._getData();
        if (!data.productInteractions[productName]) {
            data.productInteractions[productName] = { views: 0, asks: 0 };
        }
        if (type === 'view') data.productInteractions[productName].views += 1;
        if (type === 'ask') data.productInteractions[productName].asks += 1;
        this._saveData(data);
    },

    addUnresolvedRequest(item) {
        const data = this._getData();
        const existing = data.unresolvedRequests.find(r => r.item.toLowerCase() === item.toLowerCase());
        if (existing) {
            existing.count += 1;
        } else {
            data.unresolvedRequests.push({ item, count: 1 });
        }
        this._saveData(data);
    },
    
    // --- Methods for Employee/Admin View ---
    getAnalytics() {
        const data = this._getData();
        
        const searchTerms = data.customerRequests
            .map(r => r.text.toLowerCase())
            .reduce((acc, text) => {
                // A simple regex to find things that look like search queries
                const match = text.match(/search for (.+)|find (.+)/);
                if (match) {
                    const term = (match[1] || match[2]).trim();
                    acc[term] = (acc[term] || 0) + 1;
                }
                return acc;
            }, {});

        return {
            totalSessions: data.totalSessions,
            totalMessages: data.customerRequests.length,
            topTerms: Object.entries(searchTerms).sort((a, b) => b[1] - a[1]).slice(0, 5),
            topProducts: Object.entries(data.productInteractions).sort((a, b) => (b[1].views + b[1].asks) - (a[1].views + a[1].asks)).slice(0, 5),
            unresolvedRequests: data.unresolvedRequests.sort((a,b) => b.count - a.count).slice(0,10),
        };
    },

    getCustomerContext() {
        const data = this._getData();
        if (data.customerRequests.length === 0) return 'No customer interaction yet.';
        const recentRequests = data.customerRequests.slice(-10).map(r => `- "${r.text}"`).join('\n');
        return `Recent customer messages:\n${recentRequests}`;
    },

    getEmployeeContext() {
        const analytics = this.getAnalytics();
        return `
        - Total Sessions: ${analytics.totalSessions}
        - Total Customer Messages: ${analytics.totalMessages}
        - Top Search Terms: ${analytics.topTerms.map(([term, count]) => `${term} (${count})`).join(', ' ) || 'N/A'}
        - Top Products (Interactions): ${analytics.topProducts.map(([name, data]) => `${name} (${data.views} views, ${data.asks} asks)`).join(', ' ) || 'N/A'}
        - Unresolved Customer Needs: ${analytics.unresolvedRequests.map(r => `${r.item} (${r.count} times)`).join(', ' ) || 'N/A'}
        `;
    }
};
