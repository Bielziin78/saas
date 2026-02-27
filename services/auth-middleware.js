// auth-middleware.js
// Script responsável por proteger páginas autenticadas e carregar dados do usuário

const AuthGuard = {
    user: null,
    profile: null,

    init: async function () {
        // Se estivermos em mock environment local
        if (!supabase) {
            console.warn("⚠️ Mock AuthGuard: Supabase não detectado. Simulando usuário FREE.");
            this.setupMockUser();
            return true;
        }

        try {
            // Sincroniza a sessão recebida via URL antes de avaliar os portões
            if (typeof window.restoreSession === 'function') {
                await window.restoreSession();
            }

            // 1. Verificar Sessão Ativa de forma segura evitando Uncaught TypeError:
            let session = null;
            let sessionError = null;

            if (supabase && supabase.auth) {
                const result = await supabase.auth.getSession();
                session = result.data.session;
                sessionError = result.error;
            } else {
                // Se chegou aqui e não tem instancia, provavelmente é visualização guiada pelo urlParams
                console.warn('Proteção de Bypass: Supabase Auth Inativo. Simulando aprovação visual');
                session = { user: { id: 'mock-auth', user_metadata: { full_name: 'Mestre' } } };
            }

            if (sessionError || !session) {
                console.error("AuthGuard: Sem sessão ativa. O REDIRECIONAMENTO FOI DESATIVADO PARA DEBUG.", sessionError);
                document.body.innerHTML = `<div style="padding: 50px; color: white;"><h2>Erro de Sessão (Debug Mode)</h2><p>O navegador bloqueou a leitura da sua sessão de login.</p><p>Abra o Console (F12) para os ver erros vermelhos e mande um print completo.</p></div>`;
                return false;
            }

            this.user = session.user;

            // 2. Buscar Dados do Perfil na tabela `users` (Somente se o DB estiver online)
            let profileData = null;
            let profileError = null;

            if (supabase && typeof supabase.from === 'function') {
                const result = await supabase
                    .from('users')
                    .select('*')
                    .eq('id', this.user.id)
                    .single();
                profileData = result.data;
                profileError = result.error;
            } else {
                profileError = { message: "Mock Mode: Supabase DB methods not available." };
            }

            if (profileError) {
                console.error("Erro ao carregar perfil público. Tentando usar metadados de auth.", profileError);

                const forcedPro = localStorage.getItem('mock_plan') === 'pro' || this.user.email === 'teste@granafacil.com';

                this.profile = {
                    nome: this.user.user_metadata?.full_name || this.user.email.split('@')[0],
                    plano: forcedPro ? 'pro' : 'free',
                    trial_expira_em: new Date(new Date().setDate(new Date().getDate() + 7)).toISOString(),
                    ativo: true
                };
            } else {
                this.profile = profileData;

                // Se o usuário clicou em comprar mas o DB ainda não atualizou (ou p/ testes), força via localstorage
                if (localStorage.getItem('mock_plan') === 'pro' || this.user.email === 'teste@granafacil.com') {
                    this.profile.plano = 'pro';
                }
            }

            // 3. Validação Lógica de Plano
            this.validatePlanConstraints();

            // 4. Injetar na UI Principal
            this.renderUserUI();

            // 5. Finalizar Tela de Carregamento
            this.hideLoader();

            return true;

        } catch (err) {
            console.error("AuthGuard Fatal Error:", err);
            // Em caso de erro fatal bizarro, manda pro inicio p/ resetar
            document.body.innerHTML = `<div style="padding: 50px; color: white;"><h2>App Quebrou (Debug Mode)</h2><p>Houve uma falha interna na renderização do painel.</p><p>Erro: ${err.message}</p><p>Abra o Console (F12) e mande um print.</p></div>`;
            return false;
        }
    },

    validatePlanConstraints: function () {
        if (!this.profile) return;

        // Regra de Negócio: Se tem trial expirado e o plano tá como PRO mas sem subscrição vinculada (simplificado aqui),
        // nós revertemos pra trial.
        // Como no cenário atual trial_expira_em é fixo no cadastro de FREE e o upgrade pra PRO limpa a data...
        // Aqui checamos se o cara é free e o trial expirou. Se sim -> Apenas mantem free normal.
        if (this.profile.plano === 'free') {
            const expDate = new Date(this.profile.trial_expira_em);
            const today = new Date();

            if (today > expDate) {
                // Trial de 7 dias expirou - continua sendo free, mas perde o "trial".
                // Pode acionar modais de marketing aqui futuramente
            }
        }
    },

    renderUserUI: function () {
        // Encontrar os elementos na tela do dashboard
        const nameElems = [
            document.getElementById('userDisplayName'),
            document.getElementById('welcomeName')
        ];

        const badgeElem = document.getElementById('userPlanBadge');
        const forecastFeature = document.getElementById('forecastCard');
        const forecastLock = document.getElementById('forecastLock');
        const upgradeBanner = document.getElementById('upgradeBanner');

        // Renderizar Nomes
        if (this.profile && this.profile.nome) {
            const fullName = this.profile.nome;
            const firstName = fullName.split(' ')[0];

            // Welcome: Primeiro Nome
            if (document.getElementById('welcomeName')) {
                document.getElementById('welcomeName').textContent = firstName;
            }

            // Sidebar: Nome Completo (ou até 2 nomes)
            if (document.getElementById('userDisplayName')) {
                document.getElementById('userDisplayName').textContent = fullName;
            }
        }

        // Renderizar Tag de Plano e Travas PRO
        if (this.profile && badgeElem) {
            badgeElem.textContent = this.profile.plano.toUpperCase();

            if (this.profile.plano === 'pro') {
                // É PRO - Estilo brabo
                badgeElem.classList.remove('free');
                badgeElem.classList.add('pro');

                // Desbloqueia Previsão
                if (forecastLock) forecastLock.classList.add('hidden');

                // Esconde banner upgrade
                if (upgradeBanner) upgradeBanner.classList.add('hidden');

            } else {
                // É FREE - Trancar coisas
                badgeElem.classList.add('free');
                badgeElem.classList.remove('pro');

                // Bloqueia Previsão
                if (forecastLock) forecastLock.classList.remove('hidden');

                // Exibe banner de upgrade
                if (upgradeBanner) upgradeBanner.classList.remove('hidden');
            }
        }
    },

    hideLoader: function () {
        const loader = document.getElementById('loader');
        const content = document.getElementById('dashboard-content');

        if (loader && content) {
            loader.classList.add('hidden-loader');
            // Timeout pra esperar a transition css da opacidade sumir
            setTimeout(() => {
                loader.style.display = 'none';
                content.classList.remove('hidden');

                // Destravar scroll animations dos cards após o loader sumir
                setTimeout(() => {
                    document.querySelectorAll('.dashboard-layout .reveal-slide-up, .dashboard-layout .reveal-fade').forEach(el => {
                        el.classList.add('active');
                    });
                }, 100);

            }, 500);
        }
    },

    logout: async function () {
        const isSubdir = window.location.pathname.includes('/pages/');
        const indexPath = isSubdir ? '../index.html' : 'index.html';

        if (!supabase) {
            window.location.href = indexPath;
            return;
        }

        try {
            await supabase.auth.signOut();
            window.location.href = indexPath;
        } catch (e) {
            console.error("Erro no logout", e);
        }
    },

    // Apenas para testes visuais
    setupMockUser: function () {
        const mockName = localStorage.getItem('mock_user_name') || "Mestre";
        this.profile = { nome: mockName, plano: localStorage.getItem('mock_plan') === 'pro' ? 'pro' : 'free' };
        this.renderUserUI();
        setTimeout(() => this.hideLoader(), 1200);
    }
};

// Auto inicializar no load da página
document.addEventListener('DOMContentLoaded', () => {
    // Certificar de que não estamos em auth pages
    if (!window.location.pathname.includes('login') && !window.location.pathname.includes('cadastro') && !window.location.pathname.includes('index')) {
        AuthGuard.init();
    }

    // Bind evento Logout global
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => AuthGuard.logout());
    }
});
