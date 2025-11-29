const axios = require('axios');
const { faker } = require('@faker-js/faker'); // Importamos la librería faker

const BASE_URL = 'http://localhost:3000';
const NUM_USERS = 15;
const NUM_ASSETS = 20; // 👈 Nueva constante
const NUM_MAINTENANCES = 20; // 👈 Nueva constante
const NUM_TRANSFERS = 20; // 👈 Nueva constante
// ...
const PASSWORD = '12345678';
const SEDE_ID = 1; // ID de sede a usar en las pruebas

let authToken = '';
let registeredUsers = [];
let createdAssetIds = [];

// --- Generación de Datos de Prueba (Usando Faker) ---

/**
 * Genera datos de usuario realistas.
 * @returns {{username: string, correo: string, nombreCompleto: string}}
 */
/**
 * Genera datos de usuario realistas.
 * @returns {{username: string, correo: string, nombreCompleto: string}}
 */
function generateUserData() {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const nombreCompleto = `${firstName} ${lastName}`;
    
    // ✅ CORRECCIÓN FINAL GARANTIZADA: 
    // Usamos el email generado y tomamos la parte antes del @ como username.
    // Esto es robusto cuando .userName() falla inesperadamente.
    const correo = faker.internet.email({ firstName, lastName, provider: 'uesvalle.edu.co' }).toLowerCase();
    const username = correo.split('@')[0];
    
    return { username, correo, nombreCompleto };
}

/**
 * Genera un cuerpo para la petición de registro.
 * @param {boolean} forceAdmin Si es true, fuerza el rol a ADMIN.
 * @returns {object}
 */
function getRegisterBody(forceAdmin = false) {
    const { username, correo, nombreCompleto } = generateUserData();
    return {
        username: username,
        nombre: nombreCompleto,
        correo: correo,
        contrasena: PASSWORD,
        // ✅ CAMBIO CLAVE: Usar ADMIN si se fuerza, sino usar un rol aleatorio
        rol: forceAdmin ? "ADMIN" : faker.helpers.arrayElement(["TECNICO"]), 
        sede_id: SEDE_ID,
        celular: faker.phone.number('300########')
    };
}

/**
 * Genera un cuerpo para la petición de CrearActivo con datos realistas.
 * @param {number} index Índice para asegurar alguna variación.
 * @returns {object}
 */
function getCreateAssetBody(index) {
    const assetTypes = ["COMPUTADOR", "MONITOR", "IMPRESORA", "BIOMETRICO", "ROUTER", "SWITCH", "PORTATIL"];
    const manufacturers = ["HP", "Dell", "Lenovo", "Cisco", "Hikvision", "Samsung"];
    const condition = faker.helpers.arrayElement(["BUENO", "REGULAR", "MALO"]);
    
    // Usamos un usuario registrado (circular) para simular asignación
    const assignedUser = registeredUsers[index % registeredUsers.length].username;

    return {
        serial: faker.string.alphanumeric(15).toUpperCase(), // Serial alfanumérico único
        placa: `PLA-${faker.number.int({ min: 10000, max: 99999 })}`, // Placa numérica simulada
        tipo: assetTypes[index % assetTypes.length],
        marca: faker.helpers.arrayElement(manufacturers),
        modelo: faker.commerce.productAdjective() + ' ' + faker.commerce.productName(),
        sede_id: SEDE_ID,
        usuario_sysman_nombre: assignedUser, // Un usuario registrado para Sysman
        usuario_uso_nombre: faker.person.fullName(), // Nombre de la persona que lo usa
        estado: condition,
        proceso: condition === "MALO" ? "En mantenimiento" : "Asignado a oficina",
        // Fecha de instalación reciente, pero en el pasado
        fecha_instalacion: faker.date.past({ years: 1, refDate: '2025-01-01' }).toISOString() 
    };
}

// Cuerpo de la petición para CrearPlanificacionAnual para el año 2025
function getPlanificacionAnualBody() {
    const assetTypes = ["ACCESS POINT", "BIOMETRICO", "CAMARA", "CELULAR", "COMPUTADOR", "DISCO EXTERNO", "PATCHPANEL", "DVR", "ESCANER", "IMPRESORA", "IPAD", "MONITOR", "PLANTA TELEFONICA", "PORTATIL", "RACK", "ROUTER", "SERVIDOR", "SWITCH", "TABLET", "TELEFONO", "TELEVISOR", "TODO EN UNO", "UPS", "XVR", "VIDEO BEAM"];
    const planificacion = [];
    for (let mes = 1; mes <= 12; mes++) {
        planificacion.push({
            mes: mes,
            cuotas: assetTypes.map(tipo => {
                let planificado = 0;
                // Planificamos algo de forma semi-aleatoria para los meses iniciales
                if (mes <= 3) {
                     planificado = faker.number.int({ min: 0, max: 5 });
                }
                if (tipo === "COMPUTADOR" && mes === 1) planificado = 10;
                
                return { tipo: tipo, planificado: planificado };
            })
        });
    }
    return { ano: 2025, planificacion };
}

