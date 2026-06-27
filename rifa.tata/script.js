/**
 * SISTEMA DE RIFA PREMIUM - COM EXCLUSÃO DE COTAS DIRETO NO CLIQUE
 */

// ⚠️ PREENCHA EXATAMENTE ESSES QUATRO CAMPOS COM OS SEUS DADOS REAIS:
const MINHA_CHAVE_PIX = "22133527800"; // <-- Seu CPF (Ex: "12345678900")
const NOME_BENEFICIARIO = "THALISSON SANTOS GONCALVES"; // <-- Seu nome igual no banco, sem acentos (Ex: "JOAO SILVA")
const CIDADE_BENEFICIARIO = "SANTO ESTEVAO";       // <-- Sua cidade, sem acentos (Ex: "SAO PAULO")
const PRECO_COTA = 5.50; // Valor de cada cota da rifa

// 🔐 ALTERE A SUA SENHA DE ADMINISTRADOR AQUI DENTRO DAS ASPAS:
const SENHA_ADMIN_PROT = "eutata1015"; 

let cotasSelecionadas = [];

// Inicializa a Rifa na tela do celular ao carregar a página
window.onload = () => {
    renderizarGrid200Cotas();
    document.getElementById('data-sorteio-txt').innerText = "Data do Sorteio: Defina no HTML";
    const badgePreco = document.querySelector('.badge-price');
    if (badgePreco) badgePreco.innerText = `R$ ${PRECO_COTA.toFixed(2).replace('.', ',')}`;
    
    atualizarPainelEVisualizacao();
};

// Cria os 200 botões de cotas ordenados de 001 a 200
function renderizarGrid200Cotas() {
    const grid = document.getElementById('grid-cotas');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 1; i <= 200; i++) {
        const numeroComTresDigitos = String(i).padStart(3, '0');
        const botao = document.createElement('button');
        botao.className = 'btn-cota';
        botao.id = `cota-${numeroComTresDigitos}`;
        botao.innerText = numeroComTresDigitos;
        botao.onclick = () => gerenciarSelecaoCota(numeroComTresDigitos);
        grid.appendChild(botao);
    }
}

// Atualiza as cores na tela e os contadores com base nas reservas locais
function atualizarPainelEVisualizacao() {
    const bancoLocal = JSON.parse(localStorage.getItem('banco_rifa_compradores')) || [];
    let totalDisponiveis = 200;
    let totalReservados = 0;

    // Reseta classes visuais de botões que não estão selecionados no momento
    for (let i = 1; i <= 200; i++) {
        const numeroStr = String(i).padStart(3, '0');
        const botao = document.getElementById(`cota-${numeroStr}`);
        if (botao && !cotasSelecionadas.includes(numeroStr)) {
            botao.className = 'btn-cota';
        }
    }

    // Varre as pessoas salvas e pinta as respectivas cotas como Reservadas (Cinza)
    bancoLocal.forEach(item => {
        const botao = document.getElementById(`cota-${item.cota}`);
        if (botao) {
            botao.className = 'btn-cota reservado';
            totalReservados++;
            totalDisponiveis--;
        }
    });

    // Atualiza os contadores no topo da tela do usuário
    const elDisp = document.getElementById('stat-disponiveis');
    const elRes = document.getElementById('stat-reservados');
    if (elDisp) elDisp.innerText = totalDisponiveis - cotasSelecionadas.length;
    if (elRes) elRes.innerText = totalReservados;
}

