// login.js - Lógica de Login

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const googleLoginBtn = document.getElementById('googleLoginBtn');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            // Inicia Loading State
            AuthUI.setLoading('loginBtn', true);

            try {
                // Verificar se Supabase está configurado OU se é o usuário de teste
                if (!supabase || email === 'teste@granafacil.com') {
                    setTimeout(() => {
                        Toast.success('Acesso Liberado', 'Entrando no modo de visualização! Redirecionando...');
                        window.location.replace('pages/dashboard.html?access_token=MOCK&refresh_token=MOCK');
                        AuthUI.setLoading('loginBtn', false);
                    }, 1000);
                    return; // Retorna aqui para não estourar erro
                }

                // Supabase Login Real
                const { data, error } = await supabase.auth.signInWithPassword({
                    email: email,
                    password: password,
                });

                if (error) throw error;

                // Segurança: Se por algum motivo o Supabase não retornar a sessão (e-mail não verificado etc)
                if (!data.session) {
                    Toast.error('Acesso Negado', 'Por favor, verifique seu e-mail antes de entrar.');
                    AuthUI.setLoading('loginBtn', false);
                    return;
                }

                Toast.success('Bem-vindo de volta', 'Login realizado com sucesso!');

                // Repassar token via URL para evitar perda de sessão em ambiente sem servidor (file:///)
                const params = new URLSearchParams({
                    access_token: data.session.access_token,
                    refresh_token: data.session.refresh_token
                });

                setTimeout(() => window.location.replace(`pages/dashboard.html?${params.toString()}`), 1000);

            } catch (error) {
                console.error('⚠️ Detalhe do Erro de Login:', error);

                let errorMsg = 'E-mail ou senha incorretos.';
                if (error?.message?.includes('Email not confirmed')) {
                    errorMsg = 'Por favor, confirme seu e-mail antes de fazer login.';
                }

                Toast.error('Erro ao Entrar', errorMsg);
                AuthUI.setLoading('loginBtn', false); // Só libera o loading na falha real
            }
        });
    }

    if (googleLoginBtn) {
        googleLoginBtn.addEventListener('click', async () => {
            if (!supabase) {
                Toast.info('Aviso', 'Integração Google requer configuração do Supabase.');
                return;
            }

            try {
                const { data, error } = await supabase.auth.signInWithOAuth({
                    provider: 'google',
                    options: {
                        redirectTo: window.location.origin + '/dashboard.html'
                    }
                });

                if (error) throw error;
            } catch (error) {
                Toast.error('Erro de Autenticação', 'Não foi possível conectar com o Google.');
                console.error(error);
            }
        });
    }
});