// --- Peticiones a la API ---

/**
 * Función genérica para manejar peticiones POST con autenticación.
 * @param {string} path Ruta del endpoint (ej: '/activos').
 * @param {object} body Cuerpo de la petición.
 * @returns {Promise<object>} Datos de respuesta.
 */
async function postRequest(path, body) {
    const url = `${BASE_URL}${path}`;
    const headers = authToken ? { 'Cookie': `token=${authToken}` } : {};

    try {
        const response = await axios.post(url, body, { headers });
        console.log(`✅ POST ${path}: Éxito. Status: ${response.status}`);
        return response.data;
    } catch (error) {
        console.error(`❌ POST ${path}: Error. Status: ${error.response ? error.response.status : 'N/A'}. Mensaje: ${error.message}`);
        // console.error("Detalles del error:", error.response ? error.response.data : error.response.data);
        throw error;
    }
}

/**
 * 1. Registrar 15 usuarios.
 */
async function registerUsers() {
    console.log("--- 1. Registrando 15 usuarios (con datos reales simulados) ---");
    for (let i = 0; i < NUM_USERS; i++) {
        // Forzamos el rol ADMIN solo para el primer usuario (i === 0)
        const forceAdmin = (i === 0); 
        const userData = getRegisterBody(forceAdmin); // Pasamos el parámetro
        
        try {
            await postRequest('/auth/register', userData);
            registeredUsers.push({
                id: i + 1, 
                username: userData.username,
                contrasena: userData.contrasena,
                rol: userData.rol // Guardamos el rol para referencia
            });
            console.log(`   - Usuario ${userData.username} registrado. (Rol: ${userData.rol})`);
        } catch (error) {
            // ... (el manejo de errores sigue igual)
            registeredUsers.push({
                id: i + 1,
                username: userData.username,
                contrasena: userData.contrasena,
                rol: userData.rol // Aseguramos que el rol esté aquí si el registro falló por duplicidad
            });
            console.warn(`Advertencia: Falló registro de usuario ${userData.username}. Podría ya existir. Continuando...`);
        }
    }
}

/**
 * 2. Loguear con uno de los usuarios para obtener el token (cookie).
 */
async function loginUser() {
    console.log("\n--- 2. Logueando usuario para obtener token ---");
    if (registeredUsers.length === 0) {
        throw new Error("No hay usuarios registrados para loguearse.");
    }

    // Usaremos el primer usuario registrado
    const userToLogin = registeredUsers[0];
    const loginBody = {
        username: userToLogin.username,
        contrasena: userToLogin.contrasena
    };
    
    console.log(`   - Intentando loguear con usuario: ${userToLogin.username}`);

    try {
        const response = await axios.post(`${BASE_URL}/auth/login`, loginBody);
        
        // El token se envía en la cookie, debemos parsearla.
        const setCookieHeader = response.headers['set-cookie'];
        if (setCookieHeader) {
            const cookie = setCookieHeader.find(c => c.startsWith('token='));
            if (cookie) {
                authToken = cookie.split(';')[0].split('token=')[1];
                console.log(`✅ Logueo exitoso. Token obtenido: ${authToken ? 'Sí' : 'No'}.`);
                return;
            }
        }
        throw new Error("No se pudo encontrar el token en la cookie de la respuesta.");

    } catch (error) {
        console.error(`❌ Logueo fallido: ${error.message}`);
        throw error;
    }
}

/**
 * 3. Crear PlanificacionAnual.
 */
async function createPlanificacionAnual() {
    console.log("\n--- 3. Creando Planificación Anual (2025) ---");
    await postRequest('/planificacion', getPlanificacionAnualBody());
}

/**
 * 4. Crear 10 Activos.
 */
async function createAssets() {
    console.log(`\n--- 4. Creando ${NUM_ASSETS} Activos (con datos reales simulados) ---`);
    for (let i = 0; i < NUM_ASSETS; i++) {
        const assetBody = getCreateAssetBody(i);
        try {
            const data = await postRequest('/activos', assetBody);
            // Asume que la respuesta devuelve el ID del activo creado.
            // Si no lo devuelve, usa el ID basado en el índice.
            const newAssetId = data.id || (i + 1); 
            createdAssetIds.push(newAssetId);
            console.log(`   - Activo [${assetBody.tipo}] creado con ID: ${newAssetId}`);
        } catch (e) {
            console.error(`   - Falló la creación del Activo ${i + 1}.`);
        }
    }
}

/**
 * 5. Crear Mantenimientos (depende de Activos y Usuarios).
 */