// Controla a marcação em azul ou a janela de gerenciamento do Admin
function gerenciarSelecaoCota(numero) {
    const elBotao = document.getElementById(`cota-${numero}`);
    if (!elBotao) return;

    // INTERCEÇÃO DO ADMIN: Se a cota já está reservada, abre opção de exclusão para o Admin
    if (elBotao.classList.contains('reservado')) {
        const bancoLocal = JSON.parse(localStorage.getItem('banco_rifa_compradores')) || [];
        const dadosCota = bancoLocal.find(b => b.cota === numero);
        
        const senhaDigitada = prompt(`Cota ${numero} já está reservada por: ${dadosCota ? dadosCota.nome : 'Desconhecido'}.\n\nPara GERENCIAR ou EXCLUIR esta reserva, digite a senha de Admin:`);
        
        if (senhaDigitada === null) return; // Cancelou
        
        if (senhaDigitada === SENHA_ADMIN_PROT) {
            const acao = confirm(`⚙️ PAINEL DA COTA ${numero}\n\nCliente: ${dadosCota.nome}\nWhatsApp: ${dadosCota.whatsapp}\n\nClique em [OK] para EXCLUIR esta reserva e liberar o número.\nClique em [Cancelar] para manter como está.`);
            
            if (acao) {
                // Remove do banco local
                const novoBanco = bancoLocal.filter(b => b.cota !== numero);
                localStorage.setItem('banco_rifa_compradores', JSON.stringify(novoBanco));
                alert(`🟢 Sucesso! A cota ${numero} foi liberada e voltou a ficar branca.`);
                atualizarPainelEVisualizacao();
            }
        } else {
            alert("❌ Senha incorreta! Este número já está reservado.");
        }
        return;
    }

    // Fluxo normal do cliente escolhendo números livres:
    if (cotasSelecionadas.includes(numero)) {
        cotasSelecionadas = cotasSelecionadas.filter(n => n !== numero);
        elBotao.classList.remove('selecionado');
    } else {
        cotasSelecionadas.push(numero);
        elBotao.classList.add('selecionadd');
        elBotao.classList.add('selecionado');
    }

    const barraAcao = document.getElementById('action-bar');
    if (barraAcao) {
        if (cotasSelecionadas.length > 0) {
            barraAcao.style.display = 'flex';
            document.getElementById('qtd-selecionada').innerText = cotasSelecionadas.length;
        } else {
            barraAcao.style.display = 'none';
        }
    }
    atualizarPainelEVisualizacao();
}

function abrirModalReser() { 
    document.getElementById('passo-cadastro').style.display = 'block';
    document.getElementById('passo-pix').style.display = 'none';
    document.getElementById('nome-usuario').value = '';
    document.getElementById('tel-usuario').value = '';
    document.getElementById('modal-pagamento').style.display = 'flex'; 
}

function fecharModal(idModal) { 
    document.getElementById(idModal).style.display = 'none'; 
}

/**
 * GERA O PIX COPIA E COLA E SALVA OS DADOS DO COMPRADOR NO BANCO LOCAL
 */
