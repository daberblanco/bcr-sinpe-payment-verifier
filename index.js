import 'dotenv/config';
import Imap from 'imap';
import { simpleParser } from 'mailparser';
import fs from 'fs/promises';
import path from 'path';

const PAYMENTS_FILE = 'payments.json';

/**
 * Decodifica entidades HTML
 */
function decodeHtmlEntities(text) {
  const entities = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&aacute;': 'á',
    '&eacute;': 'é',
    '&iacute;': 'í',
    '&oacute;': 'ó',
    '&uacute;': 'ú',
    '&Aacute;': 'Á',
    '&Eacute;': 'É',
    '&Iacute;': 'Í',
    '&Oacute;': 'Ó',
    '&Uacute;': 'Ú',
    '&ntilde;': 'ñ',
    '&Ntilde;': 'Ñ',
    '&iquest;': '¿',
    '&iexcl;': '¡'
  };

  return text.replace(/&[a-zA-Z0-9#]+;/g, (match) => {
    return entities[match] || match;
  });
}

// Configuración de IMAP
const imapConfig = {
  user: process.env.EMAIL_USER,
  password: process.env.EMAIL_PASSWORD,
  host: process.env.EMAIL_HOST || 'imap.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 993,
  tls: process.env.EMAIL_TLS !== 'false',
  tlsOptions: { rejectUnauthorized: false }
};

/**
 * Parsea el contenido del email de SINPE móvil del BCR
 */
function parseSinpeEmail(emailText) {
  const data = {};

  // Extraer número de referencia
  const referenciaMatch = emailText.match(/Número de referencia:\s*(\d+)/);
  if (referenciaMatch) {
    data.numeroReferencia = referenciaMatch[1];
  }

  // Extraer teléfono origen
  const telefonoMatch = emailText.match(/Teléfono origen:\s*(\d+)/);
  if (telefonoMatch) {
    data.telefonoOrigen = telefonoMatch[1];
  }

  // Extraer nombre cliente origen
  const clienteMatch = emailText.match(/Nombre cliente origen:\s*(.+)/);
  if (clienteMatch) {
    data.clienteOrigen = clienteMatch[1].trim();
  }

  // Extraer entidad origen
  const entidadMatch = emailText.match(/Entidad origen:\s*(.+)/);
  if (entidadMatch) {
    data.entidadOrigen = entidadMatch[1].trim();
  }

  // Extraer monto
  const montoMatch = emailText.match(/Monto:\s*([\d,]+\.?\d*)/);
  if (montoMatch) {
    data.monto = parseFloat(montoMatch[1].replace(/,/g, ''));
  }

  // Extraer motivo
  const motivoMatch = emailText.match(/Motivo:\s*(.+)/);
  if (motivoMatch) {
    data.motivo = motivoMatch[1].trim();
  }

  // Extraer fecha y hora
  const fechaMatch = emailText.match(/(\d{2}\/\d{2}\/\d{4})\s+a las\s+(\d{1,2}:\d{2}\s*[AP]M)/i);
  if (fechaMatch) {
    const [, fecha, hora] = fechaMatch;

    // Convertir fecha DD/MM/YYYY a formato ISO
    const [dia, mes, anio] = fecha.split('/');

    // Convertir hora 12h a 24h
    let [horaNum, minuto] = hora.replace(/\s/g, '').split(':');
    const esPM = hora.toUpperCase().includes('PM');
    horaNum = parseInt(horaNum);

    if (esPM && horaNum !== 12) {
      horaNum += 12;
    } else if (!esPM && horaNum === 12) {
      horaNum = 0;
    }

    minuto = minuto.replace(/[AP]M/i, '');

    // Crear fecha ISO
    data.fechaHora = `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}T${String(horaNum).padStart(2, '0')}:${minuto}:00`;
  }

  return data;
}

/**
 * Lee los emails de SINPE móvil
 */
