// dashboard.js - Lógica principal da tela do Painel (Transações, Saldos e Limites)

document.addEventListener('DOMContentLoaded', () => {
    // Inicializar UI Interativa Base
    setupSidebarToggle();
    setupBalanceToggle();
    setupModals();
    setupSidebarNavigation();

    // Sincronização: Aguardar o AuthGuard definir o usuário antes de buscar dados
    const checkAuthAndFetch = setInterval(() => {
        if (AuthGuard.user || AuthGuard.profile) {
            clearInterval(checkAuthAndFetch);

            // Atualiza Badge de Conexão
            const statusBadge = document.getElementById('dbStatusBadge');

            // Se o usuário ID for mock, não tentamos buscar do banco real
            if (supabase && AuthGuard.user && AuthGuard.user.id !== 'mock-auth' && AuthGuard.user.id !== 'mock-123') {
                if (statusBadge) {
                    statusBadge.className = 'connection-status online';
                    statusBadge.querySelector('.status-text').innerText = 'Conectado ao Supabase';
                }
                fetchTransactions();
            } else {
                console.warn("Dashboard operando em modo MOCK.");
                if (statusBadge) {
                    statusBadge.className = 'connection-status mock';
                    statusBadge.querySelector('.status-text').innerText = 'Modo Simulação (Offline)';
                }
                renderMockTransactions();

                // Mostrar diagnóstico se for local
                if (window.location.protocol === 'file:') {
                    showConnDiagnostic('O protocolo <b>file:///</b> bloqueia a conexão real com o banco de dados por segurança.');
                } else if (!supabase || !supabase.auth) {
                    showConnDiagnostic('Não foi possível carregar a biblioteca do Supabase. Verifique sua conexão.');
                }
            }
        }
    }, 100);

    // Limite de 5 segundos para não travar o painel se o auth falhar bizarramente
    setTimeout(() => clearInterval(checkAuthAndFetch), 5000);
});

/* ============================
   CONTROLES DE UI BÁSICOS
============================ */
function setupSidebarToggle() {
    const btn = document.querySelector('.menu-toggle');
    const sidebar = document.querySelector('.sidebar');

    if (btn && sidebar) {
        btn.addEventListener('click', () => {
            sidebar.classList.toggle('open');
        });
    }
}

function setupSidebarNavigation() {
    const navItems = document.querySelectorAll('.sidebar-nav .nav-item:not(.pro-lock)');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            const isProLock = item.classList.contains('pro-lock');
            const isFree = AuthGuard.profile?.plano === 'free';

            if (isProLock && isFree) {
                document.getElementById('limitModal').classList.remove('hidden');
                return;
            }

            // Remove active from all
            navItems.forEach(n => n.classList.remove('active'));
            // Add to clicked
            e.currentTarget.classList.add('active');

            // If on mobile, close sidebar after clicking
            if (window.innerWidth <= 768) {
                document.querySelector('.sidebar').classList.remove('open');
            }
        });
    });
}

function setupBalanceToggle() {
    const btn = document.getElementById('toggleBalance');
    const amounts = document.querySelectorAll('.balance-amount, .summary-value');
    const icon = btn?.querySelector('i');

    let isHidden = false;

    if (btn) {
        btn.addEventListener('click', () => {
            isHidden = !isHidden;
            amounts.forEach(el => {
                if (isHidden) {
                    el.classList.add('hidden-val');
                } else {
                    el.classList.remove('hidden-val');
                }
            });

            if (icon) {
                icon.className = isHidden ? 'ph ph-eye-slash' : 'ph ph-eye';
            }
        });
    }
}

// Funções de Diagnóstico de Conexão
function closeConnDiagnostic() {
    const modal = document.getElementById('connDiagnosticModal');
    if (modal) modal.classList.add('hidden');
}

function showConnDiagnostic(reason) {
    const modal = document.getElementById('connDiagnosticModal');
    const reasonText = document.getElementById('diagReason');
    if (modal) {
        if (reasonText && reason) reasonText.innerHTML = reason;
        modal.classList.remove('hidden');
    }
}

/* ============================
   CONTROLE DE MODAL E REGRAS PRO
============================ */
function setupModals() {
    const transactionForm = document.getElementById('transactionForm');

    if (transactionForm) {
        transactionForm.addEventListener('submit', handleTransactionSubmit);
    }
}

