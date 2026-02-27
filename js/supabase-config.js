// supabase-config.js - Configuração central do Supabase

// Substitua com suas chaves reais do Supabase
// Você encontra essas chaves no seu painel Supabase > Settings > API
const SUPABASE_URL = 'https://dvnljvqbnhhbfaapuffk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR2bmxqdnFibmhoYmZhYXB1ZmZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIxODM0MzIsImV4cCI6MjA4Nzc1OTQzMn0.PgJ_i5wgXqxuGJuxCDibL-Hk6VzQi464qSx6HoWWsTo';

// Inicializar cliente (verificamos se a biblioteca foi carregada antes)
var supabase = null;

if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
    // A biblioteca está presente. Agora tentamos inicializar o cliente.
    if (SUPABASE_URL && SUPABASE_URL !== 'SUA_URL_AQUI_OU_VARIAVEL_DE_AMBIENTE') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        // Garante que o objeto global 'supabase' seja agora a INSTÂNCIA do cliente, não a biblioteca.
        window.supabase = supabase;
    }
} else {
    console.error("Biblioteca do Supabase não foi carregada no HTML ou versão incompatível.");
}

// Verificação de sessão global - Proteção de rotas e redirecionamentos lógicos
// Função global para restaurar e garantir a sessão antes de roteamentos
window.restoreSession = async () => {
    if (!supabase) return;

    // Checa se tem tokens na URL vindos do login/cadastro para forçar a sessão offline file://
    const urlParams = new URLSearchParams(window.location.search);
    const access_token = urlParams.get('access_token');
    const refresh_token = urlParams.get('refresh_token');

    if (access_token && refresh_token) {
        if (access_token === 'MOCK' && refresh_token === 'MOCK') {
            console.warn("🛡️ MOCK TOKEN DETECTED: Entrando no app local sem validação Supabase.");
            try {
                window.history.replaceState({}, document.title, window.location.pathname);
            } catch (e) { console.warn('Não foi possível ocultar Token na URL em ambiente local file://'); }

            // Simula uma sessão ativa para enganar pipelines abaixo (Modo Offline file:///)
            const mockName = localStorage.getItem('mock_user_name') || 'Mestre';
            const mockSession = { user: { id: 'mock-123', user_metadata: { full_name: mockName }, email: 'mestre@granafacil.com' } };

            // Corrige TypeError Cannot read getSession de Undefined: 
            // Se o supabase não for inicializado da rede, cria a sub-arvore mockada "auth":
            if (!supabase) supabase = {};
            if (!supabase.auth) supabase.auth = {};

            supabase.auth.getSession = async () => ({ data: { session: mockSession }, error: null });
        } else {
            // Se tem supabase instanciado real e chaves reais, loga:
            if (supabase && supabase.auth) {
                await supabase.auth.setSession({
                    access_token,
                    refresh_token
                });
            }
            // Limpa a URL para ficar bonito
            try {
                window.history.replaceState({}, document.title, window.location.pathname);
            } catch (e) { console.warn('Não foi possível ocultar os tokens na URL no ambiente local.'); }
        }
    }
};

// Verificação de sessão global APENAS para Landing Pages (redirecionar quem já tá logado)
document.addEventListener('DOMContentLoaded', async () => {
    if (!supabase) return;

    // O dashboard já tem seu próprio middleware de proteção (auth-middleware)
    // Então, o config deve atuar apenas direcionando a Landing Page.
    if (window.location.pathname.includes('dashboard')) return;

    await window.restoreSession();

    const { data } = await supabase.auth.getSession();
    const session = data?.session;

    const isAuthPage = window.location.pathname.includes('login') || window.location.pathname.includes('cadastro') || window.location.pathname === '/' || window.location.pathname.endsWith('index.html');

    if (session && isAuthPage) {
        // Se está logado e acessa a landing page -> vai pro dashboard
        const isSubdir = window.location.pathname.includes('/pages/');
        window.location.href = isSubdir ? 'dashboard.html' : 'pages/dashboard.html';
    }
});
