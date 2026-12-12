/* Lanche Paiva: só mostra a notificação "Saiu para entrega". Não guarda páginas nem arquivos. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const id = (e.notification.data || {}).id || "", base = self.registration.scope;
  e.waitUntil((async () => {
    const abas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const aba = abas.find(c => c.url.startsWith(base) && !c.url.includes("painel"));
    if (aba) return aba.focus();
    return self.clients.openWindow(base + (id ? "?pedido=" + encodeURIComponent(id) : ""));
  })());
});
