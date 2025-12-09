// servidor-express.js
const express = require('express');
const Joi = require('joi');
const fs = require('fs');
const path = require('path');

// Crear aplicación Express
const app = express();

// Middleware para parsing JSON
app.use(express.json());

// Configurar archivo de log
const LOG_FILE = path.join(__dirname, 'api-logs.txt');

// Función para logging
function logger(tipo, mensaje, datos = null) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] [${tipo}] ${mensaje}${datos ? ' - ' + JSON.stringify(datos) : ''}\n`;
  
  // Escribir en archivo
  fs.appendFileSync(LOG_FILE, logEntry);
  
  // También mostrar en consola
  console.log(logEntry.trim());
}

// Middleware de logging para todas las peticiones
app.use((req, res, next) => {
  logger('REQUEST', `${req.method} ${req.url}`, {
    query: req.query,
    body: req.body
  });
  next();
});

// Base de datos simulada
let tareas = [
  { 
    id: 1, 
    titulo: 'Aprender Express', 
    descripcion: 'Completar tutorial', 
    completada: false,
    prioridad: 'alta',
    categoria: 'desarrollo',
    fechaCreacion: new Date('2024-01-01').toISOString()
  },
  { 
    id: 2, 
    titulo: 'Crear API', 
    descripcion: 'Implementar endpoints REST', 
    completada: true,
    prioridad: 'media',
    categoria: 'desarrollo',
    fechaCreacion: new Date('2024-01-02').toISOString()
  },
  { 
    id: 3, 
    titulo: 'Testing', 
    descripcion: 'Probar con Postman', 
    completada: false,
    prioridad: 'baja',
    categoria: 'qa',
    fechaCreacion: new Date('2024-01-03').toISOString()
  },
  { 
    id: 4, 
    titulo: 'Documentación', 
    descripcion: 'Escribir documentación API', 
    completada: false,
    prioridad: 'alta',
    categoria: 'documentacion',
    fechaCreacion: new Date('2024-01-04').toISOString()
  }
];

let siguienteId = 5;

// Esquemas de validación con Joi
const tareaSchema = Joi.object({
  titulo: Joi.string().min(3).max(100).required()
    .messages({
      'string.base': 'El título debe ser texto',
      'string.empty': 'El título es requerido',
      'string.min': 'El título debe tener al menos 3 caracteres',
      'string.max': 'El título no puede exceder 100 caracteres',
      'any.required': 'El título es obligatorio'
    }),
  descripcion: Joi.string().allow('').max(500)
    .messages({
      'string.base': 'La descripción debe ser texto',
      'string.max': 'La descripción no puede exceder 500 caracteres'
    }),
  completada: Joi.boolean()
    .messages({
      'boolean.base': 'El estado de completada debe ser verdadero o falso'
    }),
  prioridad: Joi.string().valid('baja', 'media', 'alta')
    .messages({
      'any.only': 'La prioridad debe ser: baja, media o alta'
    }),
  categoria: Joi.string().max(50)
    .messages({
      'string.base': 'La categoría debe ser texto',
      'string.max': 'La categoría no puede exceder 50 caracteres'
    })
});

const tareaUpdateSchema = Joi.object({
  titulo: Joi.string().min(3).max(100),
  descripcion: Joi.string().allow('').max(500),
  completada: Joi.boolean(),
  prioridad: Joi.string().valid('baja', 'media', 'alta'),
  categoria: Joi.string().max(50)
}).min(1);

// Funciones helper
function encontrarTarea(id) {
  return tareas.find(t => t.id === parseInt(id));
}

function validarTarea(datos, esquema = tareaSchema) {
  const { error } = esquema.validate(datos, { abortEarly: false });
  
  if (error) {
    return error.details.map(d => d.message);
  }
  
  return [];
}

// Función para convertir a CSV
function convertirACSV(datos) {
  if (datos.length === 0) return '';
  
  // Obtener headers
  const headers = Object.keys(datos[0]);
  const csvHeaders = headers.join(',');
  
  // Convertir filas
  const csvRows = datos.map(obj => {
    return headers.map(header => {
      const value = obj[header];
      // Escapar valores que contienen comas o comillas
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(',');
  });
  
  return [csvHeaders, ...csvRows].join('\n');
}

// RUTAS DE LA API

// GET / - Información de la API
app.get('/', (req, res) => {
  res.json({
    mensaje: 'API de Gestión de Tareas con Express.js - Versión Extendida',
    version: '2.0.0',
    endpoints: {
      'GET /': 'Esta información',
      'GET /tareas': 'Listar tareas (filtros: completada, prioridad, categoria, q, ordenar)',
      'GET /tareas/:id': 'Obtener tarea específica',
      'POST /tareas': 'Crear nueva tarea',
      'PUT /tareas/:id': 'Actualizar tarea completa',
      'PATCH /tareas/:id': 'Actualizar tarea parcial',
      'DELETE /tareas/:id': 'Eliminar tarea',
      'GET /estadisticas': 'Obtener estadísticas de tareas',
      'GET /estadisticas/por-estado': 'Conteo de tareas por estado',
      'GET /estadisticas/por-prioridad': 'Conteo de tareas por prioridad',
      'GET /estadisticas/por-categoria': 'Conteo de tareas por categoría',
      'GET /busqueda/avanzada': 'Búsqueda avanzada con múltiples criterios',
      'GET /exportar/csv': 'Exportar tareas a formato CSV'
    },
    ejemplos: {
      crear: 'POST /tareas con body: {"titulo": "Mi tarea", "descripcion": "Descripción", "prioridad": "alta"}',
      filtrar: 'GET /tareas?completada=false&prioridad=alta',
      buscar: 'GET /tareas?q=express',
      busquedaAvanzada: 'GET /busqueda/avanzada?titulo=API&prioridad=alta&ordenar=prioridad&orden=desc'
    }
  });
});

// GET /tareas - Listar todas las tareas
app.get('/tareas', (req, res) => {
  let resultados = [...tareas];
  const { completada, prioridad, categoria, q, ordenar } = req.query;

  // Filtrar por estado
  if (completada !== undefined) {
    const filtroCompletada = completada === 'true';
    resultados = resultados.filter(t => t.completada === filtroCompletada);
  }

  // Filtrar por prioridad
  if (prioridad) {
    resultados = resultados.filter(t => t.prioridad === prioridad);
  }

  // Filtrar por categoría
  if (categoria) {
    resultados = resultados.filter(t => t.categoria === categoria);
  }

  // Buscar por texto
  if (q) {
    const termino = q.toLowerCase();
    resultados = resultados.filter(t =>
      t.titulo.toLowerCase().includes(termino) ||
      (t.descripcion && t.descripcion.toLowerCase().includes(termino))
    );
  }

  // Ordenar
  if (ordenar === 'titulo') {
    resultados.sort((a, b) => a.titulo.localeCompare(b.titulo));
  } else if (ordenar === 'fecha') {
    resultados.sort((a, b) => new Date(a.fechaCreacion) - new Date(b.fechaCreacion));
  } else if (ordenar === 'prioridad') {
    const prioridadOrden = { 'alta': 3, 'media': 2, 'baja': 1 };
    resultados.sort((a, b) => prioridadOrden[b.prioridad] - prioridadOrden[a.prioridad]);
  }

  logger('INFO', 'Tareas listadas', { total: resultados.length, filtros: req.query });

  res.json({
    total: resultados.length,
    tareas: resultados,
    filtros: req.query
  });
});

// GET /tareas/:id - Obtener tarea específica
app.get('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    logger('WARNING', 'Tarea no encontrada', { id: req.params.id });
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  logger('INFO', 'Tarea obtenida', { id: tarea.id });
  res.json(tarea);
});

// POST /tareas - Crear nueva tarea
app.post('/tareas', (req, res) => {
  const errores = validarTarea(req.body);

  if (errores.length > 0) {
    logger('ERROR', 'Validación fallida al crear tarea', { errores, body: req.body });
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: errores
    });
  }

  const nuevaTarea = {
    id: siguienteId++,
    titulo: req.body.titulo,
    descripcion: req.body.descripcion || '',
    completada: req.body.completada || false,
    prioridad: req.body.prioridad || 'media',
    categoria: req.body.categoria || 'general',
    fechaCreacion: new Date().toISOString()
  };

  tareas.push(nuevaTarea);
  logger('SUCCESS', 'Tarea creada', { tarea: nuevaTarea });

  res.status(201).json({
    mensaje: 'Tarea creada exitosamente',
    tarea: nuevaTarea
  });
});

// PUT /tareas/:id - Actualizar tarea completa
app.put('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    logger('WARNING', 'Tarea no encontrada para actualizar', { id: req.params.id });
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const errores = validarTarea(req.body);

  if (errores.length > 0) {
    logger('ERROR', 'Validación fallida al actualizar tarea', { errores, id: req.params.id });
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: errores
    });
  }

  // Actualización completa
  tarea.titulo = req.body.titulo;
  tarea.descripcion = req.body.descripcion || '';
  tarea.completada = req.body.completada || false;
  tarea.prioridad = req.body.prioridad || 'media';
  tarea.categoria = req.body.categoria || 'general';
  tarea.fechaActualizacion = new Date().toISOString();

  logger('SUCCESS', 'Tarea actualizada completamente', { id: tarea.id });

  res.json({
    mensaje: 'Tarea actualizada completamente',
    tarea
  });
});

// PATCH /tareas/:id - Actualizar tarea parcial
app.patch('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    logger('WARNING', 'Tarea no encontrada para actualización parcial', { id: req.params.id });
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const errores = validarTarea(req.body, tareaUpdateSchema);

  if (errores.length > 0) {
    logger('ERROR', 'Validación fallida en actualización parcial', { errores, id: req.params.id });
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: errores
    });
  }

  // Actualizar solo campos proporcionados
  if (req.body.titulo !== undefined) tarea.titulo = req.body.titulo;
  if (req.body.descripcion !== undefined) tarea.descripcion = req.body.descripcion;
  if (req.body.completada !== undefined) tarea.completada = req.body.completada;
  if (req.body.prioridad !== undefined) tarea.prioridad = req.body.prioridad;
  if (req.body.categoria !== undefined) tarea.categoria = req.body.categoria;

  tarea.fechaActualizacion = new Date().toISOString();

  logger('SUCCESS', 'Tarea actualizada parcialmente', { id: tarea.id });

  res.json({
    mensaje: 'Tarea actualizada parcialmente',
    tarea
  });
});

// DELETE /tareas/:id - Eliminar tarea
app.delete('/tareas/:id', (req, res) => {
  const indice = tareas.findIndex(t => t.id === parseInt(req.params.id));

  if (indice === -1) {
    logger('WARNING', 'Tarea no encontrada para eliminar', { id: req.params.id });
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const tareaEliminada = tareas.splice(indice, 1)[0];
  logger('SUCCESS', 'Tarea eliminada', { tarea: tareaEliminada });

  res.json({
    mensaje: 'Tarea eliminada exitosamente',
    tarea: tareaEliminada
  });
});

// ENDPOINTS DE ESTADÍSTICAS

// GET /estadisticas - Estadísticas generales
app.get('/estadisticas', (req, res) => {
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = total - completadas;
  
  const porPrioridad = {
    alta: tareas.filter(t => t.prioridad === 'alta').length,
    media: tareas.filter(t => t.prioridad === 'media').length,
    baja: tareas.filter(t => t.prioridad === 'baja').length
  };
  
  const categorias = {};
  tareas.forEach(t => {
    const cat = t.categoria || 'sin-categoria';
    categorias[cat] = (categorias[cat] || 0) + 1;
  });

  logger('INFO', 'Estadísticas generales consultadas');

  res.json({
    total,
    completadas,
    pendientes,
    porcentajeCompletado: total > 0 ? ((completadas / total) * 100).toFixed(2) + '%' : '0%',
    porPrioridad,
    porCategoria: categorias
  });
});

// GET /estadisticas/por-estado - Conteo de tareas por estado
app.get('/estadisticas/por-estado', (req, res) => {
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = tareas.filter(t => !t.completada).length;

  logger('INFO', 'Estadísticas por estado consultadas');

  res.json({
    completadas,
    pendientes,
    total: tareas.length,
    detalle: [
      {
        estado: 'completada',
        cantidad: completadas,
        porcentaje: tareas.length > 0 ? ((completadas / tareas.length) * 100).toFixed(2) + '%' : '0%'
      },
      {
        estado: 'pendiente',
        cantidad: pendientes,
        porcentaje: tareas.length > 0 ? ((pendientes / tareas.length) * 100).toFixed(2) + '%' : '0%'
      }
    ]
  });
});

// GET /estadisticas/por-prioridad - Conteo de tareas por prioridad
app.get('/estadisticas/por-prioridad', (req, res) => {
  const estadisticas = ['alta', 'media', 'baja'].map(prioridad => {
    const cantidad = tareas.filter(t => t.prioridad === prioridad).length;
    return {
      prioridad,
      cantidad,
      porcentaje: tareas.length > 0 ? ((cantidad / tareas.length) * 100).toFixed(2) + '%' : '0%'
    };
  });

  logger('INFO', 'Estadísticas por prioridad consultadas');

  res.json({
    total: tareas.length,
    porPrioridad: estadisticas
  });
});

// GET /estadisticas/por-categoria - Conteo de tareas por categoría
app.get('/estadisticas/por-categoria', (req, res) => {
  const categorias = {};
  
  tareas.forEach(t => {
    const cat = t.categoria || 'sin-categoria';
    categorias[cat] = (categorias[cat] || 0) + 1;
  });

  const estadisticas = Object.entries(categorias).map(([categoria, cantidad]) => ({
    categoria,
    cantidad,
    porcentaje: tareas.length > 0 ? ((cantidad / tareas.length) * 100).toFixed(2) + '%' : '0%'
  }));

  logger('INFO', 'Estadísticas por categoría consultadas');

  res.json({
    total: tareas.length,
    porCategoria: estadisticas
  });
});

// GET /busqueda/avanzada - Búsqueda avanzada con múltiples criterios
app.get('/busqueda/avanzada', (req, res) => {
  let resultados = [...tareas];
  const { titulo, descripcion, completada, prioridad, categoria, fechaDesde, fechaHasta, ordenar, orden } = req.query;

  // Filtrar por título
  if (titulo) {
    const termino = titulo.toLowerCase();
    resultados = resultados.filter(t => t.titulo.toLowerCase().includes(termino));
  }

  // Filtrar por descripción
  if (descripcion) {
    const termino = descripcion.toLowerCase();
    resultados = resultados.filter(t => 
      t.descripcion && t.descripcion.toLowerCase().includes(termino)
    );
  }

  // Filtrar por estado
  if (completada !== undefined) {
    const filtroCompletada = completada === 'true';
    resultados = resultados.filter(t => t.completada === filtroCompletada);
  }

  // Filtrar por prioridad
  if (prioridad) {
    const prioridades = prioridad.split(',');
    resultados = resultados.filter(t => prioridades.includes(t.prioridad));
  }

  // Filtrar por categoría
  if (categoria) {
    const categorias = categoria.split(',');
    resultados = resultados.filter(t => categorias.includes(t.categoria));
  }

  // Filtrar por rango de fechas
  if (fechaDesde) {
    const fecha = new Date(fechaDesde);
    resultados = resultados.filter(t => new Date(t.fechaCreacion) >= fecha);
  }

  if (fechaHasta) {
    const fecha = new Date(fechaHasta);
    resultados = resultados.filter(t => new Date(t.fechaCreacion) <= fecha);
  }

  // Ordenar resultados
  if (ordenar) {
    const direccion = orden === 'desc' ? -1 : 1;
    
    resultados.sort((a, b) => {
      if (ordenar === 'titulo') {
        return direccion * a.titulo.localeCompare(b.titulo);
      } else if (ordenar === 'fecha') {
        return direccion * (new Date(a.fechaCreacion) - new Date(b.fechaCreacion));
      } else if (ordenar === 'prioridad') {
        const prioridadOrden = { 'alta': 3, 'media': 2, 'baja': 1 };
        return direccion * (prioridadOrden[a.prioridad] - prioridadOrden[b.prioridad]);
      }
      return 0;
    });
  }

  logger('INFO', 'Búsqueda avanzada realizada', { criterios: req.query, resultados: resultados.length });

  res.json({
    total: resultados.length,
    criterios: req.query,
    tareas: resultados
  });
});

// GET /exportar/csv - Exportar tareas a formato CSV
app.get('/exportar/csv', (req, res) => {
  const { completada, prioridad, categoria } = req.query;
  let tareasExportar = [...tareas];

  // Aplicar filtros si se proporcionan
  if (completada !== undefined) {
    const filtroCompletada = completada === 'true';
    tareasExportar = tareasExportar.filter(t => t.completada === filtroCompletada);
  }

  if (prioridad) {
    tareasExportar = tareasExportar.filter(t => t.prioridad === prioridad);
  }

  if (categoria) {
    tareasExportar = tareasExportar.filter(t => t.categoria === categoria);
  }

  const csv = convertirACSV(tareasExportar);

  logger('INFO', 'Exportación CSV realizada', { tareas: tareasExportar.length });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=tareas_${Date.now()}.csv`);
  res.send(csv);
});