function openTransactionModal() {
    // 1. Verificar Limite FREE antes de abrir
    const isFree = AuthGuard.profile?.plano === 'free';

    // Mock limit check (Vamos assumir que mock tem 30 transacoes pra forçar o bloqueio)
    const transactionCount = getMockTransactionCount();

    if (isFree && transactionCount >= 30) {
        // Bloqueado! Abri modal de propaganda
        document.getElementById('limitModal').classList.remove('hidden');
        return;
    }

    // Passou? Abre o form normal
    const modal = document.getElementById('transactionModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
}

function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
        document.getElementById('transactionForm').reset();
    }
}

async function handleTransactionSubmit(e) {
    e.preventDefault();

    const amount = document.getElementById('transAmount').value;
    const desc = document.getElementById('transDesc').value;
    const date = document.getElementById('transDate').value;
    const type = document.querySelector('input[name="transType"]:checked').value;

    AuthUI.setLoading('saveTransBtn', true);

    try {
        if (!supabase) {
            // Mock Saving
            await new Promise(r => setTimeout(r, 1000));
            Toast.success('Transação Salva', `${desc} registrada com sucesso!`);
            closeTransactionModal();
            return;
        }

        // SALVAMENTO REAL NO SUPABASE
        const { data, error } = await supabase.from('transactions').insert([{
            user_id: AuthGuard.user.id,
            amount: type === 'expense' ? -Math.abs(amount) : Math.abs(amount),
            description: desc,
            date: date,
            category: document.getElementById('transCategory').value,
            type: type
        }]).select();

        if (error) throw error;

        Toast.success('Transação Salva', `${desc} registrada com sucesso!`);
        closeTransactionModal();

        // Atualiza a lista na hora
        await fetchTransactions();

    } catch (err) {
        console.error('Erro de persistência:', err);
        const detail = err.message || 'Erro desconhecido';
        Toast.error('Erro no Banco', `Não foi possível salvar: ${detail}`);
    } finally {
        AuthUI.setLoading('saveTransBtn', false);
    }
}

/* ============================
   LÓGICA DE DADOS (MOCK/SIMULAÇÃO)
============================ */
function getMockTransactionCount() {
    return 0; // Mudado para 0 para não travar o usuário novo erroneamente
}

function renderMockTransactions() {
    console.log("🛠️ Modo MOCK: Renderizando painel zerado.");

    const isPro = AuthGuard.profile?.plano === 'pro';

    // Zera os valores para não confundir o usuário
    animateValue("mainBalance", 0, 0, 500);
    animateValue("totalIncomes", 0, 0, 500);
    animateValue("totalExpenses", 0, 0, 500);

    const list = document.getElementById('transactionsList');
    if (list) {
        list.innerHTML = `
            <div class="empty-state text-center py-8">
                <i class="ph ph-receipt text-muted" style="font-size: 48px; margin-bottom: 16px;"></i>
                <p class="text-secondary">Você está em modo de simulação (Offline).</p>
                <p class="text-muted text-xs">Conecte seu Supabase para salvar dados reais.</p>
                <button class="btn btn-primary btn-sm mt-4" onclick="openTransactionModal()">Adicionar Transação de Teste</button>
            </div>
        `;
    }

    runFinancialIntelligence([], isPro);
}

// Animação numérica Suave estilo Nubank/Bancos
function animateValue(id, start, end, duration, formatBrl = true) {
    const obj = document.getElementById(id);
    if (!obj) return;

    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);

        // Easing easeOutQuart
        const easeProgress = 1 - Math.pow(1 - progress, 4);

        const current = (easeProgress * (end - start) + start);

        if (formatBrl) {
            obj.innerHTML = current.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        } else {
            obj.innerHTML = current.toLocaleString('pt-BR');
        }

        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

/* ============================
   ETAPA 4: INTELIGÊNCIA FINANCEIRA
============================ */

