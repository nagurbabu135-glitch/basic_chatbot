// ==========================================================================
// Basic Chatbot Core Logic - AI-Powered (CORS-friendly Pollinations AI)
// ==========================================================================

// Initial Rule Set (Default setup showing a custom override, leaving conversational greetings to real AI)
const DEFAULT_RULES = [
    { id: "r1", keywords: ["secret code", "passcode"], response: "The secret passcode is: ANTIGRAVITY-2026!" }
];

let rules = JSON.parse(localStorage.getItem('chatbot_rules'));
// If rules contain old greeting rules, reset to new defaults to enable natural AI replies
if (rules && rules.some(r => r.keywords.includes('hello'))) {
    rules = [...DEFAULT_RULES];
    localStorage.setItem('chatbot_rules', JSON.stringify(rules));
} else if (!rules) {
    rules = [...DEFAULT_RULES];
}
let activeUsername = localStorage.getItem('active_username') || '';
let chatSessionId = 'session_' + Date.now();

// Base System Prompt to instruct the AI behavior (Factual accuracy with a funny delivery style)
const BASE_SYSTEM_PROMPT = 
    "You are a highly intelligent, witty, and engaging AI assistant. " +
    "When answering the user's questions, you must provide serious, highly accurate, and helpful factual content (the conversation must remain serious and correct). " +
    "However, you must deliver these serious answers in a witty, humorous, and entertaining tone, using clever analogies, dry humor, and relevant emojis to make the reading experience fun, interesting, and delightful.";

// Build the dynamic system prompt combining base system instructions and user-defined rules
function getSystemPrompt() {
    if (rules.length === 0) return BASE_SYSTEM_PROMPT;
    
    let prompt = BASE_SYSTEM_PROMPT + "\n\nCRITICAL DIRECTIVE: You MUST adhere to these exact response rules if the user's input matches their conditions:";
    
    rules.forEach(rule => {
        prompt += `\n- If the user's message contains keywords like ${rule.keywords.map(k => `'${k}'`).join(' or ')}, you must respond with or explicitly incorporate this response: "${rule.response}"`;
    });
    
    return prompt;
}

// ==========================================================================
// DOM Elements
// ==========================================================================
const rulesList = document.getElementById('rules-list');
const addRuleForm = document.getElementById('add-rule-form');
const ruleKeywordsInput = document.getElementById('rule-keywords');
const ruleResponseInput = document.getElementById('rule-response');
const resetAppBtn = document.getElementById('reset-app-btn');

// Chat Tab Elements
const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatSendBtn = document.getElementById('chat-send-btn');



// ==========================================================================
// Rules Management Logic
// ==========================================================================

// Save current rules to LocalStorage
function saveRules() {
    localStorage.setItem('chatbot_rules', JSON.stringify(rules));
}

// Render the rules list in the left control panel
function renderRulesUI() {
    rulesList.innerHTML = '';
    rules.forEach((rule) => {
        const item = document.createElement('div');
        item.className = 'rule-item';
        item.innerHTML = `
            <div class="rule-item-details">
                <div class="rule-kw">if ${rule.keywords.map(k => `"${k}" in input`).join(' or ')}:</div>
                <div class="rule-resp">override return "${rule.response}"</div>
            </div>
            <button class="rule-delete-btn" data-id="${rule.id}" title="Remove this rule">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
        `;
        
        // Wire up delete button
        item.querySelector('.rule-delete-btn').addEventListener('click', (e) => {
            const ruleId = e.currentTarget.getAttribute('data-id');
            deleteRule(ruleId);
        });
        
        rulesList.appendChild(item);
    });
}

// Delete rule handler
function deleteRule(id) {
    rules = rules.filter(r => r.id !== id);
    saveRules();
    renderRulesUI();
}

// Reset entire workspace to default
function resetWorkspace() {
    if (confirm("Reset rules to their default state? All custom rules will be deleted.")) {
        rules = [...DEFAULT_RULES];
        saveRules();
        renderRulesUI();
        
        // Reset chat
        chatMessages.innerHTML = `
            <div class="message system">
                <div class="msg-content">
                    Playground reset. Type a message or try inputs like "hello", "how are you", or "bye".
                </div>
            </div>
        `;
    }
}

// Handle Form Submission for Adding Rules
addRuleForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawKeywords = ruleKeywordsInput.value;
    const response = ruleResponseInput.value.trim();
    
    if (!rawKeywords || !response) return;
    
    // Parse keywords: split by comma, trim, filter empty
    const keywords = rawKeywords.split(',')
        .map(kw => kw.trim().toLowerCase())
        .filter(kw => kw.length > 0);
        
    if (keywords.length === 0) return;
    
    // Add rule
    const newRule = {
        id: 'r_' + Date.now(),
        keywords: keywords,
        response: response
    };
    
    rules.push(newRule);
    saveRules();
    renderRulesUI();
    
    // Reset Form inputs
    ruleKeywordsInput.value = '';
    ruleResponseInput.value = '';
});

