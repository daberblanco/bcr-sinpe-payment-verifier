# 💳 Verificador de Pagos SINPE Móvil BCR

Sistema automatizado para verificar y registrar pagos recibidos mediante SINPE Móvil del Banco de Costa Rica (BCR). Se conecta mediante IMAP a cualquier proveedor de correo donde lleguen las notificaciones del BCR, extrae la información de cada transacción y expone una API REST para integración con sistemas POS y de ventas.

## 📋 Descripción

Este proyecto proporciona una solución completa para:

1. **Sincronización de pagos**: Conecta mediante IMAP a cualquier proveedor de correo (Gmail, Outlook, Yahoo, etc.) donde recibas las notificaciones de SINPE Móvil del BCR. Extrae automáticamente los datos de cada transacción y los almacena en formato JSON.

2. **Monitoreo automático**: Verifica cada 15 segundos si hay nuevos pagos recibidos.

3. **API REST**: Expone endpoints para que sistemas externos (POS, e-commerce, etc.) puedan validar pagos en tiempo real.

## 🎯 Casos de Uso

### Para Comercios y Negocios

- ✅ Validación automática de pagos SINPE Móvil recibidos
- ✅ Integración con sistemas POS y puntos de venta
- ✅ Confirmación de pagos en tiempo real
- ✅ Registro histórico de todas las transacciones

### Para Desarrolladores

- ✅ API REST fácil de integrar
- ✅ Búsqueda por código único en motivo/descripción
- ✅ Validación de montos
- ✅ Consulta de pagos recientes

## 🏗️ Arquitectura

```
┌─────────────────┐
│  Correo IMAP    │
│ (Cualquier      │
│  proveedor)     │
└────────┬────────┘
         │
         │ Sincronización
         ▼
┌─────────────────┐
│  Monitor        │◄──── Cada 15 segundos
│  (monitor.js)   │
└────────┬────────┘
         │
         │ Guarda
         ▼
┌─────────────────┐
│  payments.json  │
└────────┬────────┘
         │
         │ Lee
         ▼
┌─────────────────┐
│  API REST       │
│  (server.js)    │
└────────┬────────┘
         │
         │ Consulta
         ▼
┌─────────────────┐
│  Sistema POS    │
│  / Cliente      │
└─────────────────┘
```

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/daberblanco/bcr-sinpe-payment-verifier.git
cd bcr-sinpe-payment-verifier
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Copia el archivo `.env.example` a `.env`:

```bash
cp .env.example .env
```

Edita el archivo `.env` con la configuración de tu proveedor de correo:

```env
# Configuración del correo IMAP
EMAIL_USER=tu_correo@ejemplo.com
EMAIL_PASSWORD=tu_contraseña_de_aplicacion
EMAIL_HOST=imap.tu-proveedor.com
EMAIL_PORT=993
EMAIL_TLS=true
EMAIL_FOLDER=INBOX

# Puerto del servidor API (opcional)
PORT=3000
```

### 4. Configurar acceso IMAP y contraseña de aplicación

> ⚠️ **CRÍTICO - SEGURIDAD**:
>
> **SIEMPRE usa contraseñas de aplicación, NUNCA uses la contraseña principal de tu correo.**
>
> Las contraseñas de aplicación son códigos únicos que:
> - ✅ Protegen tu cuenta principal si se comprometen
> - ✅ Se pueden revocar sin afectar tu acceso
> - ✅ Son requeridas por la mayoría de proveedores modernos
> - ✅ Cumplen con mejores prácticas de seguridad

#### Configuración por proveedor:

**Gmail:**
```env
EMAIL_HOST=imap.gmail.com
EMAIL_PORT=993
```
1. Ve a: https://myaccount.google.com/apppasswords
2. Activa verificación en dos pasos si no la tienes
3. Genera una contraseña de aplicación para "Correo"
4. Usa esa contraseña en `EMAIL_PASSWORD`

**Outlook/Hotmail:**
```env
EMAIL_HOST=outlook.office365.com
EMAIL_PORT=993
```
1. Ve a: https://account.microsoft.com/security
2. Seguridad avanzada → Contraseñas de aplicaciones
3. Genera una nueva contraseña
4. Usa esa contraseña en `EMAIL_PASSWORD`

