/* NÚCLEO IAgente: esquema de datos, roles, permisos y alcance.
 * El mismo archivo corre en el navegador (modo demo) y en Apps Script (Nucleo.gs).
 * Se edita SOLO aquí; luego: node herramientas/sincronizar-nucleo.js
 */
var NUCLEO = (function () {
  'use strict';

  var ROLES = ['alumno', 'profesor', 'coordinador', 'admin', 'master', 'root'];
  var RANGO = { alumno: 1, profesor: 2, coordinador: 3, admin: 4, master: 5, root: 6 };

  // ---------- Esquema ----------
  // f(nombre, tipo, extra). extra: req, op (lista), ref (tabla), escribe (rol mínimo),
  // oculto (roles que no lo ven), propio (editable en el propio perfil), auto (lo pone el sistema)
  function f(n, t, extra) {
    var c = { n: n, t: t || 'texto' };
    if (extra) Object.keys(extra).forEach(function (k) { c[k] = extra[k]; });
    return c;
  }
  var ref = function (n, tabla, extra) {
    var e = { ref: tabla };
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return f(n, 'ref', e);
  };
  var lista = function (n, op, extra) {
    var e = { op: op };
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return f(n, 'lista', e);
  };
  var PLATAFORMAS = ['meet', 'zoom', 'teams', 'otra'];

  var ESQUEMA = {
    // Academia
    rutas: { grupo: 'academia', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), f('descripcion', 'largo'), f('color', 'color'), f('imagen_url', 'url'),
      ref('coordinador_id', 'personas', { escribe: 'admin' }), f('publica', 'bool', { escribe: 'admin' }), f('orden', 'numero')] },
    modulos: { grupo: 'academia', titulo: 'titulo', campos: [
      ref('ruta_id', 'rutas', { req: true }), f('titulo', 'texto', { req: true }), f('descripcion', 'largo'), f('orden', 'numero')] },
    cohortes: { grupo: 'academia', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), ref('ruta_id', 'rutas', { req: true }), ref('modulo_id', 'modulos'),
      ref('profesor_id', 'personas'), f('inicio', 'fecha'), f('fin', 'fecha'), f('dia'), f('hora', 'hora'),
      f('cupo', 'numero'), lista('estado', ['borrador', 'abierta', 'en_curso', 'cerrada']), f('publica', 'bool')] },
    clases: { grupo: 'academia', titulo: 'titulo', campos: [
      ref('cohorte_id', 'cohortes', { req: true }), f('numero', 'numero'), f('titulo', 'texto', { req: true }),
      f('contenido', 'largo'), f('fecha', 'fecha'), f('hora', 'hora'), f('duracion_min', 'numero'),
      lista('plataforma', PLATAFORMAS), f('enlace', 'url'), f('video_url', 'url'), f('material_url', 'url'), f('publicada', 'bool')] },
    grupos: { grupo: 'academia', titulo: 'nombre', campos: [
      ref('cohorte_id', 'cohortes', { req: true }), f('nombre', 'texto', { req: true })] },
    grupo_miembros: { grupo: 'academia', titulo: 'id', unico: ['grupo_id', 'persona_id'], campos: [
      ref('grupo_id', 'grupos', { req: true }), ref('persona_id', 'personas', { req: true })] },
    salas: { grupo: 'academia', titulo: 'nombre', campos: [
      ref('cohorte_id', 'cohortes', { req: true }), ref('grupo_id', 'grupos'), f('nombre', 'texto', { req: true }),
      lista('plataforma', PLATAFORMAS), f('enlace', 'url')] },
    tareas: { grupo: 'academia', titulo: 'titulo', campos: [
      ref('cohorte_id', 'cohortes', { req: true }), ref('clase_id', 'clases'),
      lista('tipo', ['tarea', 'miniproyecto', 'grupal']), f('titulo', 'texto', { req: true }),
      f('instrucciones', 'largo'), f('vence', 'fecha')] },
    entregas: { grupo: 'academia', titulo: 'id', campos: [
      ref('tarea_id', 'tareas', { req: true }), ref('persona_id', 'personas'), ref('grupo_id', 'grupos'),
      f('url', 'url'), f('texto', 'largo'),
      lista('estado', ['entregada', 'revisada', 'por_corregir'], { escribe: 'profesor' }),
      f('nota', 'texto', { escribe: 'profesor' }), f('comentario', 'largo', { escribe: 'profesor' })] },
    asistencia: { grupo: 'academia', titulo: 'id', unico: ['clase_id', 'persona_id'], campos: [
      ref('clase_id', 'clases', { req: true }), ref('persona_id', 'personas', { req: true }),
      lista('estado', ['presente', 'ausente', 'justificado'])] },
    recursos: { grupo: 'academia', titulo: 'titulo', campos: [
      f('titulo', 'texto', { req: true }), ref('ruta_id', 'rutas'), ref('cohorte_id', 'cohortes'),
      lista('tipo', ['drive', 'video', 'documento', 'gem', 'enlace']), f('url', 'url')] },

    // Personas
    personas: { grupo: 'personas', titulo: 'nombre', unico: ['correo'], campos: [
      f('nombre', 'texto', { req: true, propio: true }), f('correo', 'correo', { req: true }),
      lista('rol', ROLES, { req: true, escribe: 'coordinador' }), lista('estado', ['activa', 'inactiva'], { escribe: 'coordinador' }),
      f('whatsapp', 'texto', { propio: true }), f('telefono', 'texto', { propio: true }), f('telegram_id', 'texto', { propio: true }),
      f('comuna', 'texto', { propio: true }), f('oficio', 'texto', { propio: true }), f('intereses', 'texto', { propio: true }),
      f('foto_url', 'url', { propio: true }), f('notif_correo', 'bool', { propio: true }),
      f('consent_datos', 'bool', { propio: true }), f('consent_grabacion', 'bool', { propio: true }), f('consent_red', 'bool', { propio: true }),
      f('creado_por', 'texto', { auto: true, oculto: ['alumno', 'profesor'] })] },
    matriculas: { grupo: 'personas', titulo: 'id', unico: ['persona_id', 'cohorte_id'], campos: [
      ref('persona_id', 'personas', { req: true }), ref('cohorte_id', 'cohortes', { req: true }),
      lista('estado', ['pendiente', 'activa', 'completada', 'retirada']),
      f('monto', 'numero', { oculto: ['profesor'] }), f('pagado', 'bool', { oculto: ['profesor'] }), f('fecha', 'fecha')] },
    inscripciones: { grupo: 'personas', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), f('correo', 'correo', { req: true }), f('whatsapp'), f('comuna'), f('oficio'),
      ref('ruta_id', 'rutas'), f('mensaje', 'largo'), f('consent_datos', 'bool'), f('consent_grabacion', 'bool'), f('consent_red', 'bool'),
      lista('estado', ['nueva', 'contactada', 'aceptada', 'descartada']), f('fecha', 'fecha')] },

    // Comunicación
    eventos: { grupo: 'comunicacion', titulo: 'titulo', campos: [
      f('titulo', 'texto', { req: true }), lista('tipo', ['webinar', 'charla', 'reunion', 'otro']), ref('ruta_id', 'rutas'),
      f('fecha', 'fecha'), f('hora', 'hora'), lista('plataforma', PLATAFORMAS), f('enlace', 'url'), f('publico', 'bool')] },
    mensajes: { grupo: 'comunicacion', titulo: 'texto', campos: [
      ref('cohorte_id', 'cohortes', { req: true }), ref('autor_id', 'personas', { auto: true }),
      f('texto', 'largo', { req: true }), f('fecha', 'texto', { auto: true })] },
    notificaciones: { grupo: 'comunicacion', titulo: 'titulo', campos: [
      ref('persona_id', 'personas', { req: true, escribe: 'admin' }), f('titulo', 'texto', { req: true, escribe: 'admin' }),
      f('texto', 'largo', { escribe: 'admin' }), f('enlace', 'url', { escribe: 'admin' }),
      lista('estado', ['nueva', 'leida']), f('fecha', 'texto', { auto: true })] },
    plantillas: { grupo: 'comunicacion', titulo: 'nombre', unico: ['nombre'], campos: [
      f('nombre', 'texto', { req: true }), lista('canal', ['correo', 'whatsapp', 'telegram', 'app', 'sms']),
      f('asunto'), f('cuerpo', 'largo')] },

    // Negocio
    productos: { grupo: 'negocio', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), f('descripcion', 'largo'), f('tipo'), f('precio', 'numero'), f('moneda'),
      f('url', 'url'), f('imagen_url', 'url'), f('publico', 'bool')] },
    empresas: { grupo: 'negocio', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), f('rubro'), f('contacto'), f('correo', 'correo'), f('telefono'),
      lista('estado', ['prospecto', 'invitada', 'en_sesiones', 'propuesta', 'cliente', 'cerrada']),
      ref('coordinador_id', 'personas', { escribe: 'admin' }), f('notas', 'largo')] },
    pases: { grupo: 'negocio', titulo: 'codigo', unico: ['codigo'], campos: [
      f('codigo', 'texto', { req: true }), ref('empresa_id', 'empresas', { req: true }), f('regalado_por'), f('invitado'),
      lista('estado', ['disponible', 'regalado', 'usado', 'vencido']), f('vence', 'fecha')] },
    agentes: { grupo: 'negocio', titulo: 'nombre', campos: [
      f('nombre', 'texto', { req: true }), f('descripcion', 'largo'), lista('tipo', ['api', 'gem', 'enlace']),
      lista('proveedor', ['gemini', 'openai', 'claude']), f('modelo'),
      f('instrucciones', 'largo', { oculto: ['alumno', 'profesor', 'coordinador'] }),
      f('url', 'url'), f('roles'), f('activo', 'bool')] },

    // Sistema
    config: { grupo: 'sistema', titulo: 'clave', unico: ['clave'], campos: [
      f('clave', 'texto', { req: true }), f('valor', 'largo'), f('publico', 'bool')] },
    textos: { grupo: 'sistema', titulo: 'clave', unico: ['clave'], campos: [
      f('clave', 'texto', { req: true }), f('valor', 'largo')] },
    permisos: { grupo: 'sistema', titulo: 'id', unico: ['rol', 'tabla'], campos: [
      lista('rol', ROLES, { req: true }), f('tabla', 'texto', { req: true }),
      f('ver', 'bool'), f('crear', 'bool'), f('editar', 'bool'), f('eliminar', 'bool')] },
    bitacora: { grupo: 'sistema', titulo: 'accion', campos: [
      f('fecha'), ref('persona_id', 'personas'), f('accion'), f('tabla'), f('registro_id')] }
  };
  var TABLAS = Object.keys(ESQUEMA);

  // ---------- Parámetros y textos base (todo editable desde la base de datos) ----------
  var CONFIG_BASE = [
    ['nombre_portal', '[Aquí va el nombre]', true], ['logo_url', '', true],
    ['color_primario', '#9C4A20', true], ['color_acento', '#D9A441', true],
    ['color_fondo', '#F3EAD9', true], ['color_texto', '#241C14', true],
    ['google_client_id', '', true], ['correo_contacto', '', true], ['whatsapp_contacto', '', true],
    ['mostrar_universo', 'si', true], ['moneda', '', true],
    ['recordatorio_horas', '24', false], ['ia_limite_diario', '20', false], ['max_inscripciones_hora', '60', false],
    ['visual_estilo', 'inmersivo', true], ['recorrido_pasos', '4', true], ['color_noche', '#07060D', true],
    ['color_brillo_1', '#6D28D9', true], ['color_brillo_2', '#DB2777', true], ['color_brillo_3', '#0E9AA7', true],
    ['color_luz', '#FFC83D', true]
  ];
  var TEXTOS_BASE = {
    'publico.etiqueta': '[Aquí va la etiqueta superior]',
    'publico.titulo': '[Aquí va el título principal]',
    'publico.subtitulo': '[Aquí va el subtítulo]',
    'publico.rutas': '[Aquí va el título de la sección de rutas]',
    'publico.eventos': '[Aquí va el título de la sección de eventos]',
    'publico.productos': '[Aquí va el título de la sección de productos]',
    'publico.inscripcion': '[Aquí va el título de inscripción]',
    'publico.pie': '[Aquí va el pie de página]',
    'consent.datos': '[Aquí va el texto de consentimiento de datos]',
    'consent.grabacion': '[Aquí va el texto de consentimiento de grabación]',
    'consent.red': '[Aquí va el texto de consentimiento para la red]',
    'inscripcion.gracias': '[Aquí va el mensaje de confirmación]',
    'legal.privacidad_titulo': 'Política de privacidad',
    'legal.privacidad': '[Aquí va la política de privacidad]',
    'recordatorio.asunto': '[Aquí va el asunto del recordatorio]',
    'recordatorio.cuerpo': '{{nombre}}: [Aquí va el recordatorio] {{clase}} {{fecha}} {{hora}} {{enlace}}',
    'boton.inscribirme': 'Inscribirme', 'boton.ingresar': 'Ingresar', 'boton.salir': 'Salir',
    'boton.nuevo': 'Nuevo', 'boton.guardar': 'Guardar', 'boton.cancelar': 'Cancelar', 'boton.editar': 'Editar',
    'boton.eliminar': 'Eliminar', 'boton.importar': 'Importar CSV', 'boton.exportar': 'Exportar CSV',
    'boton.enviar': 'Enviar', 'boton.entrar_clase': 'Entrar', 'boton.calendario': 'Agregar al calendario',
    'boton.entregar': 'Entregar', 'boton.aceptar_inscripcion': 'Aceptar',
    'menu.inicio': 'Inicio', 'menu.aula': 'Mi aula', 'menu.calendario': 'Calendario', 'menu.asistencia': 'Asistencia',
    'menu.comunicacion': 'Comunicación', 'menu.agentes': 'Asistentes IA', 'menu.red': 'Red 3D',
    'menu.apariencia': 'Apariencia', 'menu.permisos': 'Permisos', 'menu.perfil': 'Mi perfil',
    'grupo.trabajo': 'Trabajo', 'grupo.academia': 'Academia', 'grupo.personas': 'Personas',
    'grupo.comunicacion': 'Mensajería', 'grupo.negocio': 'Negocio', 'grupo.sistema': 'Sistema',
    'rol.alumno': 'Estudiante', 'rol.profesor': 'Docencia', 'rol.coordinador': 'Coordinación',
    'rol.admin': 'Administración', 'rol.master': 'Master', 'rol.root': 'Root',
    'vacio': 'Todavía no hay registros', 'buscar': 'Buscar'
  };

  // Nombres de tablas, columnas, opciones y resto de la interfaz: todos editables en TEXTOS
  var NOMBRES = {
    tabla: { rutas: 'Rutas', modulos: 'Módulos', cohortes: 'Cursos', clases: 'Clases', grupos: 'Grupos de trabajo',
      grupo_miembros: 'Integrantes', salas: 'Salas de trabajo', tareas: 'Tareas y proyectos', entregas: 'Entregas',
      asistencia: 'Asistencia', recursos: 'Recursos', personas: 'Personas', matriculas: 'Matrículas', inscripciones: 'Inscripciones',
      eventos: 'Eventos', mensajes: 'Mensajes', notificaciones: 'Notificaciones', plantillas: 'Plantillas', productos: 'Productos',
      empresas: 'Empresas', pases: 'Pases de cortesía', agentes: 'Asistentes IA', config: 'Configuración', textos: 'Textos y etiquetas',
      permisos: 'Permisos', bitacora: 'Bitácora' },
    campo: { nombre: 'Nombre', descripcion: 'Descripción', color: 'Color', imagen_url: 'Imagen (enlace)', coordinador_id: 'Coordinación',
      publica: 'Visible al público', orden: 'Orden', ruta_id: 'Ruta', titulo: 'Título', modulo_id: 'Módulo', profesor_id: 'Docente',
      inicio: 'Inicio', fin: 'Término', dia: 'Día', hora: 'Hora', cupo: 'Cupos', estado: 'Estado', cohorte_id: 'Curso',
      numero: 'Número', contenido: 'Contenido', fecha: 'Fecha', duracion_min: 'Duración (minutos)', plataforma: 'Plataforma',
      enlace: 'Enlace', video_url: 'Video (enlace)', material_url: 'Material (enlace)', publicada: 'Publicada', grupo_id: 'Grupo',
      persona_id: 'Persona', clase_id: 'Clase', tipo: 'Tipo', instrucciones: 'Instrucciones', vence: 'Fecha de entrega',
      tarea_id: 'Tarea', url: 'Enlace', texto: 'Texto', nota: 'Nota', comentario: 'Comentario', correo: 'Correo', rol: 'Rol',
      whatsapp: 'WhatsApp', telefono: 'Teléfono', telegram_id: 'ID de Telegram', comuna: 'Comuna', oficio: 'Oficio o profesión',
      intereses: 'Intereses', foto_url: 'Foto (enlace)', notif_correo: 'Recibir correos', consent_datos: 'Consentimiento de datos',
      consent_grabacion: 'Consentimiento de grabación', consent_red: 'Consentimiento de red', creado_por: 'Creado por',
      monto: 'Monto', pagado: 'Pagado', mensaje: 'Mensaje', publico: 'Visible al público', autor_id: 'Autoría', canal: 'Canal',
      asunto: 'Asunto', cuerpo: 'Cuerpo del mensaje', precio: 'Precio', moneda: 'Moneda', rubro: 'Rubro', contacto: 'Contacto',
      notas: 'Notas', codigo: 'Código', empresa_id: 'Empresa', regalado_por: 'Regalado por', invitado: 'Invitado',
      proveedor: 'Proveedor', modelo: 'Modelo', roles: 'Roles permitidos (separados por coma)', activo: 'Activo', clave: 'Clave',
      valor: 'Valor', tabla: 'Tabla', ver: 'Ver', crear: 'Crear', editar: 'Editar', eliminar: 'Eliminar', accion: 'Acción',
      registro_id: 'Registro' },
    op: { borrador: 'Borrador', abierta: 'Abierta', en_curso: 'En curso', cerrada: 'Cerrada', meet: 'Google Meet', zoom: 'Zoom',
      teams: 'Microsoft Teams', otra: 'Otra', tarea: 'Tarea', miniproyecto: 'Mini proyecto', grupal: 'Trabajo en grupo',
      entregada: 'Entregada', revisada: 'Revisada', por_corregir: 'Por corregir', presente: 'Presente', ausente: 'Ausente',
      justificado: 'Justificado', drive: 'Google Drive', video: 'Video', documento: 'Documento', gem: 'Gema de Gemini',
      enlace: 'Enlace', alumno: 'Estudiante', profesor: 'Docencia', coordinador: 'Coordinación', admin: 'Administración',
      master: 'Master', root: 'Root', activa: 'Activa', inactiva: 'Inactiva', pendiente: 'Pendiente', completada: 'Completada',
      retirada: 'Retirada', nueva: 'Nueva', contactada: 'Contactada', aceptada: 'Aceptada', descartada: 'Descartada',
      webinar: 'Webinar', charla: 'Charla', reunion: 'Reunión', otro: 'Otro', leida: 'Leída', correo: 'Correo',
      whatsapp: 'WhatsApp', telegram: 'Telegram', app: 'Aviso en el portal', sms: 'SMS', prospecto: 'Prospecto',
      invitada: 'Invitada', en_sesiones: 'En sesiones', propuesta: 'Propuesta', cliente: 'Cliente', disponible: 'Disponible',
      regalado: 'Regalado', usado: 'Usado', vencido: 'Vencido', api: 'Conectado por API', gemini: 'Gemini', openai: 'OpenAI',
      claude: 'Claude', si: 'Sí', no: 'No', inmersivo: 'Inmersivo', clasico: 'Clásico' },
    config: { nombre_portal: 'Nombre del portal', logo_url: 'Logo (enlace a imagen)', color_primario: 'Color principal',
      color_acento: 'Color de acento', color_fondo: 'Color de fondo', color_texto: 'Color del texto',
      google_client_id: 'ID de cliente de Google', correo_contacto: 'Correo de contacto', whatsapp_contacto: 'WhatsApp de contacto',
      mostrar_universo: 'Mostrar efectos gráficos', visual_estilo: 'Estilo del portal',
      recorrido_pasos: 'Pasos del recorrido en la portada (0 a 8)', color_noche: 'Color del fondo oscuro', color_brillo_1: 'Brillo tornasol 1',
      color_brillo_2: 'Brillo tornasol 2', color_brillo_3: 'Brillo tornasol 3', color_luz: 'Luz de las ampolletas', moneda: 'Moneda', recordatorio_horas: 'Horas de anticipación del recordatorio',
      ia_limite_diario: 'Consultas IA por persona al día', max_inscripciones_hora: 'Máximo de inscripciones por hora' }
  };
  Object.keys(NOMBRES).forEach(function (grupo) {
    Object.keys(NOMBRES[grupo]).forEach(function (k) { TEXTOS_BASE[grupo + '.' + k] = NOMBRES[grupo][k]; });
  });
  var INTERFAZ = {
    'saltar': 'Ir al contenido', 'cargando': 'Cargando…', 'registros': 'registros', 'error.generico': 'Algo falló. Intenta de nuevo.',
    'boton.cerrar': 'Cerrar', 'boton.abrir': 'Abrir', 'boton.anterior': 'Anterior', 'boton.siguiente': 'Siguiente',
    'boton.video': 'Video', 'boton.material': 'Material', 'boton.leida': 'Marcar como leída', 'boton.sumar': 'Sumar integrante',
    'boton.todos_presentes': 'Marcar todos presentes', 'boton.marcar_todos': 'Marcar o desmarcar todos',
    'boton.administrar': 'Administrar', 'boton.preguntar': 'Preguntar', 'boton.pausar': 'Pausar', 'boton.animar': 'Animar',
    'boton.volver': 'Volver al inicio', 'boton.reintentar': 'Reintentar',
    'vacio.busqueda': 'Nada coincide con la búsqueda', 'col.acciones': 'Acciones', 'col.tabla': 'Tabla', 'filtro.todos': 'todos',
    'sin.fecha': 'Sin fecha', 'sin.hora': '', 'estado.borrador': 'Sin publicar',
    'aviso.guardado': 'Guardado', 'aviso.eliminado': 'Eliminado', 'aviso.sin_cambios': 'No hay cambios que guardar',
    'aviso.demo_envio': 'En la demostración no se envían mensajes reales',
    'confirmar.titulo': 'Confirmar', 'confirmar.eliminar': 'Esto no se puede deshacer. Se eliminará:',
    'importar.ayuda': 'La primera fila debe tener estos nombres de columna (puedes usar solo algunas):',
    'importar.archivo': 'Archivo CSV', 'importar.ok': 'filas guardadas', 'importar.errores': 'con error',
    'menu.principal': 'Menú principal',
    'panel.inscripciones': 'Inscripciones nuevas', 'panel.matriculas': 'Matrículas activas', 'panel.por_revisar': 'Entregas por revisar',
    'panel.pendientes': 'Tareas pendientes', 'panel.asistencias': 'Clases asistidas', 'panel.proximas': 'Próximas clases',
    'panel.notificaciones': 'Notificaciones', 'panel.cupos': 'Matrículas por curso',
    'aula.sin_cohorte': 'Todavía no tienes cursos asignados', 'aula.grupos_salas': 'Grupos y salas de trabajo',
    'calendario.dias': 'Lu,Ma,Mi,Ju,Vi,Sá,Do', 'calendario.clase': 'Clase', 'calendario.evento': 'Evento', 'calendario.tarea': 'Entrega',
    'calendario.agenda': 'Agenda del mes', 'calendario.sin_fecha': 'Pendientes de fecha',
    'asistencia.sin_marcas': 'Marca al menos una persona',
    'comunicacion.destinatarios': 'Destinatarios', 'comunicacion.variables': 'Variable disponible:',
    'comunicacion.falta': 'Elige destinatarios y escribe el mensaje', 'comunicacion.sin_numero': 'Sin número de WhatsApp',
    'comunicacion.enviados': 'enviados', 'comunicacion.omitidos': 'omitidos',
    'comunicacion.nota.correo': 'Se envía solo a quienes aceptan correos. Google limita la cantidad diaria.',
    'comunicacion.nota.whatsapp': 'Se prepara un botón por persona; tú confirmas cada envío en WhatsApp.',
    'comunicacion.nota.telegram': 'Llega solo a quienes escribieron antes al bot y tienen su ID registrado.',
    'comunicacion.nota.sms': 'SMS requiere contratar un proveedor. Aún no está conectado.',
    'agentes.consulta': 'Tu consulta', 'agentes.demo': '[Aquí va la respuesta del asistente]',
    'red.titulo': 'Red del ecosistema', 'red.ayuda': 'Arrastra o usa las flechas del teclado para girar.',
    'apariencia.ayuda': 'Cada etiqueta del portal se cambia aquí. Se muestran 40 a la vez: usa el buscador.',
    'permisos.ayuda': 'El aislamiento por área se aplica siempre, además de estas casillas.',
    'permisos.solo_root': 'Solo la cuenta root puede cambiar permisos.',
    'ingreso.texto': '[Aquí va el texto de bienvenida]', 'ingreso.sin_google': 'Falta configurar el ingreso con Google.',
    'demo.aviso': 'Modo demostración: los datos quedan solo en este navegador', 'demo.elegir': 'Entrar para probar como:',
    'demo.reiniciar': 'Reiniciar demostración',
    'publico.universo': 'Ilustración: red de puntos conectados',
    'publico.orbe': 'Ilustración: esfera de puntos en movimiento', 'publico.recorrido': '[Aquí va el título del recorrido]',
    'publico.capas': '[Aquí va el título de las capas]', 'recorrido.ayuda': 'Desliza o usa las flechas para avanzar.',
    'aula.recorrido': 'Recorrido de clases',
    'inicio.saludo': 'Hola', 'inicio.proxima': 'Tu próxima clase', 'inicio.sin_proxima': 'Todavía no hay clases con fecha',
    'inicio.hoy': 'Es hoy', 'inicio.faltan': 'Faltan {{n}} días', 'inicio.manana': 'Es mañana', 'inicio.rutas': 'Rutas de aprendizaje',
    'inicio.abiertos': 'Cursos abiertos', 'inicio.matriculados': 'Matriculados', 'inicio.ver_aula': 'Ir al aula',
    'vista.aula': 'Tus clases, tareas y material en un solo lugar.', 'vista.calendario': 'Clases, charlas y entregas del mes.',
    'vista.asistencia': 'Marca quién llegó a cada clase.', 'vista.comunicacion': 'Escribe a un curso completo o a personas.',
    'vista.agentes': 'Asistentes para aprender y preparar clases.', 'vista.red': 'Cómo se conectan rutas, cursos y personas.',
    'vista.perfil': 'Tus datos y preferencias.', 'vista.apariencia': 'Nombre, colores, logo y textos del portal.',
    'vista.permisos': 'Qué puede hacer cada rol.', 'vista.datos': 'Crea, busca, edita, importa y exporta.',
    'boton.poner_fecha': 'Poner fecha', 'boton.programar': 'Programar clases', 'boton.hoy': 'Hoy', 'boton.ir_proxima': 'Ir a la próxima fecha',
    'calendario.otros': 'Otros cursos', 'programar.ayuda': 'Pone fecha a las clases pendientes de este curso, una detrás de otra.',
    'programar.primera': 'Fecha de la primera clase', 'programar.cada': 'Repetir cada (días)',
    'asistencia.sin_matriculados': 'Este curso todavía no tiene estudiantes matriculados',
    'aceptar.sin_cursos': 'No hay cursos disponibles para esta ruta',
    'estado_ia.reposo': 'En reposo', 'estado_ia.escuchando': 'Escuchando', 'estado_ia.buscando': 'Buscando',
    'estado_ia.pensando': 'Pensando', 'estado_ia.resolviendo': 'Resolviendo', 'estado_ia.tejiendo': 'Tejiendo',
    'estado_ia.componiendo': 'Componiendo', 'estado_ia.respirando': 'Respirando', 'estado_ia.formando': 'Formando', 'hueco.logo': '[Logo]', 'hueco.imagen': '[Aquí va la imagen]',
    'hueco.precio': '[Aquí va el precio]', 'hueco.correo': '[Aquí va el correo]', 'hueco.whatsapp': '[Aquí va el WhatsApp]'
  };
  Object.keys(INTERFAZ).forEach(function (k) { TEXTOS_BASE[k] = INTERFAZ[k]; });
  for (var paso = 1; paso <= 8; paso++) TEXTOS_BASE['recorrido.paso' + paso] = '[Aquí va el paso ' + paso + ']';
  for (var capa = 1; capa <= 4; capa++) TEXTOS_BASE['capas.' + capa] = '[Aquí va la capa ' + capa + ']';

  // ---------- Errores ----------
  function falla(codigo, mensaje) {
    var e = new Error(mensaje);
    e.codigo = codigo;
    throw e;
  }

  // ---------- Utilidades ----------
  function nuevoId(tabla) {
    return tabla.slice(0, 3) + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function buscar(db, tabla, id) {
    var filas = db.all(tabla);
    for (var i = 0; i < filas.length; i++) if (filas[i].id === id) return filas[i];
    return null;
  }
  function dosCifras(n) { return ('0' + Number(n)).slice(-2); }
  // Fecha de hoy en Chile (el servidor trabaja en hora universal; de noche daría el día siguiente)
  function hoy() { return new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); }
  function nombreCampo(n) { return NOMBRES.campo[n] || n; }
  function esBool(v) { return v === true || /^(true|verdadero|si|sí|1)$/i.test(String(v)); }
  function copia(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
  function campo(tabla, n) {
    return ESQUEMA[tabla].campos.filter(function (c) { return c.n === n; })[0];
  }
  function normalizar(tabla, fila) {
    var r = { id: String(fila.id || '') };
    ESQUEMA[tabla].campos.forEach(function (c) {
      var v = fila[c.n];
      if (v === undefined || v === null) v = '';
      if (c.t === 'bool') r[c.n] = esBool(v);
      else if (c.t === 'numero') r[c.n] = v === '' || isNaN(Number(v)) ? '' : Number(v);
      else r[c.n] = String(v);
    });
    return r;
  }

  // ---------- Permisos (configurables) ----------
  var DEF = {
    alumno: { rutas: 'V', modulos: 'V', cohortes: 'V', clases: 'V', salas: 'V', grupos: 'V', grupo_miembros: 'V', tareas: 'V',
      entregas: 'VCE', asistencia: 'V', recursos: 'V', personas: 'V', matriculas: 'V', eventos: 'V', mensajes: 'VC',
      notificaciones: 'VE', productos: 'V', agentes: 'V' },
    profesor: { rutas: 'V', modulos: 'V', cohortes: 'V', clases: 'VCE', salas: 'VCE', grupos: 'VCEX', grupo_miembros: 'VCEX',
      tareas: 'VCEX', entregas: 'VE', asistencia: 'VCE', recursos: 'VCE', personas: 'V', matriculas: 'V', eventos: 'V',
      mensajes: 'VCX', notificaciones: 'VE', plantillas: 'V', productos: 'V', agentes: 'V' },
    coordinador: { rutas: 'VE', modulos: 'VCEX', cohortes: 'VCE', clases: 'VCEX', salas: 'VCEX', grupos: 'VCEX',
      grupo_miembros: 'VCEX', tareas: 'VCEX', entregas: 'VE', asistencia: 'VCE', recursos: 'VCEX', personas: 'VCE',
      matriculas: 'VCE', inscripciones: 'VE', eventos: 'VCE', mensajes: 'VCX', notificaciones: 'VE', plantillas: 'V',
      productos: 'V', empresas: 'VCE', pases: 'VCE', agentes: 'V' }
  };
  function permisoBase(rol, tabla) {
    if (rol === 'root') return tabla === 'bitacora' ? 'V' : 'VCEX';
    if (rol === 'master') return tabla === 'bitacora' || tabla === 'permisos' ? 'V' : 'VCEX';
    if (rol === 'admin') {
      if (tabla === 'permisos') return '';
      if (tabla === 'bitacora') return 'V';
      if (tabla === 'config' || tabla === 'textos') return 'VCE';
      return 'VCEX';
    }
    return (DEF[rol] && DEF[rol][tabla]) || '';
  }
  function permiso(db, rol, tabla) {
    if (rol !== 'root') {
      var fila = db.all('permisos').filter(function (p) { return p.rol === rol && p.tabla === tabla; })[0];
      if (fila) return (esBool(fila.ver) ? 'V' : '') + (esBool(fila.crear) ? 'C' : '') +
        (esBool(fila.editar) ? 'E' : '') + (esBool(fila.eliminar) ? 'X' : '');
    }
    return permisoBase(rol, tabla);
  }
  // Pisos que ninguna configuración puede saltar
  function permitido(db, yo, tabla, letra) {
    if (!ESQUEMA[tabla]) return false;
    var r = RANGO[yo.rol] || 0;
    if (!r) return false;
    if (tabla === 'bitacora' && letra !== 'V') return false;
    if (tabla === 'permisos' && letra !== 'V' && yo.rol !== 'root') return false;
    if (ESQUEMA[tabla].grupo === 'sistema' && r < RANGO.admin) return false;
    return permiso(db, yo.rol, tabla).indexOf(letra) >= 0;
  }

  // ---------- Alcance (NO configurable: es el aislamiento de datos) ----------
  function contexto(db, yo) {
    var x = { yo: yo, rango: RANGO[yo.rol] || 0, rutas: {}, cohortes: {}, grupos: {}, empresas: {}, personas: {}, propias: {} };
    x.personas[yo.id] = x.propias[yo.id] = true;
    if (x.rango >= RANGO.admin) return x;
    var cohortes = db.all('cohortes');
    if (yo.rol === 'coordinador') {
      db.all('rutas').forEach(function (r) { if (r.coordinador_id === yo.id) x.rutas[r.id] = true; });
      cohortes.forEach(function (c) { if (x.rutas[c.ruta_id] || c.profesor_id === yo.id) x.cohortes[c.id] = true; });
      db.all('empresas').forEach(function (e) { if (e.coordinador_id === yo.id) x.empresas[e.id] = true; });
    } else if (yo.rol === 'profesor') {
      cohortes.forEach(function (c) { if (c.profesor_id === yo.id) { x.cohortes[c.id] = true; x.rutas[c.ruta_id] = true; } });
    } else {
      db.all('matriculas').forEach(function (m) {
        if (m.persona_id === yo.id && (m.estado === 'activa' || m.estado === 'completada')) x.cohortes[m.cohorte_id] = true;
      });
      cohortes.forEach(function (c) { if (x.cohortes[c.id]) x.rutas[c.ruta_id] = true; });
      db.all('grupo_miembros').forEach(function (g) { if (g.persona_id === yo.id) x.grupos[g.grupo_id] = true; });
    }
    if (yo.rol !== 'alumno') {
      db.all('matriculas').forEach(function (m) { if (x.cohortes[m.cohorte_id]) x.personas[m.persona_id] = x.propias[m.persona_id] = true; });
    }
    if (yo.rol === 'coordinador') {
      db.all('personas').forEach(function (p) {
        if (p.creado_por === yo.id) x.personas[p.id] = x.propias[p.id] = true;
        if (p.rol === 'profesor') x.personas[p.id] = true;
      });
    }
    return x;
  }
  function cohorteDe(db, tabla, id) { var r = buscar(db, tabla, id); return r ? r.cohorte_id : ''; }

  function enAlcance(db, x, tabla, fila, escritura) {
    if (x.rango >= RANGO.admin) return true;
    var yo = x.yo, alumno = yo.rol === 'alumno', coord = yo.rol === 'coordinador';
    var coh = function (id) { return !!x.cohortes[id]; };
    switch (tabla) {
      case 'rutas': return !!x.rutas[fila.id] || (!escritura && esBool(fila.publica));
      case 'modulos': return !!x.rutas[fila.ruta_id];
      case 'cohortes': return escritura ? coord && !!x.rutas[fila.ruta_id] : coh(fila.id) || !!x.rutas[fila.ruta_id] && coord;
      case 'clases': return coh(fila.cohorte_id) && (!alumno || esBool(fila.publicada));
      case 'grupos': case 'tareas': case 'mensajes': return coh(fila.cohorte_id);
      case 'salas': return coh(fila.cohorte_id) && (!alumno || !fila.grupo_id || !!x.grupos[fila.grupo_id]);
      case 'grupo_miembros': return coh(cohorteDe(db, 'grupos', fila.grupo_id));
      case 'entregas':
        if (!coh(cohorteDe(db, 'tareas', fila.tarea_id))) return false;
        return !alumno || fila.persona_id === yo.id || !!x.grupos[fila.grupo_id];
      case 'asistencia': return coh(cohorteDe(db, 'clases', fila.clase_id)) && (!alumno || fila.persona_id === yo.id);
      case 'matriculas': return alumno ? fila.persona_id === yo.id : coh(fila.cohorte_id);
      case 'recursos':
        if (fila.cohorte_id) return coh(fila.cohorte_id);
        if (fila.ruta_id) return !!x.rutas[fila.ruta_id];
        return !escritura;
      case 'personas': return !!x.personas[fila.id];
      case 'inscripciones': return coord && !!x.rutas[fila.ruta_id];
      case 'eventos': return escritura ? !!x.rutas[fila.ruta_id] : esBool(fila.publico) || !fila.ruta_id || !!x.rutas[fila.ruta_id];
      case 'notificaciones': return fila.persona_id === yo.id;
      case 'plantillas': case 'productos': return !escritura;
      case 'empresas': return coord && fila.coordinador_id === yo.id;
      case 'pases': return coord && !!x.empresas[fila.empresa_id];
      case 'agentes':
        return !escritura && esBool(fila.activo) &&
          (!fila.roles || String(fila.roles).split(',').map(function (s) { return s.trim(); }).indexOf(yo.rol) >= 0);
      default: return false;
    }
  }

  function limpiar(yo, tabla, fila) {
    var r = copia(fila);
    ESQUEMA[tabla].campos.forEach(function (c) { if (c.oculto && c.oculto.indexOf(yo.rol) >= 0) delete r[c.n]; });
    return r;
  }

  function listar(db, yo, tabla, x) {
    if (!permitido(db, yo, tabla, 'V')) return [];
    x = x || contexto(db, yo);
    return db.all(tabla)
      .filter(function (fila) { return enAlcance(db, x, tabla, fila, false); })
      .map(function (fila) { return limpiar(yo, tabla, fila); });
  }

  // Solo id y nombre, para mostrar nombres sin exponer fichas
  function directorio(db, yo, datos) {
    var ids = {};
    ids[yo.id] = true;
    Object.keys(datos).forEach(function (tabla) {
      ESQUEMA[tabla].campos.forEach(function (c) {
        if (c.ref === 'personas') datos[tabla].forEach(function (fila) { if (fila[c.n]) ids[fila[c.n]] = true; });
      });
    });
    return db.all('personas').filter(function (p) { return ids[p.id]; })
      .map(function (p) { return { id: p.id, nombre: p.nombre }; });
  }

  function inicio(db, yo) {
    var x = contexto(db, yo), datos = {}, permisos = {};
    TABLAS.forEach(function (t) {
      permisos[t] = ['V', 'C', 'E', 'X'].filter(function (l) { return permitido(db, yo, t, l); }).join('');
      datos[t] = listar(db, yo, t, x);
    });
    datos.bitacora = datos.bitacora.slice(-200);
    var config = {}, textos = {};
    db.all('config').forEach(function (c) { if (esBool(c.publico) || x.rango >= RANGO.admin) config[c.clave] = c.valor; });
    db.all('textos').forEach(function (t) { textos[t.clave] = t.valor; });
    var perfil = buscar(db, 'personas', yo.id);
    return { yo: limpiar(yo, 'personas', perfil || yo), permisos: permisos, datos: datos, config: config, textos: textos,
      directorio: directorio(db, yo, datos) };
  }

  // ---------- Validación ----------
  function validarValor(c, v) {
    if (c.t === 'bool') return esBool(v);
    if (v === undefined || v === null) v = '';
    if (c.t === 'numero') {
      if (v === '') return '';
      var n = Number(v);
      if (!isFinite(n)) falla('dato', 'Número no válido en ' + nombreCampo(c.n));
      return n;
    }
    v = String(v).trim();
    var maximo = c.t === 'largo' ? 20000 : 600;
    if (v.length > maximo) falla('dato', 'Texto demasiado largo en ' + nombreCampo(c.n));
    if (v === '') return '';
    if (c.t === 'url' && !/^https?:\/\/[^\s<>"']+$/i.test(v)) falla('dato', 'El enlace debe empezar con http:// o https:// (' + nombreCampo(c.n) + ')');
    if (c.t === 'correo') {
      v = v.toLowerCase();
      if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v)) falla('dato', 'Correo no válido');
    }
    if (c.t === 'fecha') {
      var local = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(v); // como la guarda Excel en Chile: día-mes-año
      if (local) v = local[3] + '-' + dosCifras(local[2]) + '-' + dosCifras(local[1]);
      var dia = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00Z') : null;
      if (!dia || isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== v) falla('dato', 'Fecha no válida (AAAA-MM-DD) en ' + nombreCampo(c.n));
    }
    if (c.t === 'hora') {
      var hm = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(v);
      if (!hm || Number(hm[1]) > 23 || Number(hm[2]) > 59) falla('dato', 'Hora no válida (HH:MM) en ' + nombreCampo(c.n));
      v = dosCifras(hm[1]) + ':' + hm[2];
    }
    if (c.t === 'color' && !/^#[0-9a-f]{6}$/i.test(v)) falla('dato', 'Color no válido en ' + nombreCampo(c.n));
    if (c.t === 'lista' && c.op.indexOf(v) < 0) falla('dato', 'Valor no permitido en ' + nombreCampo(c.n));
    return v;
  }

  function anotar(db, yo, accion, tabla, id) {
    db.insert('bitacora', { id: nuevoId('bitacora'), fecha: new Date().toISOString(), persona_id: yo.id, accion: accion, tabla: tabla, registro_id: id });
  }

  function quedaOtroRoot(db, id) {
    return db.all('personas').some(function (p) { return p.rol === 'root' && p.estado !== 'inactiva' && p.id !== id; });
  }

  // ---------- Crear / actualizar ----------
  function guardar(db, yo, tabla, datos) {
    if (!ESQUEMA[tabla]) falla('tabla', 'Tabla desconocida');
    datos = datos || {};
    var x = contexto(db, yo), rango = x.rango;
    var previo = datos.id ? buscar(db, tabla, String(datos.id)) : null;
    if (datos.id && !previo) falla('no_existe', 'El registro no existe');
    var miPerfil = tabla === 'personas' && previo && previo.id === yo.id;

    if (!miPerfil) {
      if (!permitido(db, yo, tabla, previo ? 'E' : 'C')) falla('permiso', 'No tienes permiso para esta acción');
      if (previo && !enAlcance(db, x, tabla, previo, true)) falla('alcance', 'Ese registro no es de tu área');
      if (previo && tabla === 'personas' && rango < RANGO.root) {
        if ((RANGO[previo.rol] || 0) >= rango) falla('permiso', 'No puedes modificar una cuenta de igual o mayor nivel');
        if (rango < RANGO.admin && !x.propias[previo.id]) falla('alcance', 'Esa persona no es de tu área');
        // El equipo no se edita entre sí, y el correo es la llave de ingreso
        if (rango < RANGO.admin && previo.rol !== 'alumno') falla('permiso', 'Las cuentas del equipo las edita administración');
        if (rango < RANGO.admin && datos.correo !== undefined && String(datos.correo).trim().toLowerCase() !== String(previo.correo).toLowerCase()) {
          falla('permiso', 'El correo de ingreso solo lo cambia administración');
        }
      }
    }

    var fila = previo ? copia(previo) : { id: nuevoId(tabla) };
    ESQUEMA[tabla].campos.forEach(function (c) {
      if (!Object.prototype.hasOwnProperty.call(datos, c.n)) return;
      if (c.auto) return;
      if (c.oculto && c.oculto.indexOf(yo.rol) >= 0) return;
      if (miPerfil && !c.propio && rango < RANGO.root) return;
      if (!miPerfil && c.escribe && rango < RANGO[c.escribe]) return;
      fila[c.n] = validarValor(c, datos[c.n]);
    });

    // Valores que impone el sistema
    if (tabla === 'entregas' && yo.rol === 'alumno') {
      fila.persona_id = yo.id;
      if (fila.grupo_id && !x.grupos[fila.grupo_id]) falla('alcance', 'No perteneces a ese grupo');
      fila.estado = 'entregada'; // si la corrige, vuelve a quedar por revisar
      if (!fila.url && !fila.texto) falla('dato', 'Agrega un enlace o escribe tu respuesta');
    }
    if (tabla === 'mensajes' && !previo) { fila.autor_id = yo.id; fila.fecha = new Date().toISOString(); }
    if (tabla === 'notificaciones' && !previo) { fila.fecha = new Date().toISOString(); fila.estado = fila.estado || 'nueva'; }
    if (tabla === 'empresas' && yo.rol === 'coordinador' && !previo) fila.coordinador_id = yo.id;
    if (tabla === 'personas') {
      if (!previo) {
        fila.creado_por = yo.id;
        fila.estado = fila.estado || 'activa';
        if (!fila.rol) fila.rol = 'alumno';
      }
      if (rango < RANGO.root && !miPerfil) {
        if ((RANGO[fila.rol] || 0) >= rango) falla('permiso', 'No puedes asignar un rol igual o superior al tuyo');
        if (rango < RANGO.admin && fila.rol !== 'alumno' && (!previo || previo.rol !== fila.rol)) falla('permiso', 'Solo administración asigna ese rol');
      }
      if (previo && previo.rol === 'root' && (fila.rol !== 'root' || fila.estado === 'inactiva') && !quedaOtroRoot(db, previo.id)) {
        falla('regla', 'Debe quedar al menos una cuenta root activa');
      }
    }

    ESQUEMA[tabla].campos.forEach(function (c) {
      if (c.req && (fila[c.n] === undefined || fila[c.n] === '')) falla('dato', 'Falta completar: ' + nombreCampo(c.n));
    });

    if (!miPerfil) {
      if (!(tabla === 'personas' && !previo) && !(tabla === 'empresas' && !previo) && !enAlcance(db, x, tabla, fila, true) &&
          !(tabla === 'rutas' && previo)) {
        falla('alcance', 'Ese registro quedaría fuera de tu área');
      }
    }
    // Toda referencia nueva debe apuntar a algo que puedas ver
    ESQUEMA[tabla].campos.forEach(function (c) {
      var v = fila[c.n];
      if (c.t !== 'ref' || !v || (previo && previo[c.n] === v) || c.auto) return;
      var destino = buscar(db, c.ref, v);
      if (!destino) falla('dato', 'Referencia inexistente en ' + nombreCampo(c.n));
      if (rango >= RANGO.admin || v === yo.id) return;
      if (!enAlcance(db, x, c.ref, destino, false)) falla('alcance', 'No puedes usar ese registro en ' + nombreCampo(c.n));
    });

    var unico = ESQUEMA[tabla].unico;
    if (unico) {
      var repetido = db.all(tabla).some(function (o) {
        return o.id !== fila.id && unico.every(function (k) { return String(o[k]).toLowerCase() === String(fila[k]).toLowerCase(); });
      });
      if (repetido) falla('repetido', 'Ya existe un registro con ese dato');
    }

    fila = normalizar(tabla, fila);
    if (previo) db.update(tabla, fila.id, fila); else db.insert(tabla, fila);
    anotar(db, yo, previo ? 'editar' : 'crear', tabla, fila.id);
    return limpiar(yo, tabla, fila);
  }

  // ---------- Eliminar ----------
  function eliminar(db, yo, tabla, id) {
    if (!permitido(db, yo, tabla, 'X')) falla('permiso', 'No tienes permiso para eliminar');
    var x = contexto(db, yo), fila = buscar(db, tabla, id);
    if (!fila) falla('no_existe', 'El registro no existe');
    if (!enAlcance(db, x, tabla, fila, true)) falla('alcance', 'Ese registro no es de tu área');
    if (tabla === 'personas') {
      if (id === yo.id) falla('regla', 'No puedes eliminar tu propia cuenta');
      if (x.rango < RANGO.root && (RANGO[fila.rol] || 0) >= x.rango) falla('permiso', 'No puedes eliminar esa cuenta');
      if (fila.rol === 'root' && !quedaOtroRoot(db, id)) falla('regla', 'Debe quedar al menos una cuenta root');
    }
    TABLAS.forEach(function (otra) {
      if (otra === 'bitacora') return;
      ESQUEMA[otra].campos.forEach(function (c) {
        if (c.ref === tabla && db.all(otra).some(function (o) { return o[c.n] === id; })) {
          falla('en_uso', 'No se puede eliminar: tiene registros asociados en ' + NOMBRES.tabla[otra]);
        }
      });
    });
    db.remove(tabla, id);
    anotar(db, yo, 'eliminar', tabla, id);
    return true;
  }

  function importar(db, yo, tabla, filas) {
    if (!Array.isArray(filas) || filas.length > 200) falla('dato', 'Se pueden importar hasta 200 filas por vez');
    var guardadas = [], errores = [];
    filas.forEach(function (datos, i) {
      try { guardadas.push(guardar(db, yo, tabla, datos)); }
      catch (e) { if (!e.codigo) throw e; errores.push({ fila: i + 1, mensaje: e.message }); }
    });
    return { guardadas: guardadas, errores: errores };
  }

  // ---------- Público ----------
  function elegir(fila, campos) {
    var r = {};
    ['id'].concat(campos).forEach(function (k) { r[k] = fila[k]; });
    return r;
  }
  function publico(db) {
    var config = {}, textos = {};
    db.all('config').forEach(function (c) { if (esBool(c.publico)) config[c.clave] = c.valor; });
    db.all('textos').forEach(function (t) { textos[t.clave] = t.valor; });
    var rutasVisibles = {};
    db.all('rutas').forEach(function (r) { if (esBool(r.publica)) rutasVisibles[r.id] = true; });
    var desde = hoy();
    var solo = function (tabla, filtro, campos) {
      return db.all(tabla).filter(filtro).map(function (f2) { return elegir(f2, campos); });
    };
    return {
      config: config, textos: textos,
      rutas: solo('rutas', function (r) { return esBool(r.publica); }, ['nombre', 'descripcion', 'color', 'imagen_url', 'orden']),
      cohortes: solo('cohortes', function (c) { return esBool(c.publica) && c.estado !== 'cerrada' && c.estado !== 'borrador' && rutasVisibles[c.ruta_id]; },
        ['nombre', 'ruta_id', 'inicio', 'dia', 'hora', 'cupo']),
      eventos: solo('eventos', function (e) { return esBool(e.publico) && (!e.fecha || e.fecha >= desde); }, ['titulo', 'tipo', 'fecha', 'hora', 'enlace']),
      productos: solo('productos', function (p) { return esBool(p.publico); }, ['nombre', 'descripcion', 'precio', 'moneda', 'url', 'imagen_url'])
    };
  }

  function inscribir(db, datos) {
    datos = datos || {};
    var fila = { id: nuevoId('inscripciones'), estado: 'nueva', fecha: hoy() };
    ESQUEMA.inscripciones.campos.forEach(function (c) {
      if (c.n === 'estado' || c.n === 'fecha') return;
      fila[c.n] = validarValor(c, datos[c.n]);
    });
    if (!fila.nombre || !fila.correo) falla('dato', 'Completa nombre y correo');
    if (!fila.consent_datos) falla('dato', 'Se necesita tu consentimiento para guardar los datos');
    if (fila.ruta_id) {
      var ruta = buscar(db, 'rutas', fila.ruta_id);
      if (!ruta || !esBool(ruta.publica)) falla('dato', 'Ruta no disponible');
    }
    var ya = db.all('inscripciones').some(function (i) { return i.correo === fila.correo && i.ruta_id === fila.ruta_id && i.estado === 'nueva'; });
    if (!ya) db.insert('inscripciones', normalizar('inscripciones', fila));
    return true; // misma respuesta exista o no: no revela quién está inscrito
  }

  function aceptar(db, yo, inscripcionId, cohorteId) {
    var x = contexto(db, yo);
    if (x.rango < RANGO.coordinador || !permitido(db, yo, 'matriculas', 'C') || !permitido(db, yo, 'inscripciones', 'E')) falla('permiso', 'No tienes permiso');
    var ins = buscar(db, 'inscripciones', inscripcionId), coh = buscar(db, 'cohortes', cohorteId);
    if (!ins || !coh) falla('no_existe', 'Falta la inscripción o el curso');
    if (!enAlcance(db, x, 'inscripciones', ins, true) || !enAlcance(db, x, 'cohortes', coh, true)) falla('alcance', 'No es de tu área');
    var persona = db.all('personas').filter(function (p) { return p.correo === ins.correo; })[0];
    if (persona && persona.rol !== 'alumno' && x.rango < RANGO.admin) falla('permiso', 'Ese correo es del equipo: lo matricula administración');
    var previa = persona && db.all('matriculas').filter(function (m) { return m.persona_id === persona.id && m.cohorte_id === cohorteId; })[0];
    var dentro = previa && (previa.estado === 'activa' || previa.estado === 'completada');
    var ocupados = db.all('matriculas').filter(function (m) { return m.cohorte_id === cohorteId && m.estado === 'activa'; }).length;
    if (!dentro && Number(coh.cupo) > 0 && ocupados >= Number(coh.cupo)) falla('cupo', 'El curso ya completó sus cupos. Sube el cupo o elige otro curso.');
    if (!persona) {
      persona = normalizar('personas', { id: nuevoId('personas'), nombre: ins.nombre, correo: ins.correo, rol: 'alumno', estado: 'activa',
        whatsapp: ins.whatsapp, comuna: ins.comuna, oficio: ins.oficio, notif_correo: true, consent_datos: ins.consent_datos,
        consent_grabacion: ins.consent_grabacion, consent_red: ins.consent_red, creado_por: yo.id });
      db.insert('personas', persona);
      anotar(db, yo, 'crear', 'personas', persona.id);
    }
    if (!previa) {
      var m = normalizar('matriculas', { id: nuevoId('matriculas'), persona_id: persona.id, cohorte_id: cohorteId, estado: 'activa',
        pagado: false, fecha: hoy() });
      db.insert('matriculas', m);
      anotar(db, yo, 'crear', 'matriculas', m.id);
    } else if (!dentro) {
      var vuelta = copia(previa);
      vuelta.estado = 'activa';
      db.update('matriculas', previa.id, normalizar('matriculas', vuelta));
      anotar(db, yo, 'editar', 'matriculas', previa.id);
    }
    var cambiada = copia(ins);
    cambiada.estado = 'aceptada';
    db.update('inscripciones', ins.id, normalizar('inscripciones', cambiada));
    return true;
  }

  // Destinatarios válidos para enviar mensajes
  function destinatarios(db, yo, ids) {
    var x = contexto(db, yo);
    if (x.rango < RANGO.profesor) falla('permiso', 'Solo el equipo puede enviar avisos');
    if (!Array.isArray(ids) || !ids.length || ids.length > 100) falla('dato', 'Elige entre 1 y 100 personas');
    return ids.map(function (id) {
      var p = buscar(db, 'personas', id);
      if (!p || (x.rango < RANGO.admin && !x.personas[id])) falla('alcance', 'Hay destinatarios fuera de tu área');
      return p;
    });
  }

  function rellenar(plantilla, valores) {
    return String(plantilla || '').replace(/\{\{(\w+)\}\}/g, function (_, k) { return valores[k] === undefined ? '' : valores[k]; });
  }

  return {
    ROLES: ROLES, RANGO: RANGO, ESQUEMA: ESQUEMA, TABLAS: TABLAS, CONFIG_BASE: CONFIG_BASE, TEXTOS_BASE: TEXTOS_BASE,
    nuevoId: nuevoId, buscar: buscar, campo: campo, esBool: esBool, normalizar: normalizar, falla: falla,
    permiso: permiso, permisoBase: permisoBase, permitido: permitido, contexto: contexto, enAlcance: enAlcance,
    listar: listar, inicio: inicio, guardar: guardar, eliminar: eliminar, importar: importar,
    publico: publico, inscribir: inscribir, aceptar: aceptar, destinatarios: destinatarios, rellenar: rellenar
  };
})();
if (typeof module !== 'undefined') module.exports = NUCLEO;
