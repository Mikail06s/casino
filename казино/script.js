// ---------- ХРАНЕНИЕ ДАННЫХ ----------
let users = {};
let currentUser = null;

function loadUsers() {
    const stored = localStorage.getItem('casino_users_v2');
    if (stored) {
        try {
            users = JSON.parse(stored);
        } catch(e) { users = {}; }
    }
}
function saveUsers() {
    localStorage.setItem('casino_users_v2', JSON.stringify(users));
}

// Регистрация
function registerUser(email, password) {
    email = email.trim().toLowerCase();
    if (!email.includes('@') || email.length < 5) return { ok: false, msg: 'Введите корректный email' };
    if (password.length < 4) return { ok: false, msg: 'Пароль минимум 4 символа' };
    if (users[email]) return { ok: false, msg: 'Пользователь уже существует' };
    users[email] = { password: password, balance: 500 };
    saveUsers();
    return { ok: true, msg: 'Регистрация успешна! Теперь войдите.' };
}

// Вход
function loginUser(email, password) {
    email = email.trim().toLowerCase();
    const user = users[email];
    if (!user || user.password !== password) return { ok: false, msg: 'Неверный email или пароль' };
    currentUser = email;
    localStorage.setItem('casino_current_user', email);
    return { ok: true };
}

function getCurrentBalance() {
    if (!currentUser || !users[currentUser]) return 0;
    return users[currentUser].balance;
}

function setCurrentBalance(newBalance) {
    if (currentUser && users[currentUser]) {
        // Без лимита — можно любое неотрицательное число
        users[currentUser].balance = Math.max(0, newBalance);
        saveUsers();
    }
}

function logout() {
    currentUser = null;
    localStorage.removeItem('casino_current_user');
    showAuthInterface();
}

// ---------- ИГРОВАЯ ЛОГИКА (20% выигрыш, 80% проигрыш) ----------
const SYMBOLS = ['🍒', '🍋', '🍊', '💎', '⭐'];
const PAYOUTS = { '🍒': 2, '🍋': 3, '🍊': 5, '💎': 15, '⭐': 30 };
let currentBet = 50;
let isSpinning = false;

// DOM элементы
const reel0 = document.getElementById('reel0');
const reel1 = document.getElementById('reel1');
const reel2 = document.getElementById('reel2');
const balanceSpan = document.getElementById('balanceValue');
const gameMessageDiv = document.getElementById('gameMessage');
const spinButton = document.getElementById('spinBtn');
const customBetInput = document.getElementById('customBetInput');

function updateGameUI() {
    if (balanceSpan) balanceSpan.innerText = getCurrentBalance();
}

function updateReelsUI(reels) {
    reel0.innerText = reels[0];
    reel1.innerText = reels[1];
    reel2.innerText = reels[2];
}

