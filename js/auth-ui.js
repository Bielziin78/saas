// auth-ui.js - Funções de UI reutilizáveis (Toast, Loading, etc)

document.addEventListener('DOMContentLoaded', () => {
    // Toggle Password Visibility
    const togglePasswordBtns = document.querySelectorAll('.toggle-password');
    togglePasswordBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const input = this.previousElementSibling;
            const icon = this.querySelector('i');

            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.remove('ph-eye');
                icon.classList.add('ph-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.remove('ph-eye-slash');
                icon.classList.add('ph-eye');
            }
        });
    });

    // Validar força da senha (mínimo 6)
    const passwordRegInput = document.getElementById('password_reg');
    if (passwordRegInput) {
        passwordRegInput.addEventListener('input', function () {
            if (this.value.length > 0 && this.value.length < 6) {
                this.classList.add('input-error');
            } else {
                this.classList.remove('input-error');
            }
        });
    }

    // Validar confirmação de senha
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const passwordErrorMsg = document.getElementById('password-error');

    if (confirmPasswordInput && passwordRegInput) {
        confirmPasswordInput.addEventListener('input', function () {
            if (this.value !== passwordRegInput.value && this.value.length > 0) {
                this.classList.add('input-error');
                passwordErrorMsg.classList.remove('hidden');
            } else {
                this.classList.remove('input-error');
                passwordErrorMsg.classList.add('hidden');
            }
        });
    }
});

// Toast System
const Toast = {
    show: function (type, title, message) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        let iconClass = 'ph-info';
        if (type === 'success') iconClass = 'ph-check-circle';
        if (type === 'error') iconClass = 'ph-warning-circle';

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        toast.innerHTML = `
            <div class="toast-icon"><i class="ph-fill ${iconClass}"></i></div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close"><i class="ph ph-x"></i></button>
        `;

        container.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            setTimeout(() => toast.classList.add('show'), 10);
        });

        // Close event
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.close(toast));

        // Auto close após 5s
        setTimeout(() => this.close(toast), 5000);
    },

    close: function (toast) {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400); // Espera animação terminar
    },

    success: function (title, message) {
        this.show('success', title, message);
    },

    error: function (title, message) {
        this.show('error', title, message);
    }
};

// UI State Management (Loading, Buttons)
const AuthUI = {
    setLoading: function (buttonId, isLoading) {
        const btn = document.getElementById(buttonId);
        if (!btn) return;

        const textSpan = btn.querySelector('.btn-text');
        const spinnerSpan = btn.querySelector('.spinner');

        if (isLoading) {
            btn.disabled = true;
            if (textSpan) textSpan.classList.add('hidden');
            if (spinnerSpan) spinnerSpan.classList.remove('hidden');
        } else {
            btn.disabled = false;
            if (textSpan) textSpan.classList.remove('hidden');
            if (spinnerSpan) spinnerSpan.classList.add('hidden');
        }
    },

    logout: async function () {
        if (typeof supabase !== 'undefined' && supabase.auth && typeof supabase.auth.signOut === 'function') {
            await supabase.auth.signOut();
        }

        // Limpar storage de mock se houver
        localStorage.removeItem('mock_plan');

        // Redirecionar para home
        const isSubdir = window.location.pathname.includes('/pages/');
        window.location.replace(isSubdir ? '../index.html' : 'index.html');
    }
};
