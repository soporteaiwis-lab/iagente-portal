/* Única configuración fuera de la base de datos: dónde está la base de datos.
 * Abierto como archivo en tu PC (doble clic) = modo demostración: datos de ejemplo en este navegador.
 * Publicado en la web (o con servidor local) = base de datos real. No pongas claves en este archivo. */
window.CONFIG_APP = {
  API_URL: location.protocol === 'file:' ? '' :
    'https://script.google.com/macros/s/AKfycby9N_Ed0Yv5787V6FscP0YNj-qqY8wYS5Szc5-yMfp0zReH0v06cW8T7p6JR660qKugBw/exec'
};