resetAppBtn.addEventListener('click', resetWorkspace);

// ==========================================================================
// Chatbot Response Processor (AI-powered with offline matching fallback)
// ==========================================================================

async function getChatbotResponse(inputStr) {
    if (!chatSessionId) {
        chatSessionId = 'session_' + Date.now();
    }
    // 1. Try calling our new Flask backend API
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: inputStr,
                rules: rules,
                username: activeUsername,
                session_id: chatSessionId
            })
        });
        
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const data = await response.json();
        if (data.error) {
            throw new Error(data.error);
        }
        return data.response;
        
    } catch (err) {
        console.warn("Backend API unavailable or failed, running client-side local matching fallback:", err);
        
        // 2. Client-side Offline Fallback Logic
        const cleanedVal = inputStr.trim().toLowerCase();
        
        for (const rule of rules) {
            if (rule.keywords.some(kw => cleanedVal.includes(kw))) {
                return `${rule.response} (Client-side Fallback)`;
            }
        }
        
        return "I'm currently having trouble connecting to my AI brain (Client-side Network Error). Please check your connection or try again in a few seconds!";
    }
}

// ==========================================================================
// Chat Arena Implementation
// ==========================================================================

function appendChatMessage(sender, text, isSystem = false) {
    const msg = document.createElement('div');
    if (isSystem) {
        msg.className = 'message system';
        msg.innerHTML = `<div class="msg-content">${text}</div>`;
    } else {
        msg.className = `message ${sender}`;
        msg.innerHTML = `
            <div class="msg-content" data-username="${sender === 'user' ? activeUsername : 'AI'}">
                ${text}
            </div>
        `;
    }
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msg;
}

function showTypingIndicator() {
    const indicator = document.createElement('div');
    indicator.className = 'message bot typing-indicator-msg';
    indicator.innerHTML = `
        <div class="msg-content">
            <div class="typing-dots">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    chatMessages.appendChild(indicator);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return indicator;
}

chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    
    // Disable inputs while processing
    chatInput.disabled = true;
    chatSendBtn.disabled = true;
    
    appendChatMessage('user', text);
    chatInput.value = '';
    
    const typingBubble = showTypingIndicator();
    
    try {
        const botReply = await getChatbotResponse(text);
        
        // Clear typing indicator and add response to DOM
        typingBubble.remove();
        appendChatMessage('bot', botReply);
        
        // Refresh history list
        loadChatHistoryList();
        
    } catch (err) {
        console.error("Failed to get chatbot response:", err);
        typingBubble.remove();
        
        const fallbackReply = getClientFallbackResponse(text);
        appendChatMessage('bot', fallbackReply);
    } finally {
        // Re-enable inputs
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
        chatInput.focus();
    }
});



// ==========================================================================
// User Profile & MongoDB Daily History Integration
// ==========================================================================



async function loadChatHistoryList() {
    if (!activeUsername) return;
    const historyList = document.getElementById('history-list');
    if (!historyList) return;
    
    try {
        const res = await fetch(`/api/chats/history?username=${encodeURIComponent(activeUsername)}`);
        const data = await res.json();
        if (data.status === 'ok' && data.messages) {
            renderHistoryItems(data.messages);
        }
    } catch (err) {
        console.error("Failed to load chat history:", err);
        historyList.innerHTML = '<div class="history-empty">History unavailable.</div>';
    }
}

function renderHistoryItems(messages) {
    const historyList = document.getElementById('history-list');
    if (!historyList) return;
    
    if (!messages || messages.length === 0) {
        historyList.innerHTML = '<div class="history-empty">No saved chats found.</div>';
        return;
    }
    
    // Group messages by date (local date string)
    const groups = {};
    messages.forEach(msg => {
        const dateStr = new Date(msg.timestamp).toLocaleDateString(undefined, {
            year: 'numeric', month: 'long', day: 'numeric'
        });
        if (!groups[dateStr]) {
            groups[dateStr] = [];
        }
        groups[dateStr].push(msg);
    });
    
    historyList.innerHTML = '';
    Object.keys(groups).reverse().forEach(dateStr => {
        const count = groups[dateStr].length;
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <span class="history-date">📅 ${dateStr}</span>
            <span class="history-count">${count} msgs</span>
        `;
        item.addEventListener('click', () => {
            document.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
            item.classList.add('active');
            loadHistoricalMessages(groups[dateStr]);
        });
        historyList.appendChild(item);
    });
}