**Yahoo:**
```env
EMAIL_HOST=imap.mail.yahoo.com
EMAIL_PORT=993
```
1. Ve a: https://login.yahoo.com/account/security
2. Generar contraseña de aplicación
3. Selecciona "Otra aplicación" y ponle un nombre
4. Usa esa contraseña en `EMAIL_PASSWORD`

**Otros proveedores:**
- Consulta la documentación de tu proveedor para configuración IMAP
- Busca: "configuración IMAP" + nombre del proveedor
- La mayoría usa puerto 993 con TLS habilitado
- Genera siempre una contraseña de aplicación específica

## 📦 Datos Extraídos

Cada pago incluye:

```json
{
  "numeroReferencia": "2024041910283004347801449",
  "telefonoOrigen": "0",
  "clienteOrigen": "NOMBRE_CLIENTE",
  "entidadOrigen": "Banco BAC San José",
  "monto": 96900,
  "motivo": "CODIGO-POS-001",
  "fechaHora": "2024-04-19T09:54:00"
}
```

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `numeroReferencia` | string | Número único de referencia BCR |
| `telefonoOrigen` | string | Teléfono del remitente |
| `clienteOrigen` | string | Nombre del cliente que hizo el pago |
| `entidadOrigen` | string | Banco de origen |
| `monto` | number | Monto en colones (sin formato) |
| `motivo` | string | Descripción/motivo del pago |
| `fechaHora` | string | Fecha y hora en formato ISO 8601 |

## 🎮 Uso

### Opción 1: Servidor con Monitor (Recomendado)

Inicia el servidor API y el monitor en terminales separadas:

**Terminal 1 - API REST:**
```bash
npm start
```

**Terminal 2 - Monitor automático:**
```bash
npm run monitor
```

### Opción 2: Sincronización manual

Para sincronizar una sola vez:

```bash
npm run sync
```

## 📡 API REST

### Base URL
```
http://localhost:3000
```

### Endpoints

#### 1. Health Check

```http
GET /health
```

**Respuesta:**
```json
{
  "status": "ok",
  "timestamp": "2024-04-19T10:30:00.000Z",
  "service": "BCR SINPE Payment Verifier"
}
```

---

#### 2. Obtener todos los pagos

```http
GET /payments
```

**Respuesta:**
```json
{
  "success": true,
  "count": 78,
  "data": [...]
}
```

---

#### 3. Buscar por número de referencia

```http
GET /payments/reference/:reference
```

**Ejemplo:**
```bash
curl http://localhost:3000/payments/reference/2024041910283004347801449
```

**Respuesta:**
```json
{
  "success": true,
  "data": {
    "numeroReferencia": "2024041910283004347801449",
    "clienteOrigen": "NOMBRE_CLIENTE",
    "monto": 96900,
    ...
  }
}
```

---

#### 4. Buscar por código/motivo

```http
GET /payments/search?code=CODIGO-UNICO
```

**Ejemplo:**
```bash
curl "http://localhost:3000/payments/search?code=PEDIDO-123"
```

**Respuesta:**
```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "numeroReferencia": "...",
      "motivo": "PEDIDO-123",
      "monto": 5000,
      ...
    }
  ]
}
```

---

#### 5. Pagos recientes

```http
GET /payments/recent?minutes=10
```

**Parámetros:**
- `minutes` (opcional): Últimos X minutos (default: 5)

**Ejemplo:**
```bash
curl "http://localhost:3000/payments/recent?minutes=30"
```

---

#### 6. Validar pago (Endpoint principal para POS) ⭐

```http
POST /payments/validate
Content-Type: application/json

{
  "code": "CODIGO-UNICO",
  "monto": 5000,
  "minutes": 10
}
```

**Parámetros:**
- `code` (requerido): Código único que el cliente debe incluir en el motivo
- `monto` (opcional): Monto esperado para validar
- `minutes` (opcional): Ventana de tiempo en minutos (default: 10)

**Respuesta exitosa:**
```json
{
  "success": true,
  "validated": true,
  "payment": {
    "numeroReferencia": "2024041910283004347801449",
    "clienteOrigen": "NOMBRE_CLIENTE",
    "entidadOrigen": "Banco BAC San José",
    "monto": 5000,
    "motivo": "CODIGO-UNICO",
    "fechaHora": "2024-04-19T09:54:00"
  }
}
```