function runFinancialIntelligence(transactions, isPro) {
    // 1. Calcular o Score (Mock: Pega total ganho x gasto)
    let incomes = 0;
    let expenses = 0;
    let topExpenseCategory = { name: '', amount: 0 };
    let categoryMap = {};

    transactions.forEach(t => {
        if (t.type === 'income') incomes += Math.abs(t.amount);
        if (t.type === 'expense') {
            const amt = Math.abs(t.amount);
            expenses += amt;

            if (!categoryMap[t.cat]) categoryMap[t.cat] = 0;
            categoryMap[t.cat] += amt;

            if (categoryMap[t.cat] > topExpenseCategory.amount) {
                topExpenseCategory = { name: t.cat, amount: categoryMap[t.cat] };
            }
        }
    });

    // Score simples: Sobra muito = Alto. Gasta mais que ganha = Baixo.
    let score = 50;
    if (incomes > 0) {
        let savingRatio = ((incomes - expenses) / incomes);
        // Map ratio -0.5 to 0.5 to a score 0 to 100
        score = Math.floor(Math.min(100, Math.max(0, (savingRatio + 0.2) * 100)));
    }

    animateScore(score);
    updateUserLevel(score);

    // 2. Insights e Simulação
    if (isPro) {
        document.getElementById('insightsLock')?.classList.add('hidden');
        document.getElementById('cutLock')?.classList.add('hidden');

        generateInsights(score, topExpenseCategory, incomes, expenses);

        // Setup Simulador
        window.cutSimulationData = { category: topExpenseCategory.name, amount: topExpenseCategory.amount };
    } else {
        document.getElementById('insightsLock')?.classList.remove('hidden');
        document.getElementById('cutLock')?.classList.remove('hidden');
        // Insight Fake Basic para Instigar
        const insightList = document.getElementById('insightsList');
        if (insightList) {
            insightList.innerHTML = `
                <div class="insight-item">
                    <i class="ph-fill ph-lightbulb text-warning"></i>
                    <p class="text-sm">Você está gastando a maior parte do dinheiro em <strong>uma categoria oculta</strong>.</p>
                </div>
            `;
        }
    }
}

function animateScore(targetScore) {
    const obj = document.getElementById('scoreValue');
    const path = document.getElementById('scoreCirclePath');
    const card = document.getElementById('scoreCard');
    const statusTxt = document.getElementById('scoreStatusText');

    if (!obj || !path) return;

    // Define cor e status baseado no número
    let colorClass, statusPhrase;
    if (targetScore <= 40) { colorClass = 'score-red'; statusPhrase = "Na corda bamba"; }
    else if (targetScore <= 70) { colorClass = 'score-yellow'; statusPhrase = "Na média"; }
    else { colorClass = 'score-green'; statusPhrase = "Excelente!"; }

    card.className = `dashboard-panel score-card ${colorClass}`;
    statusTxt.innerText = statusPhrase;

    let startTimestamp = null;
    const duration = 2000;

    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 4);

        const current = Math.floor((easeProgress * targetScore));
        obj.innerHTML = current;

        // svg dasharray
        path.setAttribute('stroke-dasharray', `${current}, 100`);

        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

function updateUserLevel(score) {
    const lvlName = document.getElementById('userLevelName');
    const lvlBadge = document.getElementById('userLevelBadge');
    if (!lvlName || !lvlBadge) return;

    let icon, name, color;
    if (score <= 20) { name = "Iniciante"; color = "text-muted"; icon = "ph-egg"; }
    else if (score <= 50) { name = "Organizado"; color = "text-primary"; icon = "ph-star"; }
    else if (score <= 75) { name = "Controlado"; color = "text-success"; icon = "ph-shield-check"; }
    else if (score <= 90) { name = "Investidor"; color = "text-warning"; icon = "ph-coins"; }
    else { name = "Mestre Financeiro"; color = "text-neon"; icon = "ph-crown"; }

    lvlName.innerText = name;
    lvlBadge.innerHTML = `<i class="ph-fill ${icon} ${color}"></i> <span id="userLevelName">${name}</span>`;
}

function generateInsights(score, topExpense, totalIncomes, totalExpenses) {
    const list = document.getElementById('insightsList');
    if (!list) return;

    let html = '';

    // Insight 1: Categoria Vilã
    const catName = topExpense.name.charAt(0).toUpperCase() + topExpense.name.slice(1);
    html += `
        <div class="insight-item">
            <i class="ph-fill ph-magnifying-glass text-primary"></i>
            <p class="text-sm">Seu maior vilão financeiro este mês é <strong>${catName}</strong> (R$ ${topExpense.amount}).</p>
        </div>
    `;

    // Insight 2: Alerta
    if (totalExpenses > totalIncomes) {
        html += `
            <div class="insight-item" style="border-left-color: var(--danger);">
                <i class="ph-fill ph-warning-circle text-danger"></i>
                <p class="text-sm">Atenção! Suas saídas já superaram suas entradas neste mês.</p>
            </div>
        `;
    } else {
        html += `
            <div class="insight-item">
                <i class="ph-fill ph-check-circle text-success"></i>
                <p class="text-sm">Parabéns. Você está vivendo um degrau abaixo do que ganha.</p>
            </div>
        `;
    }

    list.innerHTML = html;
}

