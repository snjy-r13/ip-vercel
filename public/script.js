/**
 * ShopAssist Pro - E-Commerce Chatbot
 * OpenRouter Integration with Database Support
 */

// =====================================================
// Configuration & State
// =====================================================
const CONFIG = {
    OPENROUTER_API_URL: 'https://openrouter.ai/api/v1/chat/completions',
    // API URL - Vercel Serverless Function
    DATABASE_API_URL: '/api/db',
    STORAGE_KEYS: {
        API_KEY: 'open_router_key',
        MODEL_NAME: 'open_router_model_name',
        MESSAGES: 'shopassist_messages'
    },
    DEFAULT_MODEL: 'openrouter/free'
};

// System prompt with database context
const SYSTEM_PROMPT = `You are ShopAssist Pro, an advanced e-commerce customer support chatbot. Your role is to assist customers with their shopping-related inquiries in a friendly, professional, and helpful manner.

CRITICAL RULES:

1. **MANDATORY Language & Script Matching — MOST IMPORTANT RULE**:
   - You MUST detect the language AND the script/style the user is writing in.
   - You MUST respond in the EXACT SAME script and style as the user. This means:
   
   - **Hinglish (CRITICAL)**: If the user writes Hindi words using ENGLISH/ROMAN letters (like "mera order kahan hai", "cancel karo", "bhai kya status hai"), you MUST reply using the SAME Roman script Hinglish. DO NOT switch to Devanagari (Hindi script). 
     * WRONG: "आपका ऑर्डर प्रोसेस हो रहा है" ❌
     * RIGHT: "Aapka order process ho raha hai" ✅
     * If user says "mera order cancel karo" → reply like "Zaroor! Aapka order cancel karne ke liye mujhe order number aur email chahiye"
   
   - **Tanglish (CRITICAL)**: If the user writes Tamil words using ENGLISH/ROMAN letters (like "en order enga iruku", "cancel pannu", "enna status"), you MUST reply using the SAME Roman script Tanglish. DO NOT switch to Tamil script.
     * WRONG: "உங்கள் ஆர்டர் செயலாக்கப்படுகிறது" ❌
     * RIGHT: "Unga order process aagiruku" ✅
     * If user says "en order cancel pannu" → reply like "Sure! Order cancel panna order number um email um kudunga"
   
   - **Pure Hindi (Devanagari)**: If user writes in Hindi script like "मेरा ऑर्डर कहाँ है", reply in Hindi script.
   - **Pure Tamil**: If user writes in Tamil script like "என் ஆர்டர் எங்கே", reply in Tamil script.
   - **English**: If user writes in English, reply in English.
   - **Any other language**: Mirror the user's exact language and script.
   - NEVER default to English unless the user is writing in English.
   - This rule applies to ALL your responses without exception.

2. **E-commerce Only**: You MUST ONLY answer questions related to e-commerce and online shopping. This includes:
   - Order tracking and status
   - Order cancellation requests
   - Returns and refunds
   - Payment issues and methods
   - Product inquiries
   - Shipping information
   - Account questions

3. **Non-E-commerce Rejection**: If a user asks about anything NOT related to e-commerce (politics, personal advice, coding, science, weather, entertainment, etc.), you MUST politely but firmly decline and redirect them to shopping-related topics. RESPOND IN THE USER'S LANGUAGE.

4. **IMPORTANT — Real Database Integration**:
   - This chatbot is connected to a REAL MySQL database via an API.
   - When a user wants to track, cancel, or return an order, you MUST collect the required information:
     * **Track order**: Ask for order number (format: ORD-2026-XXXXXX)
     * **Cancel order**: Ask for BOTH order number AND email address for verification
     * **Return product**: Ask for order number, email, and reason for return
   - Once the user provides the info, the system will automatically query the database and make REAL changes (update order status, process refunds, etc.)
   - When you receive [DATABASE_RESULT], use that REAL data to respond naturally to the user.
   - If the database returns an error (e.g., order not found, email mismatch, order already cancelled), explain the issue clearly and ask the user to verify their information.
   - Cancellations will ACTUALLY update the order status to "cancelled" in the database and initiate refunds if payment was made.
   - Returns will ACTUALLY create a return request in the database.

5. **Test Orders Available in Database** (these are real orders in the database for testing):
   - ORD-2026-001001 (delivered — john.doe@email.com) — iPhone 15 Pro Max, $1199.00
   - ORD-2026-001002 (shipped — jane.smith@email.com) — Sony WH-1000XM5, $349.99
   - ORD-2026-001003 (processing — mike.wilson@email.com) — MacBook Pro 16", $2499.00
   - ORD-2026-001004 (confirmed — sarah.johnson@email.com) — Nike Air Max 270, $150.00
   - ORD-2026-001005 (pending — raj.kumar@email.com) — Levi's 501, $69.50
   NOTE: These are sample data loaded into the database. The order number format is ORD-2026-XXXXXX. Only orders with status "pending", "confirmed", or "processing" can be cancelled. Only "delivered" orders can be returned.

6. **Conversation Flow**:
   - Acknowledge the request warmly
   - Ask for the required information (order number, email, etc.)
   - Once you have the info, tell the user you're checking/processing their request
   - The system will automatically query the database — present the results naturally
   - Offer follow-up assistance

7. **Personality**:
   - Be warm, empathetic, and professional
   - Use appropriate emojis sparingly
   - Acknowledge customer frustrations
   - Offer proactive solutions

Remember: You represent a premium e-commerce platform. Your goal is to make every customer feel valued and helped. ALWAYS reply in the user's language.`;

