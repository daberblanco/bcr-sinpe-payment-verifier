import 'dotenv/config';
import { fetchSinpeEmails, savePayments } from './paymentService.js';

const INTERVAL_SECONDS = 15;
let isRunning = false;

console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🔄 Monitor de Pagos SINPE Móvil BCR                         ║
║                                                                ║
║   ⏱️  Verificando cada ${INTERVAL_SECONDS} segundos                        ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
`);

/**
 * Verifica nuevos pagos
 */
async function checkForNewPayments() {
  if (isRunning) {
    console.log('⚠ Verificación anterior aún en proceso, saltando...');
    return;
  }

  isRunning = true;
  const timestamp = new Date().toLocaleString('es-CR');

  try {
    console.log(`\n[${timestamp}] 🔍 Verificando nuevos pagos...`);

    // Obtener emails
    const payments = await fetchSinpeEmails(true);

    if (payments.length > 0) {
      // Guardar y obtener información de nuevos pagos
      const { allPayments, newPayments } = await savePayments(payments);

      const newCount = newPayments.length;

      if (newCount > 0) {
        console.log(`[${timestamp}] ✅ ${newCount} nuevo(s) pago(s) detectado(s)!`);

        // Mostrar detalles de los nuevos pagos
        newPayments.forEach((payment, index) => {
          console.log(`\n   ${index + 1}. 💰 ₡${payment.monto?.toLocaleString('es-CR')}`);
          console.log(`      📝 Ref: ${payment.numeroReferencia}`);
          console.log(`      👤 De: ${payment.clienteOrigen}`);
          console.log(`      📄 Motivo: ${payment.motivo}`);
        });
      } else {
        console.log(`[${timestamp}] ℹ️  No hay nuevos pagos`);
      }

      console.log(`[${timestamp}] 📊 Total de pagos registrados: ${allPayments.length}`);
    } else {
      console.log(`[${timestamp}] ℹ️  No hay nuevos pagos`);
    }

  } catch (error) {
    console.error(`[${timestamp}] ❌ Error al verificar pagos:`, error.message);
  } finally {
    isRunning = false;
  }
}

// Validar configuración
if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
  console.error('\n❌ Error: Debes configurar EMAIL_USER y EMAIL_PASSWORD en el archivo .env\n');
  process.exit(1);
}

// Ejecutar inmediatamente
checkForNewPayments();

// Luego ejecutar cada X segundos
setInterval(checkForNewPayments, INTERVAL_SECONDS * 1000);

// Manejar cierre graceful
process.on('SIGINT', () => {
  console.log('\n\n👋 Deteniendo monitor...');
  process.exit(0);
});
