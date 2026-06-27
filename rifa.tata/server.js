/**
 * SERVIDOR BACK-END - EXPRESS + MERCADO PAGO + FIREBASE
 * Arquivo: server.js
 */
const express = require('express');
const cors = require('cors');
const db = require('./firebase');
const { MercadoPagoConfig, Payment } = require('mercadopago');
const XLSX = require('xlsx');
require('dotenv').config();

const app = express();

// Configurações de Segurança e Midlewares
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve os arquivos da pasta 'public' (HTML, CSS, JS)

// Inicialização do Mercado Pago com tratamento de erro
let payment;
try {
    if (!process.env.MERCADO_PAGO_ACCESS_TOKEN || process.env.MERCADO_PAGO_ACCESS_TOKEN.includes('seu-token')) {
        console.warn("⚠️ [MERCADO PAGO] Alerta: Token de Acesso não configurado ou padrão detectado no arquivo .env");
    }
    const client = new MercadoPagoConfig({ accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN });
    payment = new Payment(client);
} catch (err) {
    console.error("🔴 [MERCADO PAGO] Erro ao inicializar SDK:", err.message);
}

// Configurações Globais Iniciais da Rifa
let configRifa = {
    precoCota: 5.50,
    chavePix: process.env.MINHA_CHAVE_PIX || "Não configurada",
    dataSorteio: "2026-12-31"
};

// Middleware para conferência da senha do painel Admin
const authAdmin = (req, res, next) => {
    const password = req.headers['x-admin-password'];
    if (password && password === process.env.ADMIN_PASSWORD) {
        next();
    } else {
        res.status(401).json({ error: 'Acesso negado. Senha incorreta.' });
    }
};

// API: Retorna as configurações vigentes da rifa
app.get('/api/config', (req, res) => {
    res.json(configRifa);
});

// API Admin: Altera os dados da rifa
app.post('/api/admin/config', authAdmin, (req, res) => {
    const { precoCota, chavePix, dataSorteio } = req.body;
    if (precoCota) configRifa.precoCota = parseFloat(precoCota);
    if (chavePix) configRifa.chavePix = chavePix;
    if (dataSorteio) configRifa.dataSorteio = dataSorteio;
    res.json({ success: true, config: configRifa });
});

// API: Retorna o status de todas as cotas gravadas no Firebase
app.get('/api/cotas/ocupadas', async (req, res) => {
    try {
        const snapshot = await db.collection('cotas').get();
        const cotas = {};
        snapshot.forEach(doc => {
            cotas[doc.id] = doc.data().status; 
        });
        res.json(cotas);
    } catch (e) {
        console.error("❌ Erro ao listar cotas no Firestore:", e.message);
        res.status(500).json({ error: "Erro interno no banco de dados." });
    }
});

// API: Verifica o status de um pagamento específico
app.get('/api/transacao/:id', async (req, res) => {
    try {
        const txDoc = await db.collection('transacoes').doc(req.params.id).get();
        if (!txDoc.exists) {
            return res.status(404).json({ error: "Transação não encontrada" });
        }
        res.json({ status: txDoc.data().status });
    } catch (error) {
        res.status(500).json({ error: "Erro ao buscar transação" });
    }
});

// API principal: Bloqueia números e gera intenção de pagamento no Mercado Pago
app.post('/api/pix/criar-pagamento', async (req, res) => {
    const { cotas, nome, telefone } = req.body; 

    if (!cotas || cotas.length === 0 || !nome || !telefone) {
        return res.status(400).json({ error: "Dados incompletos enviados pelo formulário." });
    }

    try {
        const batch = db.batch();
        const agora = Date.now();
        const expiraEm = agora + (10 * 60 * 1000); // 10 minutos de validade do PIX

        // Validação Concorrente: Verifica se alguém não comprou/reservou essa cota nos últimos segundos
        for (let cotaId of cotas) {
            const docRef = db.collection('cotas').doc(cotaId);
            const doc = await docRef.get();
            
            if (doc.exists) {
                const data = doc.data();
                if (data.status === 'comprado' || (data.status === 'reservado' && data.expiraEm > agora)) {
                    return res.status(400).json({ error: `A cota ${cotaId} acabou de ser reservada por outro usuário. Escolha outro número.` });
                }
            }
            
            // Grava temporariamente a reserva em lote (Batch)
            batch.set(docRef, {
                status: 'reservado',
                usuario: nome,
                telefone: telefone,
                expiraEm: expiraEm
            });
        }

        const totalPagar = cotas.length * configRifa.precoCota;

        // Requisição para a API oficial do Mercado Pago
        const paymentData = await payment.create({
            body: {
                transaction_amount: totalPagar,
                description: `Rifa Essencial Oud - Cotas: ${cotas.join(', ')}`,
                payment_method_id: 'pix',
                payer: {
                    email: 'comprador-rifa@sistema.com', 
                    first_name: nome,
                    phone: { number: telefone }
                }
            }
        });

        // Salva a transação mapeada no banco vinculado ao ID do Mercado Pago
        await db.collection('transacoes').doc(paymentData.id.toString()).set({
            cotas,
            nome,
            telefone,
            status: 'pendente',
            total: totalPagar,
            criadoEm: agora
        });

        // Executa todas as reservas simultaneamente no banco
        await batch.commit();

        // Envia as strings do PIX de volta para o JavaScript do navegador construir a tela
        res.json({
            qrCode: paymentData.point_of_interaction.transaction_data.qr_code,
            qrCodeCopy: paymentData.point_of_interaction.transaction_data.qr_code_base64,
            paymentId: paymentData.id
        });

    } catch (error) {
        console.error("❌ ERRO AO CRIAR PIX:", error);
        res.status(500).json({ error: "O gateway de pagamento rejeitou a operação. Verifique seu arquivo .env." });
    }
});