async function fetchSinpeEmails() {
  return new Promise((resolve, reject) => {
    const imap = new Imap(imapConfig);
    const payments = [];
    let totalMessages = 0;
    let fetchedCount = 0;
    let parsedCount = 0;

    imap.once('ready', () => {
      console.log('✓ Conectado al servidor de correo');

      imap.openBox(process.env.EMAIL_FOLDER || 'INBOX', false, (err, box) => {
        if (err) {
          reject(err);
          return;
        }

        // Buscar emails con el asunto específico
        imap.search(['ALL', ['SUBJECT', 'SINPEMOVIL - Notificación de transacción realizada']], (err, results) => {
          if (err) {
            reject(err);
            return;
          }

          if (!results || results.length === 0) {
            console.log('⚠ No se encontraron emails de SINPE móvil');
            imap.end();
            resolve([]);
            return;
          }

          totalMessages = results.length;
          console.log(`✓ Encontrados ${totalMessages} emails de SINPE móvil`);

          const fetch = imap.fetch(results, { bodies: '' });

          fetch.on('message', (msg) => {
            msg.on('body', (stream) => {
              simpleParser(stream, (err, parsed) => {
                if (err) {
                  console.error('Error al parsear email:', err);
                  parsedCount++;
                  checkComplete();
                  return;
                }

                // Verificar que sea de mensajero@bancobcr.com
                const fromAddress = parsed.from?.value?.[0]?.address;

                // DEBUG: Mostrar información del primer email
                if (parsedCount === 0) {
                  console.log('\n🔍 DEBUG - Primer email:');
                  console.log('Remitente:', fromAddress);
                  console.log('Asunto:', parsed.subject);

                  const emailText = parsed.text || parsed.html?.replace(/<[^>]*>/g, '') || '';
                  console.log('Texto (primeros 500 caracteres):');
                  console.log(emailText.substring(0, 500));
                  console.log('\n');
                }

                if (fromAddress !== 'mensajero@bancobcr.com') {
                  if (parsedCount < 3) {
                    console.log(`⚠ Email ignorado - remitente: ${fromAddress}`);
                  }
                  parsedCount++;
                  checkComplete();
                  return;
                }

                let emailText = parsed.text || parsed.html?.replace(/<[^>]*>/g, '') || '';
                // Decodificar entidades HTML
                emailText = decodeHtmlEntities(emailText);
                const paymentData = parseSinpeEmail(emailText);

                if (paymentData.numeroReferencia) {
                  payments.push(paymentData);
                  console.log(`✓ Procesado pago: ${paymentData.numeroReferencia} - ₡${paymentData.monto}`);
                } else {
                  // DEBUG: Si no encuentra referencia, mostrar un ejemplo
                  if (parsedCount === 0) {
                    console.log('⚠ No se encontró número de referencia en el primer email del BCR');
                  }
                }

                parsedCount++;
                checkComplete();
              });
            });

            msg.once('end', () => {
              fetchedCount++;
            });
          });

          fetch.once('error', (err) => {
            console.error('Error al obtener mensajes:', err);
            reject(err);
          });

          fetch.once('end', () => {
            console.log('✓ Todos los mensajes fueron descargados');
          });

          function checkComplete() {
            if (parsedCount === totalMessages) {
              console.log(`✓ Todos los mensajes fueron parseados (${parsedCount}/${totalMessages})`);
              imap.end();
            }
          }
        });
      });
    });

    imap.once('error', (err) => {
      console.error('Error de conexión IMAP:', err);
      reject(err);
    });

    imap.once('end', () => {
      console.log('✓ Conexión cerrada');
      resolve(payments);
    });

    imap.connect();
  });
}

/**
 * Guarda los pagos en un archivo JSON
 */
async function savePayments(payments) {
  // Cargar pagos existentes si hay
  let existingPayments = [];
  try {
    const fileContent = await fs.readFile(PAYMENTS_FILE, 'utf-8');
    existingPayments = JSON.parse(fileContent);
  } catch (err) {
    // El archivo no existe o está vacío, iniciar array vacío
  }

  // Combinar y eliminar duplicados basados en número de referencia
  const paymentMap = new Map();

  [...existingPayments, ...payments].forEach(payment => {
    if (payment.numeroReferencia) {
      paymentMap.set(payment.numeroReferencia, payment);
    }
  });

  const allPayments = Array.from(paymentMap.values());

  // Ordenar por fecha (más reciente primero)
  allPayments.sort((a, b) => {
    if (!a.fechaHora) return 1;
    if (!b.fechaHora) return -1;
    return new Date(b.fechaHora) - new Date(a.fechaHora);
  });

  // Guardar en archivo
  await fs.writeFile(PAYMENTS_FILE, JSON.stringify(allPayments, null, 2), 'utf-8');

  console.log(`\n✓ Guardados ${allPayments.length} pagos en ${PAYMENTS_FILE}`);
  console.log(`✓ Nuevos pagos procesados: ${payments.length}`);

  return allPayments;
}

/**
 * Función principal
 */
async function main() {
  console.log('🚀 Verificador de Pagos SINPE Móvil BCR\n');

  // Validar configuración
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    console.error('❌ Error: Debes configurar EMAIL_USER y EMAIL_PASSWORD en el archivo .env');
    console.log('\nCrea un archivo .env basado en .env.example');
    process.exit(1);
  }

  try {
    // Obtener pagos de los emails
    const payments = await fetchSinpeEmails();

    // Guardar en JSON
    const allPayments = await savePayments(payments);

    // Mostrar resumen
    if (allPayments.length > 0) {
      console.log('\n📊 Últimos 5 pagos:');
      allPayments.slice(0, 5).forEach((payment, index) => {
        console.log(`\n${index + 1}. Referencia: ${payment.numeroReferencia}`);
        console.log(`   Cliente: ${payment.clienteOrigen}`);
        console.log(`   Monto: ₡${payment.monto?.toLocaleString('es-CR') || 'N/A'}`);
        console.log(`   Fecha: ${payment.fechaHora || 'N/A'}`);
      });
    }

    console.log('\n✅ Proceso completado exitosamente\n');
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

// Ejecutar
main();
