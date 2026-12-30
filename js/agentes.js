// Entrena Seguro · herramientas para agentes que navegan dentro del navegador (WebMCP, estándar en borrador).
// Solo leen contenido público o rellenan datos no personales del formulario. Nunca marcan consentimientos ni envían nada.
(function () {
  'use strict';
  var PAGINAS = ['index', 'box', 'gimnasio', 'estudio', 'club', 'sobre-nosotros', 'contacto'];
  var form = document.querySelector('form.form-lead');

  function opciones(nombre) {
    var campo = form && form.elements[nombre];
    if (!campo || campo.tagName !== 'SELECT') return null;
    return Array.prototype.map.call(campo.options, function (o) { return o.value; }).filter(Boolean);
  }

  var herramientas = [{
    name: 'leer_informacion',
    title: 'Leer información de Entrena Seguro',
    description: 'Devuelve en Markdown una página de entrenaseguro.es sobre qué exige la ley en España al seguro de un centro deportivo, con las normas citadas. Es información general, no asesoramiento. Páginas: index (portada), box (CrossFit y funcional), gimnasio, estudio (pilates, yoga, boutique), club (clubes y entrenadores), sobre-nosotros y contacto.',
    inputSchema: { type: 'object', properties: { pagina: { type: 'string', enum: PAGINAS } }, required: ['pagina'] },
    annotations: { readOnlyHint: true, effectHint: 'none' },
    execute: function (datos) {
      var pagina = datos && datos.pagina;
      if (PAGINAS.indexOf(pagina) < 0) return Promise.reject(new Error('Página no válida. Opciones: ' + PAGINAS.join(', ')));
      return fetch('/' + pagina + '.md').then(function (r) {
        if (!r.ok) throw new Error('No se ha podido leer la página (HTTP ' + r.status + ').');
        return r.text();
      });
    }
  }];

  if (form) {
    var campos = {};
    ['comunidad', 'tipo_centro', 'mes_renovacion'].forEach(function (n) {
      var valores = opciones(n);
      if (valores) campos[n] = { type: 'string', enum: valores };
    });
    herramientas.push({
      name: 'preparar_formulario_guia',
      title: 'Preparar el formulario de la guía',
      description: 'Rellena en la página la comunidad autónoma, el tipo de centro o el mes de renovación del formulario para pedir la guía gratis, y lo muestra. No envía nada: la persona tiene que escribir su email, decidir si quiere que la llame un mediador, aceptar o no los emails y pulsar el botón.',
      inputSchema: { type: 'object', properties: campos },
      annotations: { readOnlyHint: false, effectHint: 'modifies' },
      execute: function (datos) {
        datos = datos || {};
        var claves = Object.keys(datos);
        // Se valida todo antes de tocar nada
        for (var i = 0; i < claves.length; i++) {
          var c = Object.prototype.hasOwnProperty.call(campos, claves[i]) && campos[claves[i]];
          if (!c || c.enum.indexOf(datos[claves[i]]) < 0) return Promise.reject(new Error('Valor no válido en «' + claves[i] + '». No se ha cambiado nada.'));
        }
        claves.forEach(function (n) {
          form.elements[n].value = datos[n];
          form.elements[n].dispatchEvent(new Event('change', { bubbles: true }));
        });
        (document.getElementById('guia') || form).scrollIntoView();
        return Promise.resolve('Formulario preparado, sin enviar. Falta que la persona lo complete, elija sus consentimientos y pulse el botón.');
      }
    });
  }

  function registrar(contexto, herramienta) {
    try {
      var r = contexto.registerTool(herramienta);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* la web funciona igual sin WebMCP */ }
  }
  var antiguo = navigator.modelContext || document.modelContext;
  herramientas.forEach(function (h) {
    if (window.toolManager && window.toolManager.registerTool) {
      // Borrador actual (diciembre de 2026): descripción agrupada y resultado sin envolver
      registrar(window.toolManager, {
        name: h.name, execute: h.execute,
        naturalLanguageProperties: { title: h.title, description: h.description, inputSchema: h.inputSchema, annotations: { effectHint: h.annotations.effectHint } }
      });
    } else if (antiguo && antiguo.registerTool) {
      // Borrador anterior: propiedades sueltas y resultado con «content»
      registrar(antiguo, {
        name: h.name, title: h.title, description: h.description, inputSchema: h.inputSchema,
        annotations: { readOnlyHint: h.annotations.readOnlyHint },
        execute: function (datos) {
          return h.execute(datos).then(function (texto) { return { content: [{ type: 'text', text: texto }] }; });
        }
      });
    }
  });
})();
