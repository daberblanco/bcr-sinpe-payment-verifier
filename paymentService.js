import 'dotenv/config';
import Imap from 'imap';
import { simpleParser } from 'mailparser';
import fs from 'fs/promises';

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
export async function fetchSinpeEmails(silent = false) {
  return new Promise((resolve, reject) => {
    const imap = new Imap(imapConfig);
    const payments = [];
    let totalMessages = 0;
    let parsedCount = 0;

    imap.once('ready', () => {
      if (!silent) console.log('✓ Conectado al servidor de correo');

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
            if (!silent) console.log('⚠ No se encontraron emails de SINPE móvil');
            imap.end();
            resolve([]);
            return;
          }

          totalMessages = results.length;
          if (!silent) console.log(`✓ Encontrados ${totalMessages} emails de SINPE móvil`);

          const fetch = imap.fetch(results, { bodies: '' });

          fetch.on('message', (msg) => {
            msg.on('body', (stream) => {
              simpleParser(stream, (err, parsed) => {
                if (err) {
                  parsedCount++;
                  checkComplete();
                  return;
                }

                // Verificar que sea de mensajero@bancobcr.com
                const fromAddress = parsed.from?.value?.[0]?.address;
                if (fromAddress !== 'mensajero@bancobcr.com') {
                  parsedCount++;
                  checkComplete();
                  return;
                }

                let emailText = parsed.text || parsed.html?.replace(/<[^>]*>/g, '') || '';
                emailText = decodeHtmlEntities(emailText);
                const paymentData = parseSinpeEmail(emailText);

                if (paymentData.numeroReferencia) {
                  payments.push(paymentData);
                  if (!silent) console.log(`✓ Procesado pago: ${paymentData.numeroReferencia} - ₡${paymentData.monto}`);
                }

                parsedCount++;
                checkComplete();
              });
            });
          });

          fetch.once('error', (err) => {
            reject(err);
          });

          function checkComplete() {
            if (parsedCount === totalMessages) {
              if (!silent) console.log(`✓ Todos los mensajes fueron parseados (${parsedCount}/${totalMessages})`);
              imap.end();
            }
          }
        });
      });
    });

    imap.once('error', (err) => {
      reject(err);
    });

    imap.once('end', () => {
      if (!silent) console.log('✓ Conexión cerrada');
      resolve(payments);
    });

    imap.connect();
  });
}

/**
 * Guarda los pagos en un archivo JSON
 */
export async function savePayments(payments) {
  // Cargar pagos existentes si hay
  let existingPayments = [];
  try {
    const fileContent = await fs.readFile(PAYMENTS_FILE, 'utf-8');
    existingPayments = JSON.parse(fileContent);
  } catch (err) {
    // El archivo no existe o está vacío, iniciar array vacío
  }

  // Crear set de referencias existentes para comparación rápida
  const existingReferences = new Set(
    existingPayments.map(p => p.numeroReferencia).filter(Boolean)
  );

  // Identificar pagos realmente nuevos
  const newPayments = payments.filter(p =>
    p.numeroReferencia && !existingReferences.has(p.numeroReferencia)
  );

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

  return { allPayments, newPayments };
}

/**
 * Lee los pagos desde el archivo JSON
 */
export async function getPayments() {
  try {
    const fileContent = await fs.readFile(PAYMENTS_FILE, 'utf-8');
    return JSON.parse(fileContent);
  } catch (err) {
    return [];
  }
}

/**
 * Busca un pago por número de referencia
 */
export async function findPaymentByReference(reference) {
  const payments = await getPayments();
  return payments.find(p => p.numeroReferencia === reference);
}

/**
 * Busca pagos por motivo/descripción
 */
export async function findPaymentsByMotivo(motivo) {
  const payments = await getPayments();
  return payments.filter(p =>
    p.motivo && p.motivo.toLowerCase().includes(motivo.toLowerCase())
  );
}

/**
 * Obtiene pagos recientes (últimos X minutos)
 */
export async function getRecentPayments(minutes = 5) {
  const payments = await getPayments();
  const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);

  return payments.filter(p => {
    if (!p.fechaHora) return false;
    return new Date(p.fechaHora) >= cutoffTime;
  });
}