// WEBHOOK: Rota automática chamada pelo Mercado Pago para liberar o pedido
app.post('/api/webhook/pix', async (req, res) => {
    const { action, data } = req.body;
    
    if (action === "payment.updated" && data && data.id) {
        try {
            const tracking = await payment.get({ id: data.id });
            
            if (tracking.status === "approved") {
                const txRef = db.collection('transacoes').doc(data.id.toString());
                const txDoc = await txRef.get();

                if (txDoc.exists && txDoc.data().status === 'pendente') {
                    const txData = txDoc.data();
                    const batch = db.batch();

                    // Altera todas as cotas reservadas da transação para COMPRADO (Verde)
                    txData.cotas.forEach(cotaId => {
                        batch.set(db.collection('cotas').doc(cotaId), {
                            status: 'comprado',
                            usuario: txData.nome,
                            telefone: txData.telefone,
                            pagoEm: Date.now()
                        });
                    });

                    batch.update(txRef, { status: 'aprovado' });
                    await batch.commit();
                    console.log(`✨ [AUTOMAÇÃO] Sucesso: Cotas [${txData.cotas.join(', ')}] liberadas automaticamente!`);
                }
            }
        } catch (err) {
            console.error("❌ Erro ao processar retorno do Webhook:", err.message);
        }
    }
    res.sendStatus(200);
});

// API Admin: Converte o banco de compradores em arquivo Excel (.xlsx)
app.get('/api/admin/exportar', authAdmin, async (req, res) => {
    try {
        const snapshot = await db.collection('cotas').where('status', '==', 'comprado').get();
        const dados = [];
        snapshot.forEach(doc => {
            dados.push({ 
                "Número Escolhido": doc.id, 
                "Nome do Cliente": doc.data().usuario, 
                "WhatsApp": doc.data().telefone 
            });
        });

        const worksheet = XLSX.utils.json_to_sheet(dados);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Compradores Oficiais");
        
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Disposition', 'attachment; filename="compradores_essencial.xlsx"');
        res.send(buffer);
    } catch (e) {
        res.status(500).send("Erro interno ao gerar planilha.");
    }
});

// Sistema de Limpeza em Segundo Plano: Libera números de quem gerou o PIX mas desistiu ou não pagou em 10 minutos
setInterval(async () => {
    try {
        const agora = Date.now();
        const snapshot = await db.collection('cotas').where('status', '==', 'reservado').get();
        const batch = db.batch();
        let possuiExpirados = false;

        snapshot.forEach(doc => {
            if (doc.data().expiraEm && doc.data().expiraEm < agora) {
                batch.delete(doc.ref); // Remove do Firestore voltando a ficar livre (Branco)
                possuiExpirados = true;
            }
        });

        if (possuiExpirados) {
            await batch.commit();
            console.log("🧹 [LIMPEZA] Cotas expiradas e não pagas foram limpas do banco e devolvidas para a vitrine.");
        }
    } catch (err) {
        console.error("Erro na rotina de limpeza automática:", err.message);
    }
}, 30000); // Roda silenciosamente no servidor a cada 30 segundos

// Inicia o Servidor na porta definida
const PORTA = process.env.PORT || 3000;
app.listen(PORTA, () => {
    console.log(`=============================================================`);
    console.log(`🚀 SERVIDOR ONLINE CORRETAMENTE EM: http://localhost:${PORTA}`);
    console.log(`=============================================================`);
});