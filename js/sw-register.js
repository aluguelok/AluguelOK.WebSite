// Service Worker (desabilitado e limpo em localhost/*.localhost para evitar cache obsoleto em dev)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        const h = (window.location.hostname || '').toLowerCase();
        const isLocal = h === 'localhost' || h === '127.0.0.1' || /\.(localhost|local)$/i.test(h);
        if (isLocal) {
            navigator.serviceWorker.getRegistrations().then(regs => {
                regs.forEach(reg => reg.unregister());
            });
            if ('caches' in window) {
                caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
            }
            return;
        }

        navigator.serviceWorker
            .register('/service-worker.js')
            .then(reg => console.log('Service Worker registrado:', reg.scope))
            .catch(err => console.error('Erro ao registrar Service Worker:', err));
    });
}