**Respuesta sin coincidencias:**
```json
{
  "success": false,
  "validated": false,
  "message": "No se encontró un pago que coincida con los criterios"
}
```

## 🏪 Integración con Sistemas POS

### Flujo de validación de pagos

```
1. Sistema POS genera código único
   └─► Ejemplo: "VENTA-20240419-001"

2. Cliente realiza SINPE Móvil
   └─► En "Motivo" incluye: "VENTA-20240419-001"

3. Sistema POS consulta API
   └─► POST /payments/validate
       { "code": "VENTA-20240419-001", "monto": 5000 }

4. API verifica y responde
   └─► validated: true/false
```

### Ejemplo de integración (Node.js)

```javascript
async function validarPago(codigoUnico, montoEsperado) {
  const response = await fetch('http://localhost:3000/payments/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: codigoUnico,
      monto: montoEsperado,
      minutes: 10
    })
  });

  const result = await response.json();

  if (result.validated) {
    console.log('✅ Pago confirmado:', result.payment);
    // Continuar con el proceso de venta
  } else {
    console.log('❌ Pago no encontrado');
    // Solicitar al cliente que intente de nuevo
  }
}
```

### Ejemplo con Python

```python
import requests

def validar_pago(codigo_unico, monto_esperado):
    response = requests.post('http://localhost:3000/payments/validate', json={
        'code': codigo_unico,
        'monto': monto_esperado,
        'minutes': 10
    })

    result = response.json()

    if result['validated']:
        print(f"✅ Pago confirmado: {result['payment']}")
    else:
        print("❌ Pago no encontrado")
```

### Ejemplo con cURL

```bash
curl -X POST http://localhost:3000/payments/validate \
  -H "Content-Type: application/json" \
  -d '{
    "code": "VENTA-20240419-001",
    "monto": 5000,
    "minutes": 10
  }'
```

## 🔐 Mejores Prácticas

### Generación de códigos únicos

El sistema POS o de ventas debe generar códigos únicos para cada transacción. Ejemplos:

```javascript
// Opción 1: Timestamp + ID de venta
const codigo = `VENTA-${Date.now()}-${ventaId}`;

// Opción 2: UUID corto
const codigo = `PAY-${uuidv4().substring(0, 8).toUpperCase()}`;

// Opción 3: Prefijo + fecha + contador
const codigo = `POS-${YYYYMMDD}-${contador}`;
```

### Instrucciones para el cliente

Al mostrar el monto a pagar, incluir instrucciones claras:

```
═══════════════════════════════════════
  PAGAR CON SINPE MÓVIL
═══════════════════════════════════════

  Monto a pagar: ₡5,000.00

  Teléfono: 8888-8888

  ⚠️ IMPORTANTE:
  En el campo "Motivo" incluir:

  VENTA-20240419-001

  Este código es necesario para
  confirmar su pago automáticamente.
═══════════════════════════════════════
```

### Validación asíncrona

Para mejor experiencia de usuario, implementar polling:

```javascript
async function esperarConfirmacionPago(codigo, monto, intentosMaximos = 60) {
  for (let intento = 1; intento <= intentosMaximos; intento++) {
    const resultado = await validarPago(codigo, monto);

    if (resultado.validated) {
      return resultado.payment;
    }

    // Esperar 5 segundos antes del siguiente intento
    await new Promise(resolve => setTimeout(resolve, 5000));

    console.log(`Intento ${intento}/${intentosMaximos} - Esperando confirmación...`);
  }

  throw new Error('Tiempo de espera agotado');
}
```

## 🛠️ Configuración Avanzada

### Cambiar intervalo del monitor

Edita `monitor.js` y cambia la constante:

```javascript
const INTERVAL_SECONDS = 15; // Cambiar a los segundos deseados
```

### Configurar puerto del servidor

En el archivo `.env`:

```env
PORT=8080
```

### Habilitar HTTPS

Para producción, se recomienda usar un proxy inverso como Nginx:

