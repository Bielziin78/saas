// upgrade.js - Lógica de checkout e upgrade de plano

document.addEventListener('DOMContentLoaded', () => {
    const btnCheckout = document.getElementById('btnCheckout');

    if (btnCheckout) {
        btnCheckout.addEventListener('click', handleCheckoutClick);
    }

    // Configuração do Mock para Pix
    const simulatePixBtn = document.getElementById('simulatePixBtn');
    if (simulatePixBtn) {
        simulatePixBtn.addEventListener('click', simulatePixPayment);
    }
});

function handleCheckoutClick() {
    // Redireciona para o link de pagamento real fornecido pelo usuário
    window.location.href = 'https://pay.cakto.com.br/3dcqp9q_786742';
}

function simulateCardPayment() {
    Toast.info("Redirecionando", "Indo para o ambiente seguro do Stripe...");

    setTimeout(() => {
        showPaymentLoader();
        processFakeUpgrade();
    }, 1500);
}

function simulatePixPayment() {
    // Esconder modal do pix
    document.getElementById('pixModal').classList.add('hidden');

    // Processar pagamento
    showPaymentLoader();
    processFakeUpgrade();
}

function showPaymentLoader() {
    document.getElementById('paymentLoader').classList.remove('hidden');
}

async function processFakeUpgrade() {
    try {
        // 1. Mostrar Spinner
        const spinner = document.getElementById('paymentSpinner');
        const icon = document.getElementById('successIcon');
        const title = document.getElementById('paymentStatusTitle');
        const desc = document.getElementById('paymentStatusDesc');

        // Simular chamada de API/Webhook de confirmação
        await new Promise(r => setTimeout(r, 2500));

        // 2. Transição de Sucesso Visual
        spinner.classList.add('hidden');
        icon.classList.remove('hidden');
        title.textContent = "Pagamento Confirmado!";
        desc.textContent = "Você agora é PRO. Aproveite seus novos benefícios.";

        if (typeof supabase !== 'undefined' && supabase.from && typeof AuthGuard !== 'undefined' && AuthGuard.user) {
            const { error: updateError } = await supabase
                .from('users')
                .update({ plano: 'pro' })
                .eq('id', AuthGuard.user.id);

            if (updateError) {
                console.error("Erro na atualização real", updateError);
            }
        } else {
            // Apenas para testes visuais rodando em mock - insere 'pro' na URL 
            localStorage.setItem('mock_plan', 'pro');
        }

        // 3. Redirecionar para o painel de forma segura relativa
        setTimeout(() => {
            window.location.replace('dashboard.html?pro=true');
        }, 1500);

    } catch (err) {
        console.error(err);
        document.getElementById('paymentLoader').classList.add('hidden');
        if (typeof Toast !== 'undefined') {
            Toast.error("Erro no pagamento", "Não foi possível concluir. Tente novamente.");
        } else {
            alert("Erro no pagamento. Tente novamente.");
        }
    }
}