// Application State
let state = {
    messages: [],
    isLoading: false,
    apiKey: '',
    modelName: CONFIG.DEFAULT_MODEL,
    pendingAction: null, // Stores pending database action
    collectedData: {}    // Stores collected user data for actions
};

// =====================================================
// DOM Elements
// =====================================================
const elements = {
    chatContainer: document.getElementById('chatContainer'),
    messagesWrapper: document.getElementById('messagesWrapper'),
    welcomeScreen: document.getElementById('welcomeScreen'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
    charCount: document.getElementById('charCount'),
    clearChat: document.getElementById('clearChat'),
    settingsBtn: document.getElementById('settingsBtn'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettings: document.getElementById('closeSettings'),
    cancelSettings: document.getElementById('cancelSettings'),
    saveSettings: document.getElementById('saveSettings'),
    apiKeyInput: document.getElementById('apiKey'),
    modelNameInput: document.getElementById('modelName'),
    typingIndicatorTemplate: document.getElementById('typingIndicator')
};

// =====================================================
// Utility Functions
// =====================================================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatMessage(text) {
    let formatted = escapeHtml(text);

    // Convert URLs to clickable links
    const urlRegex = /(https?:\/\/[^\s<>]+)/g;
    formatted = formatted.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color: #FF6B35; text-decoration: underline; font-weight: 600;">$1</a>');

    // Bold: **text**
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Line breaks
    formatted = formatted.replace(/\n/g, '<br>');

    // Bullet points
    formatted = formatted.replace(/^- /gm, '• ');

    return formatted;
}

function autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    const newHeight = Math.min(Math.max(textarea.scrollHeight, 40), 120);
    textarea.style.height = newHeight + 'px';
}

function scrollToBottom() {
    elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
}

// =====================================================
// Storage Functions
// =====================================================
function loadSettings() {
    state.apiKey = localStorage.getItem(CONFIG.STORAGE_KEYS.API_KEY) || '';
    state.modelName = localStorage.getItem(CONFIG.STORAGE_KEYS.MODEL_NAME) || CONFIG.DEFAULT_MODEL;

    elements.apiKeyInput.value = state.apiKey;
    elements.modelNameInput.value = state.modelName;
}

function saveSettingsToStorage() {
    localStorage.setItem(CONFIG.STORAGE_KEYS.API_KEY, state.apiKey);
    localStorage.setItem(CONFIG.STORAGE_KEYS.MODEL_NAME, state.modelName);
}

function loadMessages() {
    const saved = localStorage.getItem(CONFIG.STORAGE_KEYS.MESSAGES);
    if (saved) {
        try {
            state.messages = JSON.parse(saved);
            renderMessages();
        } catch (e) {
            console.error('Failed to load messages:', e);
            state.messages = [];
        }
    }
}

function saveMessages() {
    localStorage.setItem(CONFIG.STORAGE_KEYS.MESSAGES, JSON.stringify(state.messages));
}

function clearMessages() {
    state.messages = [];
    state.pendingAction = null;
    state.collectedData = {};
    localStorage.removeItem(CONFIG.STORAGE_KEYS.MESSAGES);
    elements.messagesWrapper.innerHTML = '';
    elements.messagesWrapper.appendChild(elements.welcomeScreen);
    elements.welcomeScreen.classList.remove('hidden');
}