function gerarPix() {
    const nomeClient = document.getElementById('nome-usuario').value.trim();
    const telClient = document.getElementById('tel-usuario').value.trim().replace(/\D/g, '');

    if (nomeClient.length < 3 || !nomeClient.includes(' ')) {
        alert("Por favor, digite seu nome completo.");
        return;
    }
    if (telClient.length < 10) {
        alert("Por favor, digite um WhatsApp válido com DDD.");
        return;
    }

    const totalPagar = cotasSelecionadas.length * PRECO_COTA;
    const chaveLimpa = MINHA_CHAVE_PIX.replace(/\D/g, '');

    let bancoLocal = JSON.parse(localStorage.getItem('banco_rifa_compradores')) || [];
    
    cotasSelecionadas.forEach(cotaNum => {
        if (!bancoLocal.some(b => b.cota === cotaNum)) {
            bancoLocal.push({
                cota: cotaNum,
                nome: nomeClient,
                whatsapp: telClient,
                data: new Date().toLocaleDateString('pt-BR')
            });
        }
    });
    
    localStorage.setItem('banco_rifa_compradores', JSON.stringify(bancoLocal));

    const pixCopiaCola = montarBRCode(chaveLimpa, NOME_BENEFICIARIO, CIDADE_BENEFICIARIO, totalPagar, `Cotas ${cotasSelecionadas.join(' ')}`);

    document.getElementById('passo-cadastro').style.display = 'none';
    document.getElementById('passo-pix').style.display = 'block';
    
    document.getElementById('copia-cola-text').value = pixCopiaCola;
    document.getElementById('qrcode-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(pixCopiaCola)}`;
    
    cotasSelecionadas = [];
    const barraAcao = document.getElementById('action-bar');
    if (barraAcao) barraAcao.style.display = 'none';
    
    atualizarPainelEVisualizacao();
}

function copiarTexto() {
    const campoTexto = document.getElementById('copia-cola-text');
    if (!campoTexto) return;
    campoTexto.select();
    campoTexto.setSelectionRange(0, 99999);
    try {
        navigator.clipboard.writeText(campoTexto.value);
        alert("PIX Copiado! Abra o app do banco e pague no 'PIX Copia e Cola'.");
    } catch (err) {
        document.execCommand('copy');
        alert("Código PIX copiado!");
    }
}

function montarBRCode(chave, beneficiario, cidade, valor, descricao) {
    function formato(id, valor) { return id + String(valor.length).padStart(2, '0') + valor; }
    let payload = "000201"; 
    payload += formato("26", formato("00", "br.gov.bcb.pix") + formato("01", chave));
    payload += "52040000"; payload += "5303986"; payload += formato("54", valor.toFixed(2)); payload += "5802BR"; 
    payload += formato("59", beneficiario.substring(0, 25)); payload += formato("60", cidade.substring(0, 15)); 
    payload += formato("62", formato("05", descricao.substring(0, 25))); payload += "6304"; 
    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i++) {
        crc ^= (payload.charCodeAt(i) << 8);
        for (let j = 0; j < 8; j++) {
            if ((crc & 0x8000) !== 0) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
            else crc = (crc << 1) & 0xFFFF;
        }
    }
    return payload + crc.toString(16).toUpperCase().padStart(4, '0');
}

function abrirModalAdmin() { 
    const senhaDigitada = prompt("🔒 Área Restrita! Digite a senha do Administrador para acessar:");
    if (senhaDigitada === null) return;
    if (senhaDigitada !== SENHA_ADMIN_PROT) { alert("❌ Senha incorreta!"); return; }

    document.getElementById('admin-login-screen').style.display = 'none';
    const painelConfig = document.getElementById('admin-panel-screen');
    painelConfig.style.display = 'block';
    
    painelConfig.innerHTML = `
        <h2>Lista de Compradores Oficiais</h2>
        <div style="overflow-x:auto; background:#f4f6f9; border-radius:12px; padding:10px;">
            <table style="width:100%; border-collapse: collapse; font-size: 0.9rem; text-align: left;" id="tabela-admin-dados">
                <thead>
                    <tr style="border-bottom: 2px solid #ddd; color: #222;">
                        <th style="padding: 8px;">Cota</th>
                        <th style="padding: 8px;">Nome</th>
                        <th style="padding: 8px;">WhatsApp</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
        <button class="btn-confirmar" style="margin-top:15px; background:#e056fd; border:none; padding:10px 20px; color:#fff; border-radius:8px;" onclick="fecharModal('modal-admin')">Fechar</button>
    `;

    const tbody = document.querySelector('#tabela-admin-dados tbody');
    const bancoLocal = JSON.parse(localStorage.getItem('banco_rifa_compradores')) || [];
    bancoLocal.sort((a, b) => a.cota.localeCompare(b.cota));

    if (bancoLocal.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="padding:15px; text-align:center; color:#777;">Nenhum número reservado.</td></tr>`;
    } else {
        bancoLocal.forEach(item => {
            const linha = document.createElement('tr');
            linha.style.borderBottom = "1px solid #eee";
            linha.innerHTML = `
                <td style="padding: 8px; font-weight: bold; color: #2A8855;">${item.cota}</td>
                <td style="padding: 8px; color:#333;">${item.nome}</td>
                <td style="padding: 8px;"><a href="https://wa.me/55${item.whatsapp}" target="_blank" style="color:#007bff; text-decoration:none;">📱 ${item.whatsapp}</a></td>
            `;
            tbody.appendChild(linha);
        });
    }
    document.getElementById('modal-admin').style.display = 'flex'; 
}

function autenticarAdmin() {}
function salvarConfig() {}
function exportarDados() {}