function getRandomSymbol() {
    return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

// Шанс выигрыша 20% (0.2)
function getSpinResult() {
    const isWin = Math.random() < 0.2;  // 20% победа, 80% проигрыш
    if (isWin) {
        const symbol = getRandomSymbol();
        return { win: true, reels: [symbol, symbol, symbol], winSymbol: symbol };
    } else {
        // Генерируем проигрышную комбинацию: не все одинаковые
        let reels = [getRandomSymbol(), getRandomSymbol(), getRandomSymbol()];
        while (reels[0] === reels[1] && reels[1] === reels[2]) {
            reels[2] = getRandomSymbol();
        }
        return { win: false, reels: reels, winSymbol: null };
    }
}

async function performSpin() {
    if (isSpinning) return;
    
    // Получаем ставку из поля ввода
    let bet = currentBet;
    if (customBetInput) {
        let customVal = parseInt(customBetInput.value);
        if (!isNaN(customVal) && customVal > 0) {
            bet = customVal;
            currentBet = bet;
            // подсветим кнопку если совпадает
            document.querySelectorAll('.bet-option').forEach(btn => {
                if (parseInt(btn.dataset.bet) === bet) btn.classList.add('active');
                else btn.classList.remove('active');
            });
        }
    }
    
    const balance = getCurrentBalance();
    if (balance < bet) {
        gameMessageDiv.innerText = '❌ НЕ ХВАТАЕТ МОНЕТ! СДЕЛАЙ МЕНЬШЕ СТАВКУ ❌';
        return;
    }
    
    isSpinning = true;
    spinButton.disabled = true;
    gameMessageDiv.innerText = '🌀 КРУТИМ БАРАБАНЫ... 🌀';

    let spinInterval = setInterval(() => {
        reel0.innerText = getRandomSymbol();
        reel1.innerText = getRandomSymbol();
        reel2.innerText = getRandomSymbol();
    }, 70);

    await new Promise(r => setTimeout(r, 800));
    clearInterval(spinInterval);

    const result = getSpinResult();
    updateReelsUI(result.reels);

    let newBalance = balance - bet;
    let message = '';
    if (result.win) {
        const winAmount = bet * PAYOUTS[result.winSymbol];
        newBalance += winAmount;
        message = `🎉 ВЫИГРЫШ ${winAmount} МОНЕТ! 🎉`;
    } else {
        message = `😭 ПРОИГРЫШ. КАЗИНО ВСЕГДА В ВЫИГРЫШЕ 😭`;
    }

    setCurrentBalance(newBalance);
    updateGameUI();
    gameMessageDiv.innerHTML = message;
    isSpinning = false;
    spinButton.disabled = false;

    if (newBalance <= 0) {
        gameMessageDiv.innerHTML = '💀 ВЫ ВСЁ ПРОИГРАЛИ. ВЫЙДИТЕ И ЗАРЕГИСТРИРУЙТЕСЬ ЗАНОВО 💀';
    }
}

function initGameUI() {
    updateGameUI();
    
    document.querySelectorAll('.bet-option').forEach(btn => {
        btn.addEventListener('click', () => {
            if (isSpinning) return;
            const betVal = parseInt(btn.dataset.bet);
            if (!isNaN(betVal)) {
                currentBet = betVal;
                if (customBetInput) customBetInput.value = betVal;
                document.querySelectorAll('.bet-option').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                gameMessageDiv.innerText = `СТАВКА ${currentBet} МОНЕТ`;
            }
        });
    });
    
    if (customBetInput) {
        customBetInput.addEventListener('change', () => {
            if (isSpinning) return;
            let val = parseInt(customBetInput.value);
            if (isNaN(val) || val <= 0) val = 10;
            currentBet = val;
            customBetInput.value = val;
            document.querySelectorAll('.bet-option').forEach(b => b.classList.remove('active'));
            gameMessageDiv.innerText = `СТАВКА ${currentBet} МОНЕТ`;
        });
    }
    
    spinButton.onclick = performSpin;
    updateReelsUI(['🍒', '🍒', '🍒']);
}

// ---------- УПРАВЛЕНИЕ ЭКРАНАМИ ----------
function showAuthInterface() {
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('gameScreen').classList.add('hidden');
    document.getElementById('topBar').classList.remove('hidden');  // показываем кнопки
    renderAuthForms();
}

function showGameInterface() {
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('gameScreen').classList.remove('hidden');
    document.getElementById('topBar').classList.add('hidden');     // скрываем кнопки
    initGameUI();
    gameMessageDiv.innerText = `⚡ СДЕЛАЙ СТАВКУ ⚡`;
}

function renderAuthForms() {
    const container = document.getElementById('formContainer');
    container.innerHTML = `
        <div class="tabs">
            <button class="tab active" data-tab="login">ВХОД</button>
            <button class="tab" data-tab="register">РЕГИСТРАЦИЯ</button>
        </div>
        <div id="loginPanel" class="auth-panel">
            <div class="input-group"><label>EMAIL</label><input type="email" id="loginEmail" placeholder="ваш@email.ru"></div>
            <div class="input-group"><label>ПАРОЛЬ</label><input type="password" id="loginPass" placeholder="••••"></div>
            <button class="submit-btn" id="doLoginBtn">ВОЙТИ</button>
            <div class="error-msg" id="loginError"></div>
        </div>
        <div id="registerPanel" class="auth-panel hidden">
            <div class="input-group"><label>EMAIL</label><input type="email" id="regEmail" placeholder="ваш@email.ru"></div>
            <div class="input-group"><label>ПАРОЛЬ (мин. 4)</label><input type="password" id="regPass" placeholder="••••"></div>
            <button class="submit-btn" id="doRegBtn">ЗАРЕГИСТРИРОВАТЬСЯ</button>
            <div class="error-msg" id="regError"></div>
        </div>
    `;

    const tabs = document.querySelectorAll('.tab');
    const loginPanel = document.getElementById('loginPanel');
    const registerPanel = document.getElementById('registerPanel');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            if (tab.dataset.tab === 'login') {
                loginPanel.classList.remove('hidden');
                registerPanel.classList.add('hidden');
            } else {
                loginPanel.classList.add('hidden');
                registerPanel.classList.remove('hidden');
            }
            document.getElementById('loginError').innerText = '';
            document.getElementById('regError').innerText = '';
        });
    });

    document.getElementById('doLoginBtn').onclick = () => {
        const email = document.getElementById('loginEmail').value;
        const pass = document.getElementById('loginPass').value;
        const res = loginUser(email, pass);
        if (res.ok) {
            showGameInterface();
        } else {
            document.getElementById('loginError').innerText = res.msg;
        }
    };
    document.getElementById('doRegBtn').onclick = () => {
        const email = document.getElementById('regEmail').value;
        const pass = document.getElementById('regPass').value;
        const res = registerUser(email, pass);
        if (res.ok) {
            document.getElementById('regError').innerText = res.msg;
            const loginTab = document.querySelector('.tab[data-tab="login"]');
            if (loginTab) loginTab.click();
            document.getElementById('loginEmail').value = email;
            document.getElementById('loginPass').value = '';
        } else {
            document.getElementById('regError').innerText = res.msg;
        }
    };
}

// --- Кнопки верхней панели ---
function setupTopBarButtons() {
    const showLoginBtn = document.getElementById('showLoginBtn');
    const showRegisterBtn = document.getElementById('showRegisterBtn');
    
    showLoginBtn.onclick = () => {
        if (document.getElementById('authScreen').classList.contains('hidden')) return;
        const loginTab = document.querySelector('.tab[data-tab="login"]');
        if (loginTab) loginTab.click();
    };
    
    showRegisterBtn.onclick = () => {
        if (document.getElementById('authScreen').classList.contains('hidden')) return;
        const registerTab = document.querySelector('.tab[data-tab="register"]');
        if (registerTab) registerTab.click();
    };
}

document.getElementById('logoutGameBtn')?.addEventListener('click', () => logout());

function checkSession() {
    const savedUser = localStorage.getItem('casino_current_user');
    if (savedUser && users[savedUser]) {
        currentUser = savedUser;
        showGameInterface();
        return true;
    }
    showAuthInterface();
    return false;
}

loadUsers();
checkSession();
setupTopBarButtons();