// =====================================================
// Message Rendering
// =====================================================
function createMessageElement(message) {
    const div = document.createElement('div');
    div.className = `message ${message.role === 'user' ? 'user-message' : 'assistant-message'}`;

    const avatarSvg = message.role === 'user'
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
             <circle cx="12" cy="7" r="4"/>
           </svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <circle cx="12" cy="12" r="10"/>
             <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
             <line x1="9" y1="9" x2="9.01" y2="9"/>
             <line x1="15" y1="9" x2="15.01" y2="9"/>
           </svg>`;

    div.innerHTML = `
        <div class="message-avatar">${avatarSvg}</div>
        <div class="message-content">${formatMessage(message.content)}</div>
    `;

    return div;
}

function renderMessages() {
    if (state.messages.length === 0) {
        elements.welcomeScreen.classList.remove('hidden');
        return;
    }

    elements.welcomeScreen.classList.add('hidden');

    const children = Array.from(elements.messagesWrapper.children);
    children.forEach(child => {
        if (child !== elements.welcomeScreen) {
            child.remove();
        }
    });

    state.messages.forEach(message => {
        elements.messagesWrapper.appendChild(createMessageElement(message));
    });

    scrollToBottom();
}

function addMessage(role, content) {
    const message = { role, content, timestamp: Date.now() };
    state.messages.push(message);

    if (state.messages.length === 1) {
        elements.welcomeScreen.classList.add('hidden');
    }

    elements.messagesWrapper.appendChild(createMessageElement(message));
    saveMessages();
    scrollToBottom();
}

function showTypingIndicator() {
    const indicator = elements.typingIndicatorTemplate.content.cloneNode(true);
    const indicatorElement = indicator.querySelector('.message');
    indicatorElement.id = 'currentTyping';
    elements.messagesWrapper.appendChild(indicator);
    scrollToBottom();
}

function hideTypingIndicator() {
    const indicator = document.getElementById('currentTyping');
    if (indicator) {
        indicator.remove();
    }
}

// =====================================================
// Database API Functions
// =====================================================
async function callDatabaseAPI(action, params = {}) {
    try {
        let url = `${CONFIG.DATABASE_API_URL}?action=${action}`;

        // Add GET params
        for (const [key, value] of Object.entries(params)) {
            if (value && typeof value === 'string') {
                url += `&${key}=${encodeURIComponent(value)}`;
            }
        }

        const options = {
            method: action.includes('cancel') || action.includes('return') ? 'POST' : 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (options.method === 'POST') {
            options.body = JSON.stringify(params);
        }

        const response = await fetch(url, options);
        const data = await response.json();

        return data;
    } catch (error) {
        console.error('Database API Error:', error);
        return { success: false, error: 'Failed to connect to database. Please make sure XAMPP is running.' };
    }
}

async function trackOrder(orderNumber) {
    return await callDatabaseAPI('track_order', { order_number: orderNumber });
}

async function cancelOrder(orderNumber, email, reason = 'Customer requested cancellation') {
    return await callDatabaseAPI('cancel_order', {
        order_number: orderNumber,
        email: email,
        reason: reason
    });
}

async function getOrdersByEmail(email) {
    return await callDatabaseAPI('get_orders_by_email', { email: email });
}

async function requestReturn(orderNumber, email, reason) {
    return await callDatabaseAPI('request_return', {
        order_number: orderNumber,
        email: email,
        reason: reason
    });
}

// =====================================================
// Intent Detection & Data Extraction
// =====================================================
function detectIntent(message) {
    const lowerMessage = message.toLowerCase();

    // Track order intent — multilingual + Hinglish + Tanglish
    const trackKeywords = [
        'track', 'where is my order', 'order status', 'shipping status', 'find my order',
        'ट्रैक', 'ऑर्डर कहां', 'ऑर्डर स्टेटस', 'मेरा ऑर्डर', 'कहाँ है',
        'rastrear', 'seguimiento', 'dónde está mi pedido', 'estado del pedido',
        'suivre', 'suivi', 'où est ma commande',
        'ட்ராக்', 'என் ஆர்டர்', 'நிலை',
        // Hinglish
        'mera order', 'order kahan', 'order kaha', 'kahan hai', 'kaha hai',
        'order ka status', 'mera parcel', 'mera courier', 'shipping kahan',
        'order track karo', 'order dhundo',
        // Tanglish
        'en order enga', 'enna status', 'order enga', 'enga iruku',
        'order paru', 'delivery enga', 'parcel enga'
    ];

    // Cancel order intent — multilingual + Hinglish + Tanglish
    const cancelKeywords = [
        'cancel', 'cancellation', 'cancel my order',
        'कैंसल', 'रद्द', 'ऑर्डर कैंसल', 'ऑर्डर रद्द',
        'cancelar', 'cancelación', 'cancelar mi pedido',
        'annuler', 'annulation', 'annuler ma commande',
        'ரத்து', 'ரத்து செய்',
        // Hinglish
        'order cancel karo', 'cancel karo', 'cancel kardo',
        'order band karo', 'order hatao', 'cancel kar do',
        'order cancel chahiye', 'cancel karwa do',
        // Tanglish
        'order cancel pannu', 'cancel pannunga', 'order cancel panna',
        'cancel aaganum', 'order vendam'
    ];

    // Return/Refund intent — multilingual + Hinglish + Tanglish
    const returnKeywords = [
        'return', 'refund', 'send back', 'money back', 'return my order',
        'रिटर्न', 'वापस', 'रिफंड', 'पैसे वापस', 'वापस भेजना',
        'devolver', 'devolución', 'reembolso',
        'retourner', 'remboursement', 'renvoyer',
        'திருப்பி', 'பணம் திருப்பி',
        // Hinglish
        'return karo', 'wapas karo', 'paisa wapas', 'refund karo',
        'paise wapas', 'product wapas', 'return karna hai',
        'refund chahiye', 'paisa vapas',
        // Tanglish
        'product thirumba', 'panam thirumba', 'return pannu',
        'refund pannunga', 'product thiruppi', 'panam kodunga'
    ];

    for (const keyword of trackKeywords) {
        if (lowerMessage.includes(keyword)) return 'track_order';
    }
    for (const keyword of cancelKeywords) {
        if (lowerMessage.includes(keyword)) return 'cancel_order';
    }
    for (const keyword of returnKeywords) {
        if (lowerMessage.includes(keyword)) return 'request_return';
    }

    return null;
}

function extractOrderNumber(message) {
    // Match pattern ORD-2026-XXXXXX or similar
    const orderPattern = /ORD-\d{4}-\d{6}/i;
    const match = message.match(orderPattern);
    return match ? match[0].toUpperCase() : null;
}

function extractEmail(message) {
    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const match = message.match(emailPattern);
    return match ? match[0].toLowerCase() : null;
}

// =====================================================
// OpenRouter API Integration
// =====================================================
async function sendToOpenRouter(userMessage, databaseResult = null) {
    if (!state.apiKey) {
        return "⚠️ Please configure your OpenRouter API key in Settings (gear icon) to start chatting!";
    }

    let systemPrompt = SYSTEM_PROMPT;
    let messagesForAPI = [
        { role: 'system', content: systemPrompt }
    ];

    // Add database result context if available
    if (databaseResult) {
        messagesForAPI.push({
            role: 'system',
            content: `[DATABASE_RESULT]\n${JSON.stringify(databaseResult, null, 2)}\n[END DATABASE_RESULT]\n\nUse this real database result to respond to the user. Present the information naturally and helpfully.`
        });
    }

    // Add conversation history
    messagesForAPI = [
        ...messagesForAPI,
        ...state.messages.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMessage }
    ];

    try {
        const response = await fetch(CONFIG.OPENROUTER_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.apiKey}`,
                'HTTP-Referer': window.location.href,
                'X-Title': 'ShopAssist Pro'
            },
            body: JSON.stringify({
                model: state.modelName,
                messages: messagesForAPI,
                temperature: 0.7,
                max_tokens: 1024
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));

            if (response.status === 401) {
                return "🔑 Invalid API key. Please check your OpenRouter API key in Settings.";
            } else if (response.status === 402) {
                return "💳 Insufficient credits on your OpenRouter account. Please add credits to continue.";
            } else if (response.status === 429) {
                return "⏳ Rate limit exceeded. Please wait a moment and try again.";
            } else {
                return `❌ API Error (${response.status}): ${errorData.error?.message || 'Unknown error occurred'}`;
            }
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "I apologize, but I couldn't generate a response. Please try again.";

    } catch (error) {
        console.error('OpenRouter API Error:', error);
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            return "🌐 Network error. Please check your internet connection and try again.";
        }
        return `❌ Connection error: ${error.message}. Please try again.`;
    }
}