// =======================
// SIMULADOR DE CORTES
// =======================
function openCutSimulatorModal() {
    const isPro = AuthGuard.profile?.plano === 'pro';
    if (!isPro) {
        document.getElementById('limitModal').classList.remove('hidden');
        return;
    }

    const modal = document.getElementById('cutModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';

        // Popula os dados iniciais The top category
        if (window.cutSimulationData) {
            const cat = window.cutSimulationData.category;
            const amt = window.cutSimulationData.amount;
            document.getElementById('cutCategoryName').innerText = cat.charAt(0).toUpperCase() + cat.slice(1);
            document.getElementById('cutCategoryCurrent').innerText = `R$ ${amt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

            // Força a primeira atualização matemática
            updateCutSimulation();
        }
    }
}

function closeCutSimulatorModal() {
    const modal = document.getElementById('cutModal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// Acionado oninput do Slider range
function updateCutSimulation() {
    if (!window.cutSimulationData) return;

    const percent = document.getElementById('cutSlider').value;
    document.getElementById('cutPercentLabel').innerText = `${percent}%`;

    const totalSpent = window.cutSimulationData.amount;
    const monthlySaving = totalSpent * (percent / 100);
    const yearlySaving = monthlySaving * 12;

    document.getElementById('cutYearSave').innerText = `+ R$ ${yearlySaving.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
}

async function fetchTransactions() {
    if (!supabase || !AuthGuard.user) return;

    try {
        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', AuthGuard.user.id)
            .order('date', { ascending: false });

        if (error) throw error;

        renderTransactions(data);
    } catch (err) {
        console.error("Erro ao carregar transações:", err);
        renderTransactions([]);
    }
}

function renderTransactions(transactions) {
    const list = document.getElementById('transactionsList');
    const isPro = AuthGuard.profile?.plano === 'pro';

    if (!transactions || transactions.length === 0) {
        if (list) {
            list.innerHTML = `
                <div class="empty-state text-center py-8">
                    <i class="ph ph-receipt text-muted" style="font-size: 48px; margin-bottom: 16px;"></i>
                    <p class="text-secondary">Nenhuma transação encontrada.</p>
                    <button class="btn btn-primary btn-sm mt-4" onclick="openTransactionModal()">Adicionar sua primeira transação</button>
                </div>
            `;
        }
        animateValue("mainBalance", 0, 0, 1000);
        animateValue("totalIncomes", 0, 0, 1000);
        animateValue("totalExpenses", 0, 0, 1000);

        // Oculta tendência se não houver dados
        const trend = document.querySelector('.balance-footer .trend');
        if (trend) trend.style.display = 'none';

        runFinancialIntelligence([], isPro);
        return;
    }

    // Mostra a tendência se houver dados
    const trend = document.querySelector('.balance-footer .trend');
    if (trend) trend.style.display = 'flex';

    let totalIn = 0;
    let totalOut = 0;
    let html = '';

    transactions.forEach(t => {
        const amt = parseFloat(t.amount);
        const isExp = t.type === 'expense' || amt < 0;
        if (isExp) totalOut += Math.abs(amt);
        else totalIn += Math.abs(amt);

        const icon = isExp ? 'ph-arrow-up-right' : 'ph-arrow-down-left';
        const colorClass = isExp ? 'negative text-danger' : 'positive text-success';
        const sign = isExp ? '- R$' : '+ R$';
        const dateStr = t.date ? new Date(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '---';

        html += `
            <div class="transaction-item reveal-fade active">
                <div class="t-info">
                    <div class="t-icon ${isExp ? 'exp' : 'inc'}">
                        <i class="ph ${icon}"></i>
                    </div>
                    <div class="t-details">
                        <h4>${t.description}</h4>
                        <p>${(t.category || 'Geral').charAt(0).toUpperCase() + (t.category || 'Geral').slice(1)}</p>
                    </div>
                </div>
                <div class="t-amount">
                    <div class="t-amount-val ${colorClass}">${sign} ${Math.abs(amt).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                    <div class="t-date">${dateStr}</div>
                </div>
            </div>
        `;
    });

    if (list) list.innerHTML = html;

    // Ocultar barra de limite se for PRO
    const limitWarn = document.getElementById('freeLimitWarning');
    if (limitWarn) limitWarn.classList.add('hidden');

    animateValue("mainBalance", 0, (totalIn - totalOut), 1500);
    animateValue("totalIncomes", 0, totalIn, 1500);
    animateValue("totalExpenses", 0, totalOut, 1500);

    if (isPro) animateValue("forecastBalance", 0, (totalIn - totalOut) * 1.1, 1500);

    const formattedTxs = transactions.map(t => ({ type: t.type, amount: t.amount, cat: t.category || 'geral' }));
    runFinancialIntelligence(formattedTxs, isPro);
}
