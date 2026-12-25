/**
 * De link als deze klik in dit tabblad een andere pagina van de site opent, anders null.
 * Dus niet: een sprong op dezelfde pagina, bellen of mailen, een nieuw tabblad (ook met Ctrl of Cmd), een download,
 * of de reserveerknop (die opent een venster op de pagina zelf).
 */
export function naarAnderePagina(e) {
  const link = e.target.closest?.('a[href]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  if (link.origin !== location.origin || link.pathname === location.pathname) return null;
  if ((link.target && link.target !== '_self') || link.matches('[download], [data-reserveer]')) return null;
  return link;
}