async function createMantenimientos() {
    console.log(`\n--- 5. Creando ${NUM_MAINTENANCES} Mantenimientos ---`);
    if (createdAssetIds.length < NUM_MAINTENANCES) { // 👈 Comprobación ajustada
        console.log(`   - Menos de ${NUM_MAINTENANCES} activos creados. Saltando o ajustando mantenimientos.`);
        // Aseguramos que el bucle no intente acceder a un índice inexistente.
        const limit = Math.min(createdAssetIds.length, NUM_MAINTENANCES); 
        console.log(`   - Creando solo ${limit} mantenimientos.`);
    }
    
    // Crear un mantenimiento para los primeros 5 activos
    for (let i = 0; i < Math.min(createdAssetIds.length, NUM_MAINTENANCES); i++) {
        const activo_id = createdAssetIds[i];
        // Seleccionamos IDs de usuarios registrados para los roles (evitando el índice 0 para el logueado si es posible)
        const tecnico_id = registeredUsers[(i + 1) % registeredUsers.length].id; 
        const hardware_id = registeredUsers[(i + 2) % registeredUsers.length].id;
        const software_id = registeredUsers[(i + 3) % registeredUsers.length].id;
        
        const isPreventive = faker.datatype.boolean();

        const mantenimientoBody = {
            activo_id: activo_id,
            fecha_realizado: faker.date.recent({ days: 30, refDate: '2025-06-01' }).toISOString(),
            tipo: isPreventive ? "preventivo" : "correctivo",
            tecnico_id: tecnico_id,
            encargado_harware_id: hardware_id,
            encargado_software_id: software_id,
            observacion_hardware: isPreventive ? "Limpieza y revisión general de componentes." : "Sustitución de disco duro y limpieza de ventiladores.",
            observacion_software: isPreventive ? "Verificación de licencias y actualizaciones de seguridad." : "Reinstalación del sistema operativo."
        };

        try {
            await postRequest('/mantenimientos', mantenimientoBody);
            console.log(`   - Mantenimiento (${mantenimientoBody.tipo}) creado para Activo ${activo_id}.`);
        } catch (e) {
            console.error(`   - Falló la creación del Mantenimiento para Activo ${activo_id}.`);
        }
    }
}

/**
 * 6. Crear Traslados (depende de Activos y Usuarios).
 */
async function createTraslados() {
    console.log(`\n--- 6. Creando ${NUM_TRANSFERS} Traslados ---`);
    if (createdAssetIds.length < NUM_TRANSFERS) { // 👈 Comprobación ajustada
        console.log(`   - Menos de ${NUM_TRANSFERS} activos creados. Saltando o ajustando traslados.`);
        const limit = Math.min(createdAssetIds.length, NUM_TRANSFERS);
        console.log(`   - Creando solo ${limit} traslados.`);
    }
    
    // Crear un traslado para los primeros 3 activos
    for (let i = 0; i < Math.min(createdAssetIds.length, NUM_TRANSFERS); i++) {
        const activo_id = createdAssetIds[i];
        const solicitado_por_id = registeredUsers[i % registeredUsers.length].id;
        const newSedeId = (SEDE_ID === 1) ? 2 : 1; // Intentar cambiar a sede 2 o viceversa

        const trasladoBody = {
            fecha: faker.date.past({ years: 1, refDate: '2025-01-01' }).toISOString(),
            motivo: faker.helpers.arrayElement(["Cambio de área por inventario.", "Asignación a nuevo empleado.", "Reorganización de equipos en el piso 3."]),
            activo_id: activo_id,
            sede_destino_id: newSedeId, 
            usuario_uso_destino: faker.person.fullName(),
            usuario_sysman_destino: faker.person.fullName(),
            solicitado_por_id: solicitado_por_id
        };

        try {
            await postRequest('/traslados', trasladoBody);
            console.log(`   - Traslado de Activo ${activo_id} a Sede ${newSedeId} creado.`);
        } catch (e) {
            console.error(`   - Falló la creación del Traslado para Activo ${activo_id}.`);
        }
    }
}

// --- Ejecución Principal ---

async function runSeeder() {
    try {
        await registerUsers();

        if (registeredUsers.length > 0) {
            await loginUser();
        } else {
            console.error("No se pudo obtener data de usuarios para el logueo. Deteniendo script.");
            return;
        }

        if (!authToken) {
            console.error("Fallo al obtener el token de autenticación. Deteniendo script.");
            return;
        }

        await createPlanificacionAnual();
        await createAssets();
        await createMantenimientos();
        await createTraslados();

        console.log("\n====================================");
        console.log("🎉 Script de poblamiento completado. 🎉");
        console.log("====================================");

    } catch (error) {
        console.error("\n--- El Script de poblamiento falló en un paso crítico ---");
        console.error(error); // Descomenta para ver el error completo
    }
}

runSeeder();