// Middleware de manejo de errores
app.use((error, req, res, next) => {
  logger('ERROR', 'Error en la aplicación', { error: error.message, stack: error.stack });

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  res.status(500).json({
    error: 'Error interno del servidor',
    mensaje: process.env.NODE_ENV === 'development' ? error.message : 'Algo salió mal'
  });
});

// Middleware 404
app.use((req, res) => {
  logger('WARNING', 'Ruta no encontrada', { metodo: req.method, ruta: req.url });

  res.status(404).json({
    error: 'Ruta no encontrada',
    metodo: req.method,
    ruta: req.url,
    sugerencias: [
      'GET / - Información de la API',
      'GET /tareas - Listar tareas',
      'POST /tareas - Crear tarea',
      'GET /estadisticas - Ver estadísticas',
      'GET /exportar/csv - Exportar a CSV'
    ]
  });
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger('SUCCESS', `API REST con Express.js ejecutándose en http://localhost:${PORT}`);
  console.log(`🚀 API REST con Express.js ejecutándose en http://localhost:${PORT}`);
  console.log(`📖 Documentación en http://localhost:${PORT}`);
  console.log(`📊 Estadísticas en http://localhost:${PORT}/estadisticas`);
  console.log(`🔍 Búsqueda avanzada en http://localhost:${PORT}/busqueda/avanzada`);
  console.log(`📥 Exportar CSV en http://localhost:${PORT}/exportar/csv`);
  console.log(`📝 Logs guardados en: ${LOG_FILE}`);
  console.log(`🧪 Prueba los endpoints con curl o Postman`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger('INFO', 'Servidor cerrándose...');
  console.log('\n👋 Cerrando servidor...');
  process.exit(0);
});