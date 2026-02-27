// cadastro.js - Lógica de Cadastro e Criação de Perfil

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('registerForm');

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const fullName = document.getElementById('fullName').value;
            const email = document.getElementById('email_reg').value;
            const password = document.getElementById('password_reg').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            // Extra Metadata fields para tracking
            const origin = document.getElementById('origin').value;
            const plan = document.getElementById('selected_plan').value;

            // Validações Básicas Frontend
            if (password !== confirmPassword) {
                Toast.error('Erro de Validação', 'As senhas não coincidem.');
                return;
            }

            if (password.length < 6) {
                Toast.error('Senha fraca', 'A senha precisa ter no mínimo 6 caracteres.');
                return;
            }

            // Inicia Loading State
            AuthUI.setLoading('registerBtn', true);

            // Backup local para caso o Supabase falhe (Modo Mock detectará isso)
            localStorage.setItem('mock_user_name', fullName);
            localStorage.setItem('mock_plan', plan);

            try {
                // Se a função oficial de registro não existir, significa que 
                // estamos operando com o Mock Falso do local config. Bypass!
                if (!supabase || !supabase.auth || typeof supabase.auth.signUp !== 'function') {
                    setTimeout(() => {
                        Toast.success('Mock Cadastro', `Conta criada para ${fullName}! Redirecionando...`);
                        window.location.replace('pages/dashboard.html?access_token=MOCK&refresh_token=MOCK');
                        AuthUI.setLoading('registerBtn', false);
                    }, 1500);
                    return;
                }

                // Supabase Cadastro Real
                const { data: authData, error: authError } = await supabase.auth.signUp({
                    email: email,
                    password: password,
                    options: {
                        data: {
                            full_name: fullName,
                            origin: origin
                        }
                    }
                });

                if (authError) {
                    throw authError;
                }

                // Verifica se usuário já existia
                if (authData?.user?.identities && authData.user.identities.length === 0) {
                    throw new Error('User already registered');
                }

                // O fluxo ideal é usar um TRIGGER no banco (Auth.Users -> Public.Users)
                // Mas, como fallback ou se o user preferir fazer pelo frontend:
                await createPublicUserProfile(authData.user.id, fullName, email, plan);

                // Se não houver sessão, significa que o e-mail precisa de confirmação (padrão Supabase)
                if (!authData.session) {
                    Toast.success('Cadastro Quase Pronto!', 'Enviamos um link de confirmação para o seu e-mail.');
                    AuthUI.setLoading('registerBtn', false);
                    return;
                }

                Toast.success('Conta Criada!', 'Seja bem-vindo ao GranaFácil.');

                // Repassar token via URL (necessário para file:///)
                const params = new URLSearchParams({
                    access_token: authData.session.access_token,
                    refresh_token: authData.session.refresh_token
                });

                setTimeout(() => {
                    window.location.replace(`pages/dashboard.html?${params.toString()}`);
                }, 1000);

            } catch (error) {
                console.error('Erro de Cadastro:', error.message);

                let errorMsg = 'Ocorreu um erro ao criar a conta. Tente novamente.';

                if (error.message.includes('User already registered')) {
                    errorMsg = 'Este e-mail já está cadastrado em nossa base.';
                } else if (error.message.includes('Password should be')) {
                    errorMsg = 'Senha não atende aos requisitos de segurança.';
                }

                Toast.error('Falha no Cadastro', errorMsg);
            } finally {
                AuthUI.setLoading('registerBtn', false);
            }
        });
    }

    // Função de Fallback para criar perfil caso não se use Triggers no BD
    async function createPublicUserProfile(userId, fullName, email, planType) {
        if (!supabase) return; // ignora se mock

        try {
            // Calcula 7 dias pra frente
            const trialExpDate = new Date();
            trialExpDate.setDate(trialExpDate.getDate() + 7);

            const { error: profileError } = await supabase
                .from('users')
                .insert([
                    {
                        id: userId, // a mesma ID do auth.users
                        nome: fullName,
                        email: email,
                        plano: planType || 'free',
                        ativo: true,
                        trial_expira_em: trialExpDate.toISOString()
                    }
                ]);

            if (profileError) {
                console.error("Erro ao criar perfil público do user. Considere configurar Triggers do Supabase.", profileError);
                // Não throw error pq o auth já deu sucesso, apenas loga pra debugar
            }
        } catch (e) {
            console.error(e);
        }
    }
});