function loadHistoricalMessages(msgs) {
    const chatMessages = document.getElementById('chat-messages');
    if (!chatMessages) return;
    
    chatMessages.innerHTML = '';
    
    const divider = document.createElement('div');
    divider.className = 'message system';
    divider.innerHTML = '<div class="msg-content">📜 Loaded Chat History from MongoDB</div>';
    chatMessages.appendChild(divider);
    
    msgs.forEach(msg => {
        appendChatMessage(msg.sender, msg.message);
    });
    
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function checkUserSession() {
    const modal = document.getElementById('username-modal');
    const userDisplay = document.getElementById('active-username');
    
    if (!activeUsername) {
        if (modal) modal.classList.remove('hidden');
    } else {
        if (modal) modal.classList.add('hidden');
        if (userDisplay) userDisplay.textContent = activeUsername;
        loadChatHistoryList();
    }
}

// ==========================================================================
// Initialization & Rules Drawer Controls
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Select modal and profile elements
    const usernameModal = document.getElementById('username-modal');
    const usernameForm = document.getElementById('username-form');
    const usernameInput = document.getElementById('username-input');
    const passwordInput = document.getElementById('password-input');
    const authTitle = document.getElementById('auth-title');
    const authDesc = document.getElementById('auth-desc');
    const authSubmitBtn = document.getElementById('auth-submit-btn');
    const authToggleLink = document.getElementById('auth-toggle-link');
    const authErrorBanner = document.getElementById('auth-error-banner');
    const changeUserBtn = document.getElementById('change-user-btn');
    
    let authMode = 'login'; // 'login' or 'register'
    
    // Check initial user profile
    checkUserSession();
    
    // Toggle Login vs Signup mode
    if (authToggleLink) {
        authToggleLink.addEventListener('click', (e) => {
            e.preventDefault();
            if (authErrorBanner) authErrorBanner.classList.add('hidden');
            
            if (authMode === 'login') {
                authMode = 'register';
                authTitle.textContent = 'Create Account';
                authDesc.textContent = 'Create a new user profile to save rules and enable chat history.';
                authSubmitBtn.textContent = 'Sign Up';
                authToggleLink.textContent = 'Already have an account? Log In';
                authToggleLink.setAttribute('data-mode', 'register');
            } else {
                authMode = 'login';
                authTitle.textContent = 'Log In to Playground';
                authDesc.textContent = 'Enter your credentials to access the chatbot and restore your chat history.';
                authSubmitBtn.textContent = 'Log In';
                authToggleLink.textContent = "Don't have an account? Sign Up";
                authToggleLink.setAttribute('data-mode', 'login');
            }
            if (usernameInput) usernameInput.focus();
        });
    }
    
    // Authenticate on form submit
    if (usernameForm && usernameInput && passwordInput) {
        usernameForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = usernameInput.value.trim();
            const password = passwordInput.value.trim();
            
            if (!username || !password) return;
            
            authSubmitBtn.disabled = true;
            if (authErrorBanner) authErrorBanner.classList.add('hidden');
            
            const url = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
            
            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                
                const data = await response.json();
                
                if (!response.ok) {
                    throw new Error(data.error || 'Authentication failed');
                }
                
                // Success: save user session locally
                activeUsername = data.username;
                localStorage.setItem('active_username', data.username);
                
                // Update active user display in DOM
                const userDisplay = document.getElementById('active-username');
                if (userDisplay) {
                    userDisplay.textContent = data.username;
                }
                
                if (usernameModal) usernameModal.classList.add('hidden');
                passwordInput.value = '';
                
                // Load history list
                loadChatHistoryList();
                
            } catch (err) {
                console.error("Authentication error:", err);
                if (authErrorBanner) {
                    authErrorBanner.textContent = err.message;
                    authErrorBanner.classList.remove('hidden');
                }
            } finally {
                authSubmitBtn.disabled = false;
            }
        });
    }
    
    // Logout Action
    if (changeUserBtn) {
        changeUserBtn.addEventListener('click', () => {
            activeUsername = '';
            localStorage.removeItem('active_username');
            if (usernameInput) usernameInput.value = '';
            if (passwordInput) passwordInput.value = '';
            if (authErrorBanner) authErrorBanner.classList.add('hidden');
            if (usernameModal) usernameModal.classList.remove('hidden');
            if (usernameInput) usernameInput.focus();
        });
    }

    renderRulesUI();
    
    // Focus initial chat input
    chatInput.focus();
    
    // Select drawer elements
    const toggleRulesBtn = document.getElementById('toggle-rules-btn');
    const closeRulesBtn = document.getElementById('close-rules-btn');
    const controlPanel = document.getElementById('panel-controls');
    const drawerBackdrop = document.getElementById('drawer-backdrop');
    
    if (toggleRulesBtn && closeRulesBtn && controlPanel && drawerBackdrop) {
        // Show rules drawer
        toggleRulesBtn.addEventListener('click', () => {
            controlPanel.classList.add('active');
            drawerBackdrop.classList.add('active');
        });
        
        // Hide rules drawer
        const hideDrawer = () => {
            controlPanel.classList.remove('active');
            drawerBackdrop.classList.remove('active');
        };
        
        closeRulesBtn.addEventListener('click', hideDrawer);
        drawerBackdrop.addEventListener('click', hideDrawer);
    }
});