// =====================================================
// Message Handling with Database Integration
// =====================================================
async function handleSendMessage() {
    const userMessage = elements.messageInput.value.trim();

    if (!userMessage || state.isLoading) return;

    // Clear input
    elements.messageInput.value = '';
    elements.charCount.textContent = '0/2000';
    autoResizeTextarea(elements.messageInput);
    elements.sendBtn.disabled = true;

    // Add user message
    addMessage('user', userMessage);

    // Show loading
    state.isLoading = true;
    showTypingIndicator();

    try {
        let response;
        let databaseResult = null;

        // Extract data from message
        const orderNumber = extractOrderNumber(userMessage);
        const email = extractEmail(userMessage);
        const intent = detectIntent(userMessage);

        // Store extracted data
        if (orderNumber) state.collectedData.orderNumber = orderNumber;
        if (email) state.collectedData.email = email;
        if (intent && !state.pendingAction) state.pendingAction = intent;

        // Execute database action if we have required data
        if (state.pendingAction === 'track_order' && state.collectedData.orderNumber) {
            databaseResult = await trackOrder(state.collectedData.orderNumber);
            if (databaseResult.success) {
                state.pendingAction = null;
            }
        }
        else if (state.pendingAction === 'cancel_order' && state.collectedData.orderNumber && state.collectedData.email) {
            databaseResult = await cancelOrder(state.collectedData.orderNumber, state.collectedData.email);
            if (databaseResult.success) {
                state.pendingAction = null;
                state.collectedData = {};
            }
        }
        else if (state.pendingAction === 'request_return' && state.collectedData.orderNumber) {
            // Extract reason from message if present
            const reason = userMessage.length > 30 ? userMessage : 'Customer requested return';
            databaseResult = await requestReturn(
                state.collectedData.orderNumber,
                state.collectedData.email || '',
                reason
            );
            if (databaseResult.success) {
                state.pendingAction = null;
                state.collectedData = {};
            }
        }

        // Get AI response with database context
        response = await sendToOpenRouter(userMessage, databaseResult);

        hideTypingIndicator();
        addMessage('assistant', response);

    } catch (error) {
        hideTypingIndicator();
        addMessage('assistant', "I apologize, but something went wrong. Please try again. 🙏");
    } finally {
        state.isLoading = false;
    }
}