```nginx
server {
    listen 443 ssl;
    server_name api.tudominio.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 📊 Monitoreo y Logs

### Ver logs del monitor

```bash
npm run monitor > logs/monitor.log 2>&1
```

### Ver logs del servidor

```bash
npm start > logs/server.log 2>&1
```

## 🔒 Seguridad

### ⚠️ Regla de Oro: Contraseñas de Aplicación

> 🔐 **NUNCA uses la contraseña principal de tu correo. SIEMPRE genera y usa contraseñas de aplicación.**

**¿Por qué es crítico?**
- 🛡️ Si se compromete, solo afecta esta aplicación (no toda tu cuenta)
- 🔄 Puedes revocarla instantáneamente sin cambiar tu contraseña principal
- 🔒 No expones tus credenciales de acceso principal
- ✅ Cumple con estándares de seguridad empresarial
- 📋 Requerido por Gmail, Outlook y la mayoría de proveedores modernos
- 🎯 Permite trazabilidad (sabes qué aplicación accede a qué)

### Otras Recomendaciones de Seguridad

- ✅ Mantener `.env` fuera del control de versiones (ya está en `.gitignore`)
- ✅ Usar cuenta de correo dedicada solo para recibir comprobantes BCR
- ✅ Usar HTTPS en producción con certificado SSL válido
- ✅ Implementar rate limiting en la API para prevenir abuso
- ✅ Validar siempre el monto además del código único
- ✅ Establecer ventanas de tiempo cortas (5-15 minutos máximo)
- ✅ Monitorear logs regularmente para detectar anomalías
- ✅ Restringir acceso a la API solo a IPs conocidas en producción

### Ejemplo de rate limiting con Express

```javascript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 60 // máximo 60 requests por minuto
});

app.use('/payments/', limiter);
```

## 🐛 Solución de Problemas

### Error de conexión IMAP

**Síntoma:** `Error de conexión IMAP`

**Solución:**
1. **Verifica que estés usando una CONTRASEÑA DE APLICACIÓN** (no tu contraseña principal)
2. Confirma que las credenciales en `.env` sean correctas
3. Verifica que IMAP esté habilitado en tu proveedor de correo
4. Revisa que el host y puerto sean correctos para tu proveedor
5. Algunos proveedores requieren habilitar "Acceso IMAP" o "Aplicaciones menos seguras"
6. Verifica tu conexión a internet y que no haya firewall bloqueando el puerto 993

### No se encuentran emails

**Síntoma:** `No se encontraron emails de SINPE móvil`

**Solución:**
- Verifica que los emails estén en la carpeta configurada (INBOX)
- Confirma que los emails sean de `mensajero@bancobcr.com`
- Revisa que el asunto sea exactamente: "SINPEMOVIL - Notificación de transacción realizada"

### Pagos no se validan

**Síntoma:** `validated: false` en `/payments/validate`

**Solución:**
- Verifica que el código esté exactamente en el campo "Motivo" del SINPE
- Aumenta la ventana de tiempo (`minutes` parameter)
- Verifica que el monitor esté corriendo (`npm run monitor`)
- Confirma que el monto coincida exactamente

### Puerto en uso

**Síntoma:** `Error: listen EADDRINUSE`

**Solución:**
```bash
# Cambiar el puerto en .env
PORT=3001
```

## 👨‍💻 Autor

Creado con ❤️ por **Ing. Daber Blanco M.**

Este sistema es **completamente gratuito y open source** para su libre uso. Fue desarrollado con la visión de democratizar el acceso a la tecnología y facilitar la vida de comercios, emprendedores y desarrolladores en Costa Rica.

### 🌟 Filosofía del Proyecto

- **🆓 Libre y Gratuito**: Sin restricciones, sin costos ocultos
- **🌎 Código Abierto**: Transparente, auditable y mejorable por la comunidad
- **🚀 Innovación Accesible**: Democratizando herramientas empresariales
- **🤝 Comunidad Primero**: Construido para ayudar, compartir y crecer juntos

Si este proyecto te ayudó, considera:
- ⭐ Darle una estrella en GitHub
- 🐛 Reportar bugs y sugerir mejoras
- 🔧 Contribuir con código
- 📢 Compartirlo con otros que puedan necesitarlo

## 📝 Licencia

MIT

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📧 Soporte

Para preguntas o soporte, abre un issue en el repositorio.

---

**Nota Importante:** Este sistema es para uso interno y validación de pagos recibidos. La lógica de generación de códigos únicos y la integración específica con tu sistema POS debe ser implementada por tu equipo de desarrollo según tus necesidades específicas.
