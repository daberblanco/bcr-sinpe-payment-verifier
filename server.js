import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  getPayments,
  findPaymentByReference,
  findPaymentsByMotivo,
  getRecentPayments
} from './paymentService.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'BCR SINPE Payment Verifier'
  });
});

/**
 * Obtener todos los pagos
 */
app.get('/payments', async (req, res) => {
  try {
    const payments = await getPayments();
    res.json({
      success: true,
      count: payments.length,
      data: payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Buscar pago por número de referencia
 */
app.get('/payments/reference/:reference', async (req, res) => {
  try {
    const payment = await findPaymentByReference(req.params.reference);

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Pago no encontrado'
      });
    }

    res.json({
      success: true,
      data: payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Buscar pagos por motivo/descripción (código único del POS)
 */
app.get('/payments/search', async (req, res) => {
  try {
    const { motivo, code } = req.query;
    const searchTerm = motivo || code;

    if (!searchTerm) {
      return res.status(400).json({
        success: false,
        error: 'Debes proporcionar el parámetro "motivo" o "code"'
      });
    }

    const payments = await findPaymentsByMotivo(searchTerm);

    res.json({
      success: true,
      count: payments.length,
      data: payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Obtener pagos recientes (últimos X minutos)
 */
app.get('/payments/recent', async (req, res) => {
  try {
    const minutes = parseInt(req.query.minutes) || 5;
    const payments = await getRecentPayments(minutes);

    res.json({
      success: true,
      minutes,
      count: payments.length,
      data: payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Validar si existe un pago con un código específico
 * Este es el endpoint principal para sistemas POS
 */
app.post('/payments/validate', async (req, res) => {
  try {
    const { code, monto, minutes = 10 } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        error: 'Debes proporcionar el código único de la transacción'
      });
    }

    // Buscar en pagos recientes
    const recentPayments = await getRecentPayments(minutes);

    // Buscar por código en el motivo
    const matchingPayments = recentPayments.filter(p =>
      p.motivo && p.motivo.includes(code)
    );

    // Si se proporcionó monto, validar también
    let validPayments = matchingPayments;
    if (monto) {
      validPayments = matchingPayments.filter(p => p.monto === parseFloat(monto));
    }

    if (validPayments.length === 0) {
      return res.json({
        success: false,
        validated: false,
        message: 'No se encontró un pago que coincida con los criterios'
      });
    }

    // Si hay múltiples coincidencias, retornar la más reciente
    const payment = validPayments[0];

    res.json({
      success: true,
      validated: true,
      payment: {
        numeroReferencia: payment.numeroReferencia,
        clienteOrigen: payment.clienteOrigen,
        entidadOrigen: payment.entidadOrigen,
        monto: payment.monto,
        motivo: payment.motivo,
        fechaHora: payment.fechaHora
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🚀 BCR SINPE Payment Verifier API                           ║
║                                                                ║
║   📡 Servidor corriendo en: http://localhost:${PORT}            ║
║                                                                ║
║   📋 Endpoints disponibles:                                    ║
║      GET  /health                  - Health check             ║
║      GET  /payments                - Todos los pagos          ║
║      GET  /payments/reference/:ref - Buscar por referencia    ║
║      GET  /payments/search?code=X  - Buscar por código        ║
║      GET  /payments/recent         - Pagos recientes          ║
║      POST /payments/validate       - Validar pago (POS)       ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
  `);
});