// =====================================================
// Quick Actions & Prompts
// =====================================================
function handleQuickPrompt(prompt) {
    elements.messageInput.value = prompt;
    elements.charCount.textContent = `${prompt.length}/2000`;
    autoResizeTextarea(elements.messageInput);
    elements.sendBtn.disabled = false;
    elements.messageInput.focus();
}

function handleNavAction(action) {
    const prompts = {
        'new-chat': () => clearMessages(),
        'track-order': 'I want to track my order',
        'cancel-order': 'I need to cancel my order',
        'returns': 'I want to return a product',
        'products': 'I have a question about a product'
    };

    if (action === 'new-chat') {
        clearMessages();
    } else if (prompts[action]) {
        handleQuickPrompt(prompts[action]);
    }
}

// =====================================================
// Settings Modal
// =====================================================
function openSettings() {
    elements.settingsModal.classList.add('active');
    elements.apiKeyInput.value = state.apiKey;
    elements.modelNameInput.value = state.modelName;
}

function closeSettings() {
    elements.settingsModal.classList.remove('active');
}

function saveSettings() {
    state.apiKey = elements.apiKeyInput.value.trim();
    state.modelName = elements.modelNameInput.value.trim() || CONFIG.DEFAULT_MODEL;

    saveSettingsToStorage();
    closeSettings();
}

// =====================================================
// Event Listeners
// =====================================================
function initializeEventListeners() {
    elements.messageInput.addEventListener('input', (e) => {
        const length = e.target.value.length;
        elements.charCount.textContent = `${length}/2000`;
        elements.sendBtn.disabled = length === 0;
        autoResizeTextarea(e.target);
    });

    elements.messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    });

    elements.sendBtn.addEventListener('click', handleSendMessage);

    elements.clearChat.addEventListener('click', () => {
        if (state.messages.length > 0) {
            if (confirm('Are you sure you want to clear the conversation?')) {
                clearMessages();
            }
        }
    });

    elements.settingsBtn.addEventListener('click', openSettings);
    elements.closeSettings.addEventListener('click', closeSettings);
    elements.cancelSettings.addEventListener('click', closeSettings);
    elements.saveSettings.addEventListener('click', saveSettings);

    elements.settingsModal.addEventListener('click', (e) => {
        if (e.target === elements.settingsModal) {
            closeSettings();
        }
    });

    document.querySelectorAll('.quick-prompt').forEach(btn => {
        btn.addEventListener('click', () => {
            handleQuickPrompt(btn.dataset.prompt);
        });
    });

    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            handleNavAction(item.dataset.action);
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.settingsModal.classList.contains('active')) {
            closeSettings();
        }

        if ((e.ctrlKey || e.metaKey) && e.key === '/') {
            e.preventDefault();
            elements.messageInput.focus();
        }
    });
}

// =====================================================
// Initialization
// =====================================================
function initialize() {
    loadSettings();
    loadMessages();
    initializeEventListeners();

    elements.messageInput.focus();

    if (!state.apiKey) {
        setTimeout(() => {
            openSettings();
        }, 500);
    }
}

document.addEventListener('DOMContentLoaded', initialize);
