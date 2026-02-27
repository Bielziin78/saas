// auth-modal.js

function openAuthModal(tab = 'login', plan = null) {
    const modal = document.getElementById('authModal');

    // Configura aba inicial
    switchAuthTab(tab);

    // Se veio um plano específico (ex: clicou em 'Quero ser PRO')
    if (plan) {
        const planInput = document.getElementById('selected_plan');
        if (planInput) planInput.value = plan;
    }

    // Previne scroll do body quando o modal está aberto
    document.body.style.overflow = 'hidden';

    // Mostra o Modal
    modal.classList.remove('hidden');

    // Foca no primeiro input correspondente para melhorar acessibilidade
    setTimeout(() => {
        if (tab === 'login') {
            document.getElementById('email').focus();
        } else {
            document.getElementById('fullName').focus();
        }
    }, 300);
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');

    // Restaura o scroll do body
    document.body.style.overflow = '';

    // Esconde o Modal
    modal.classList.add('hidden');

    // Reseta form validations
    document.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
    const passwordError = document.getElementById('password-error');
    if (passwordError) passwordError.classList.add('hidden');
}

function switchAuthTab(tabName) {
    // Tabs elements
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');

    // Forms elements
    const formLogin = document.getElementById('loginForm');
    const formRegister = document.getElementById('registerForm');

    if (tabName === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');

        formLogin.classList.remove('hidden');
        formRegister.classList.add('hidden');
    } else {
        tabRegister.classList.add('active');
        tabLogin.classList.remove('active');

        formRegister.classList.remove('hidden');
        formLogin.classList.add('hidden');
    }
}

// Fechar modal ao clicar fora dele (no overlay escuro)
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeAuthModal();
            }
        });
    }

    // Fechar com a tecla ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeAuthModal();
        }
    });
});
