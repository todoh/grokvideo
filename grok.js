// grok.js
const app = {
    currentRatio: 'landscape', 
    currentVideoUrl: null, // Cambiado de BlobUrl a VideoUrl
    activeImageBase64: null,
    activeImageUrl: null,
    currentSeed: Math.floor(Math.random() * 1000000),

    init() {
        if (typeof auth !== 'undefined') {
            auth.init();
        }
        this.updateSeedDisplay();
    },

    setRatio(ratio) {
        this.currentRatio = ratio;
        document.querySelectorAll('.ratio-btn').forEach(b => b.classList.remove('active'));
        document.getElementById(`btn-${ratio}`).classList.add('active');
    },

    getFormatSpecs() {
        switch(this.currentRatio) {
            case 'portrait': return { w: 720, h: 1280 };
            case 'square': return { w: 1024, h: 1024 };
            case 'landscape': default: return { w: 1280, h: 720 };
        }
    },

    randomizeSeed() {
        this.currentSeed = Math.floor(Math.random() * 1000000);
        this.updateSeedDisplay();
    },

    updateSeedDisplay() {
        document.getElementById('seed-val').innerText = this.currentSeed;
    },

    /* --- IMAGENES --- */
    handleFile(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            this.activeImageBase64 = e.target.result;
            this.activeImageUrl = null;
            this.showImagePreview(this.activeImageBase64);
            document.getElementById('url-input').value = "";
        };
        reader.readAsDataURL(file);
    },

    handleUrl(url) {
        if(url.trim() !== "") {
            this.activeImageUrl = url;
            this.activeImageBase64 = null;
            this.showImagePreview(url);
            document.getElementById('file-input').value = "";
        } else {
            this.clearImage();
        }
    },

    showImagePreview(src) {
        const preview = document.getElementById('image-preview');
        const placeholder = document.getElementById('upload-placeholder');
        const clearBtn = document.getElementById('clear-img');
        
        preview.src = src;
        preview.style.display = 'block';
        placeholder.style.display = 'none';
        clearBtn.classList.remove('hidden');
    },

    clearImage(e) {
        if(e) e.stopPropagation();
        this.activeImageBase64 = null;
        this.activeImageUrl = null;
        document.getElementById('file-input').value = "";
        document.getElementById('url-input').value = "";
        
        document.getElementById('image-preview').style.display = 'none';
        document.getElementById('upload-placeholder').style.display = 'block';
        document.getElementById('clear-img').classList.add('hidden');
    },

    /* --- GENERACIÓN (SISTEMA OPENAI NUEVO) --- */
    async generate() {
        const promptInput = document.getElementById('prompt-input').value.trim();
        const prompt = promptInput || (this.activeImageBase64 || this.activeImageUrl ? "animate this image" : "");

        if (!prompt) {
            return alert("Escribe una descripción o sube una imagen.");
        }

        if (!auth.key) {
            return alert("Para usar el sistema nuevo de OpenAI (Grok), necesitas conectar Pollen arriba a la derecha.");
        }

        // UI Loading
        const btn = document.getElementById('btn-gen');
        const loader = document.getElementById('loader');
        const vid = document.getElementById('result-video');
        const placeholder = document.getElementById('placeholder-msg');
        const toolbar = document.getElementById('toolbar');
        
        // Specs
        const selectedModel = 'grok-video'; // También puedes probar 'luma' o 'kling'
        const duration = document.getElementById('duration-slider').value;
        const specs = this.getFormatSpecs();

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> ENVIANDO A GROK...';
        loader.classList.remove('hidden');
        vid.classList.add('hidden');
        placeholder.classList.add('hidden');
        toolbar.classList.remove('opacity-100');
        toolbar.classList.add('opacity-0', 'pointer-events-none');
        vid.pause();
        vid.src = "";

        try {
            // ENDPOINT OPENAI COMPATIBLE
            // Usamos 'text.pollinations.ai' que es el router nuevo estable
            const apiUrl = "https://text.pollinations.ai/openai/v1/images/generations";

            // Construcción del Payload estilo OpenAI
            const bodyPayload = {
                model: selectedModel,
                prompt: prompt,
                n: 1,
                size: `${specs.w}x${specs.h}`,
                seed: this.currentSeed,
                extra_body: { // Pollinations specifics
                    duration: parseInt(duration),
                    nologo: true
                }
            };

            // Si hay imagen, la inyectamos (Pollinations acepta base64 o URL en el campo 'image')
            if (this.activeImageBase64) {
                bodyPayload.image = this.activeImageBase64;
            } else if (this.activeImageUrl) {
                bodyPayload.image = this.activeImageUrl;
            }

            console.log("Enviando petición a Nuevo Sistema:", bodyPayload);

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${auth.key}` // Header estándar de OpenAI
                },
                body: JSON.stringify(bodyPayload)
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Fallo del servidor (${response.status}): ${errText}`);
            }

            // El sistema nuevo devuelve JSON, no Blob
            const data = await response.json();
            console.log("Respuesta recibida:", data);

            if (!data.data || !data.data[0] || !data.data[0].url) {
                throw new Error("El sistema no devolvió una URL válida de video.");
            }

            const videoUrl = data.data[0].url;
            this.currentVideoUrl = videoUrl;

            // Cargamos el video desde la URL remota
            vid.src = videoUrl;
            
            vid.onloadeddata = () => {
                loader.classList.add('hidden');
                vid.classList.remove('hidden');
                vid.play().catch(e => console.log("Autoplay bloqueado"));
                this.showToolbar();
                this.resetBtn(btn);
            };

            vid.onerror = () => {
                 // A veces la URL es una imagen si falla el video
                 console.log("Error al cargar media. Verificando tipo...");
                 loader.classList.add('hidden');
                 this.resetBtn(btn);
                 alert("Video generado, pero el navegador no pudo reproducirlo directamente. Usa el botón de descarga.");
                 this.showToolbar(); // Mostramos toolbar para que pueda descargar
            };

        } catch (e) {
            console.error(e);
            alert("Error: " + e.message);
            loader.classList.add('hidden');
            this.resetBtn(btn);
            placeholder.classList.remove('hidden');
        }
    },

    resetBtn(btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-clapperboard mr-2"></i> GENERAR VIDEO';
    },

    showToolbar() {
        const toolbar = document.getElementById('toolbar');
        toolbar.classList.remove('opacity-0', 'pointer-events-none');
        toolbar.classList.add('opacity-100', 'pointer-events-auto');
    },

    download() {
        if (!this.currentVideoUrl) return;
        const a = document.createElement('a');
        a.href = this.currentVideoUrl;
        a.download = `grok-video-${Date.now()}.mp4`;
        a.target = "_blank"; // Importante para descargas CORS
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    },

    openFull() {
         if (!this.currentVideoUrl) return;
         window.open(this.currentVideoUrl, '_blank');
    }
};

window.onload = () => app.init();