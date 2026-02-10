// login.js
const auth = {
    key: localStorage.getItem('pollinations_api_key'),
    init() {
        this.updateUI();

        // 1. Lógica para la ventana PRINCIPAL (escuchar mensaje del popup)
        window.addEventListener('message', (event) => {
            // Validamos origen y datos por seguridad
            if (event.data && event.data.type === 'POLLI_AUTH_SUCCESS' && event.data.key) {
                this.key = event.data.key;
                localStorage.setItem('pollinations_api_key', this.key);
                this.updateUI();
            }
        });

        // 2. Lógica para la ventana POPUP (detectar retorno y cerrarse)
        // Verificamos window.opener para saber si somos la ventana emergente
        if (window.opener) {
            let foundKey = null;

            // CORRECCIÓN: Pollinations devuelve la clave en el HASH (#api_key=...)
            // Tu captura muestra: .../index.html#api_key=sk_...
            if (window.location.hash.includes('api_key=')) {
                // Eliminamos el '#' inicial y parseamos
                const params = new URLSearchParams(window.location.hash.substring(1));
                foundKey = params.get('api_key');
            }
            // Fallback: buscar en query params (?key=...) por si acaso cambian la API
            else if (window.location.search.includes('key=')) {
                 const params = new URLSearchParams(window.location.search);
                 foundKey = params.get('key');
            }

            if (foundKey) {
                // Enviamos la clave a la ventana padre
                window.opener.postMessage({ type: 'POLLI_AUTH_SUCCESS', key: foundKey }, "*");
                // Cerramos esta ventana inmediatamente
                window.close();
                // Lanzamos error intencional para detener la carga de la app en el popup
                throw new Error("Autenticación completada. Cerrando ventana.");
            }
        }
    },
    login() {
        if (this.key) {
            if(confirm("¿Desconectar IA?")) {
                localStorage.removeItem('pollinations_api_key');
                this.key = null;
                this.updateUI();
            }
        } else {
            // Limpiamos el hash de la URL actual antes de enviarla como redirect
            const cleanUrl = window.location.href.split('#')[0];
            const redirectUrl = encodeURIComponent(cleanUrl); 
            
            // Abrimos el popup
            window.open(`https://enter.pollinations.ai/authorize?redirect_url=${redirectUrl}`, 'PollinationsAuth', `width=500,height=700`);
        }
    },
    updateUI() {
        const btn = document.getElementById('auth-btn');
        if (!btn) return; 
        if (this.key) {
            btn.innerHTML = '<i class="fa-solid fa-link mr-1"></i> CONECTADO';
            btn.className = "auth-btn auth-on";
        } else {
            btn.innerHTML = '<i class="fa-solid fa-plug mr-1"></i> CONECTAR POLLEN';
            btn.className = "auth-btn auth-off";
        }
    }
};

// Si el script carga después del DOM, iniciamos
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    auth.init();
}