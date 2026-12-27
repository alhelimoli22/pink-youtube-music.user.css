
// ==UserScript==
// @name         YouTube Music - Pink Lyrics
// @namespace    PinkLyrics
// @version      1.2
// @description  Pink Lyrics Pastel Edition
// @match        https://music.youtube.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      lrclib.net
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    /* ==========================================
       CONFIGURACIÓN PREDETERMINADA
       ========================================== */

    const DEFAULT = {
        tamano: 30,
        grosor: 750,
        separacion: 22,
        opacidad: 0.35,
        desenfoque: 1.2,
        escala: 1.07,
        velocidad: 550,
        brillo: 12,
        ajuste: 0,
        progresiva: true,
        rebote: true,
        profundidad: true,
        espera: true,
        resplandor: true,
        autoscroll: true,
        colorActivo: '#000000',
        colorInactivo: '#6E5059',
        colorRosa: '#FF5C7A'
    };

    let config = {
        ...DEFAULT,
        ...GM_getValue('pinkLyricsConfig12', {})
    };

    /* ==========================================
       VARIABLES INTERNAS
       ========================================== */

    let cancionActual = '';
    let letras = [];
    let elementos = [];
    let versoActivo = -2;
    let contenedor = null;
    let areaLetras = null;
    let panelOriginal = null;
    let originalOculto = null;
    let panelConfig = null;
    let puntos = null;
    let solicitud = 0;
    let estado = '';
    let esperaActiva = false;
    let ultimaInteraccion = 0;
    let offsets = GM_getValue('pinkLyricsOffsets12', {});

    const cache = new Map();

    const movimientoReducido = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    /* ==========================================
       ESTILOS EXCLUSIVOS DE PINK LYRICS
       ========================================== */

    const estilos = document.createElement('style');

    estilos.textContent = `

        #pink-lyrics {
            position: relative;
            width: 100%;
            min-height: 180px;
            box-sizing: border-box;
            background: transparent !important;
            font-family: "YouTube Sans",
                         "Segoe UI",
                         Arial,
                         sans-serif;
            color: #000000;
            isolation: isolate;
        }

        .pink-original-hidden {
            display: none !important;
        }

        /* Barra superior */

        #pink-lyrics .pink-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            height: 42px;
            padding: 0 12px;
            box-sizing: border-box;
            color: #925363;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1.5px;
        }

        #pink-lyrics button {
            font-family: inherit;
            cursor: pointer;
        }

        #pink-lyrics .pink-icon-button {
            border: 1px solid #FFC4CF !important;
            border-radius: 10px !important;
            background: #FFFFFF !important;
            color: #925363 !important;
            width: 32px;
            height: 30px;
            font-size: 17px;
            display: grid;
            place-items: center;
            transition: transform 200ms ease;
        }

        #pink-lyrics .pink-icon-button:hover {
            background: #FFB8C5 !important;
            transform: scale(1.08);
        }

        /* Área de desplazamiento */

        #pink-lyrics .pink-scroll {
            position: relative;
            height: calc(100% - 42px);
            width: 100%;
            overflow-y: auto;
            overflow-x: hidden;
            box-sizing: border-box;
            scrollbar-width: none;
            overscroll-behavior: contain;
            padding: 0 24px;

            mask-image: linear-gradient(
                to bottom,
                transparent,
                black 9%,
                black 91%,
                transparent
            );
        }

        #pink-lyrics .pink-scroll::-webkit-scrollbar {
            display: none;
        }

        #pink-lyrics .pink-spacer {
            height: 0px;
            pointer-events: none;
        }

        /* Versos */

        #pink-lyrics .pink-line {
            display: block;
            width: 100%;
            box-sizing: border-box;

            font-size: var(--pl-size);
            font-weight: var(--pl-weight);
            line-height: 1.45;
            letter-spacing: -0.5px;

            color: var(--pl-inactive) !important;

            margin: 0 0 var(--pl-gap);
            padding: 8px 5px;

            opacity: var(--pl-opacity);
            filter: blur(var(--pl-blur));

            transform: scale(0.97);
            transform-origin: left center;

            border-radius: 10px;
            cursor: pointer;

            transition:
                opacity var(--pl-speed) ease,
                filter var(--pl-speed) ease,
                transform var(--pl-speed)
                    cubic-bezier(.2,.8,.2,1),
                color var(--pl-speed) ease,
                background-color 180ms ease;
        }

        #pink-lyrics .pink-text {
            display: inline;
            overflow-wrap: anywhere;
        }

        /* Verso activo */

        #pink-lyrics .pink-line.active {
            color: var(--pl-active) !important;
            opacity: 1 !important;
            filter: none !important;
            transform: scale(var(--pl-scale));
            font-weight: 850;
        }

        /* Brillo rosa */

        #pink-lyrics.glow-enabled .pink-line.active {
            text-shadow:
                0 0 var(--pl-glow)
                rgba(255, 92, 122, 0.40);
        }

        /* Animación progresiva */

        #pink-lyrics.progress-enabled
        .pink-line.active .pink-text {

            background-image: linear-gradient(
                90deg,
                var(--pl-active) 0%,
                var(--pl-active) var(--progress, 0%),
                var(--pl-pink) var(--progress, 0%),
                var(--pl-inactive)
                    calc(var(--progress, 0%) + 8%)
            ) !important;

            background-clip: text !important;
            -webkit-background-clip: text !important;
            color: transparent !important;
            -webkit-text-fill-color: transparent !important;
        }

        /* Rebote suave */

        #pink-lyrics.bounce-enabled
        .pink-line.active {
            animation: pinkBounce12
                var(--pl-speed)
                cubic-bezier(.2,.8,.3,1.2)
                both;
        }

        @keyframes pinkBounce12 {
            0% {
                transform: scale(0.97)
                           translateY(4px);
            }

            60% {
                transform:
                    scale(calc(var(--pl-scale) + 0.025))
                    translateY(-2px);
            }

            100% {
                transform:
                    scale(var(--pl-scale))
                    translateY(0);
            }
        }

        /* Interacción */

        #pink-lyrics .pink-line:hover,
        #pink-lyrics .pink-line:focus-visible {
            opacity: 1 !important;
            filter: none !important;
            background-color:
                rgba(255, 158, 176, 0.20) !important;
        }

        #pink-lyrics .pink-line:focus-visible {
            outline: 2px solid #FF5C7A;
        }

        /* Puntos durante pausas instrumentales */

        #pink-lyrics .pink-wait {
            display: none;
            align-items: center;
            justify-content: flex-start;
            gap: 10px;
            min-height: 55px;
            padding: 12px;
            box-sizing: border-box;
        }

        #pink-lyrics .pink-wait.visible {
            display: flex;
        }

        #pink-lyrics .pink-dot {
            display: block;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            background: var(--pl-pink);
            box-shadow:
                0 0 12px rgba(255, 92, 122, .35);
            animation: pinkWaiting12 1.5s
                ease-in-out infinite;
        }

        #pink-lyrics .pink-dot:nth-child(2) {
            animation-delay: 0.2s;
        }

        #pink-lyrics .pink-dot:nth-child(3) {
            animation-delay: 0.4s;
        }

        @keyframes pinkWaiting12 {
            0%, 100% {
                opacity: 0.25;
                transform: translateY(0) scale(.8);
            }

            50% {
                opacity: 1;
                transform: translateY(-7px) scale(1.15);
            }
        }

        #pink-lyrics.paused .pink-dot {
            animation-play-state: paused;
        }

        /* Créditos */

        #pink-lyrics .pink-credit {
            padding: 20px 5px;
            font-size: 11px;
            font-weight: 400;
            color: #925363 !important;
        }

        /* Panel de configuración */

        #pink-lyrics .pink-settings {
            position: absolute;
            z-index: 100;
            top: 44px;
            right: 8px;

            width: min(330px, calc(100% - 16px));
            max-height: calc(100% - 52px);
            overflow-y: auto;

            box-sizing: border-box;
            padding: 18px;

            background: #FFF5F7 !important;
            color: #2B1B20 !important;

            border: 1px solid #FFB8C5;
            border-radius: 18px;

            box-shadow:
                0 8px 30px rgba(110, 80, 89, .18);

            scrollbar-width: thin;
            scrollbar-color: #FF9EB0 transparent;
        }

        #pink-lyrics .pink-settings[hidden] {
            display: none !important;
        }

        #pink-lyrics .pink-settings-title {
            font-size: 17px;
            font-weight: 800;
            color: #B8335A !important;
            margin-bottom: 5px;
        }

        #pink-lyrics .pink-settings-subtitle {
            font-size: 11px;
            color: #925363 !important;
            margin-bottom: 18px;
        }

        #pink-lyrics .pink-setting-row {
            margin-bottom: 15px;
            font-size: 12px;
            color: #2B1B20 !important;
        }

        #pink-lyrics .pink-setting-label {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 7px;
            font-weight: 600;
        }

        #pink-lyrics input[type="range"] {
            width: 100%;
            margin: 0;
            accent-color: #FF5C7A;
            cursor: pointer;
        }

        #pink-lyrics input[type="checkbox"] {
            width: 16px;
            height: 16px;
            accent-color: #FF5C7A;
            cursor: pointer;
        }

        #pink-lyrics input[type="color"] {
            width: 40px;
            height: 24px;
            padding: 0;
            border: none;
            background: transparent;
            cursor: pointer;
        }

        #pink-lyrics .pink-setting-divider {
            border: 0;
            border-top: 1px solid #FFC4CF;
            margin: 16px 0;
        }

        #pink-lyrics .pink-sync-buttons {
            display: flex;
            gap: 5px;
            margin-top: 8px;
        }

        #pink-lyrics .pink-action {
            flex: 1;
            border: 1px solid #FFB8C5 !important;
            border-radius: 9px !important;
            padding: 8px 5px;
            background: #FFE6EA !important;
            color: #2B1B20 !important;
            font-size: 11px;
            font-weight: 600;
        }

        #pink-lyrics .pink-action:hover {
            background: #FFB8C5 !important;
        }

        #pink-lyrics .pink-reset {
            width: 100%;
            margin-top: 8px;
            background: #FFB8C5 !important;
        }

        #pink-lyrics .pink-note {
            font-size: 10px;
            line-height: 1.5;
            color: #925363 !important;
            margin-top: 8px;
        }

        @media (prefers-reduced-motion: reduce) {
            #pink-lyrics *,
            #pink-lyrics .pink-line.active {
                animation: none !important;
                transition: none !important;
                scroll-behavior: auto !important;
            }
        }

    `;

    document.head.appendChild(estilos);

    /* ==========================================
       GUARDAR CONFIGURACIÓN
       ========================================== */

    function guardarConfig() {
        GM_setValue('pinkLyricsConfig12', config);
        aplicarConfig();
    }

    function aplicarConfig() {

        if (!contenedor) return;

        const variables = {
            '--pl-size': config.tamano + 'px',
            '--pl-weight': config.grosor,
            '--pl-gap': config.separacion + 'px',
            '--pl-opacity': config.opacidad,
            '--pl-blur': config.desenfoque + 'px',
            '--pl-scale': config.escala,
            '--pl-speed': config.velocidad + 'ms',
            '--pl-glow': config.brillo + 'px',
            '--pl-active': config.colorActivo,
            '--pl-inactive': config.colorInactivo,
            '--pl-pink': config.colorRosa
        };

        Object.entries(variables).forEach(
            ([nombre, valor]) => {
                contenedor.style.setProperty(
                    nombre,
                    String(valor)
                );
            }
        );

        contenedor.classList.toggle(
            'progress-enabled',
            config.progresiva
        );

        contenedor.classList.toggle(
            'bounce-enabled',
            config.rebote
        );

        contenedor.classList.toggle(
            'glow-enabled',
            config.resplandor
        );

        actualizarProfundidad(versoActivo);
    }

    /* ==========================================
       DETECTAR PESTAÑA LETRA
       ========================================== */

    function pestanaLetraActiva() {

        const pestanas = document.querySelectorAll(
            'ytmusic-player-page tp-yt-paper-tab'
        );

        return Array.from(pestanas).some(tab => {

            const nombre = tab.textContent
                .trim()
                .toLowerCase();

            const seleccionada =
                tab.getAttribute('aria-selected') === 'true' ||
                tab.classList.contains('iron-selected');

            return seleccionada && (
                nombre === 'letra' ||
                nombre === 'letras' ||
                nombre === 'lyrics'
            );
        });
    }

    /* ==========================================
       DETECTAR REPRODUCTOR Y CANCIÓN
       ========================================== */

    function obtenerVideo() {

        return document.querySelector(
            'video.html5-main-video'
        ) || document.querySelector('video');
    }

    function obtenerCancion() {

        const metadata = navigator.mediaSession?.metadata;

        const barra = document.querySelector(
            'ytmusic-player-bar'
        );

        const titulo =
            metadata?.title ||
            barra?.querySelector('.title')
                ?.textContent?.trim();

        const artista =
            metadata?.artist ||
            barra?.querySelector('.byline a')
                ?.textContent?.trim();

        const album = metadata?.album || '';

        const duracion = obtenerVideo()?.duration;

        if (
            !titulo ||
            !artista ||
            !Number.isFinite(duracion) ||
            duracion <= 0
        ) {
            return null;
        }

        return {
            titulo,
            artista,
            album,
            duracion: Math.round(duracion)
        };
    }

    function identificar(cancion) {

        return [
            cancion.titulo,
            cancion.artista,
            cancion.duracion
        ].join('|');
    }

    /* ==========================================
       CONSULTAR LRCLIB
       ========================================== */

    function solicitarJSON(url) {

        return new Promise((resolve, reject) => {

            GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: 15000,

                headers: {
                    Accept: 'application/json'
                },

                onload: respuesta => {

                    if (
                        respuesta.status < 200 ||
                        respuesta.status >= 300
                    ) {
                        reject(new Error(
                            'HTTP ' + respuesta.status
                        ));
                        return;
                    }

                    try {
                        resolve(JSON.parse(
                            respuesta.responseText
                        ));
                    } catch (error) {
                        reject(error);
                    }
                },

                onerror: reject,
                ontimeout: reject
            });
        });
    }

    async function buscarLetras(cancion) {

        const id = identificar(cancion);

        if (cache.has(id)) {
            return cache.get(id);
        }

        const parametros = new URLSearchParams({
            track_name: cancion.titulo,
            artist_name: cancion.artista,
            duration: String(cancion.duracion)
        });

        if (cancion.album) {
            parametros.set(
                'album_name',
                cancion.album
            );
        }

        let resultado = null;

        try {

            const datos = await solicitarJSON(
                'https://lrclib.net/api/get?' +
                parametros.toString()
            );

            resultado = datos.syncedLyrics || null;

        } catch (error) {
            console.log(
                'Pink Lyrics: buscando alternativas'
            );
        }

        if (!resultado) {

            try {

                const consulta = new URLSearchParams({
                    track_name: cancion.titulo,
                    artist_name: cancion.artista
                });

                const datos = await solicitarJSON(
                    'https://lrclib.net/api/search?' +
                    consulta.toString()
                );

                const normalizar = texto =>
                    String(texto || '')
                        .normalize('NFKC')
                        .trim()
                        .toLowerCase();

                if (Array.isArray(datos)) {

                    const coincidencias = datos.filter(
                        item =>
                            item.syncedLyrics &&
                            normalizar(item.trackName) ===
                                normalizar(cancion.titulo) &&
                            normalizar(item.artistName) ===
                                normalizar(cancion.artista) &&
                            Math.abs(
                                Number(item.duration) -
                                cancion.duracion
                            ) <= 4
                    );

                    coincidencias.sort(
                        (a, b) =>
                            Math.abs(
                                a.duration - cancion.duracion
                            ) -
                            Math.abs(
                                b.duration - cancion.duracion
                            )
                    );

                    resultado =
                        coincidencias[0]?.syncedLyrics ||
                        null;
                }

            } catch (error) {
                console.log(
                    'Pink Lyrics: sin letras sincronizadas'
                );
            }
        }

        if (resultado) {
            cache.set(id, resultado);

            if (cache.size > 50) {
                cache.delete(
                    cache.keys().next().value
                );
            }
        }

        return resultado;
    }

    /* ==========================================
       PROCESAR FORMATO LRC
       ========================================== */

    function procesarLRC(texto) {

        const resultado = [];

        const offset = Number(
            texto.match(
                /\[offset:([+-]?\d+)\]/i
            )?.[1] || 0
        ) / 1000;

        texto.split(/\r?\n/).forEach(linea => {

            const marcas = Array.from(
                linea.matchAll(
                    /\[(\d+):(\d+(?:[.,]\d+)?)\]/g
                )
            );

            const contenido = linea
                .replace(
                    /\[(\d+):(\d+(?:[.,]\d+)?)\]/g,
                    ''
                )
                .replace(
                    /<\d+:\d+(?:[.,]\d+)?>/g,
                    ''
                )
                .trim();

            marcas.forEach(marca => {

                const tiempo =
                    Number(marca[1]) * 60 +
                    Number(marca[2].replace(',', '.')) +
                    offset;

                resultado.push({
                    tiempo: Math.max(0, tiempo),
                    texto: contenido,
                    silencio: !contenido
                });
            });
        });

        return resultado.sort(
            (a, b) => a.tiempo - b.tiempo
        );
    }

    /* ==========================================
       LOCALIZAR PANEL ORIGINAL
       ========================================== */

    function obtenerOriginal() {

        const panel = document.querySelector(
            'ytmusic-player-page #side-panel'
        );

        if (!panel) return null;

        const originales = panel.querySelectorAll(
            'ytmusic-description-shelf-renderer,' +
            'ytmusic-timed-lyrics-renderer,' +
            'ytmusic-lyrics-renderer'
        );

        return Array.from(originales).find(
            elemento =>
                elemento.getClientRects().length > 0
        ) || null;
    }

    /* ==========================================
       RESTAURAR LETRAS ORIGINALES
       ========================================== */

    function limpiarLetras() {

        if (originalOculto) {
            originalOculto.classList.remove(
                'pink-original-hidden'
            );
        }

        contenedor?.remove();

        contenedor = null;
        areaLetras = null;
        panelOriginal = null;
        originalOculto = null;
        panelConfig = null;
        puntos = null;
        elementos = [];

        versoActivo = -2;
        esperaActiva = false;
    }

    /* ==========================================
       CREAR ELEMENTOS
       ========================================== */

    function crearElemento(
        etiqueta,
        clase,
        texto
    ) {

        const elemento =
            document.createElement(etiqueta);

        if (clase) {
            elemento.className = clase;
        }

        if (texto !== undefined) {
            elemento.textContent = texto;
        }

        return elemento;
    }

    function crearBoton(texto, clase, accion) {

        const boton = crearElemento(
            'button',
            clase,
            texto
        );

        boton.type = 'button';

        boton.addEventListener(
            'click',
            evento => {
                evento.stopPropagation();
                accion();
            }
        );

        return boton;
    }

    /* ==========================================
       PANEL DE CONFIGURACIÓN
       ========================================== */

    function crearPanelConfig() {

        panelConfig = crearElemento(
            'div',
            'pink-settings'
        );

        panelConfig.hidden = true;

        panelConfig.addEventListener(
            'keydown',
            evento => {
                evento.stopPropagation();

                if (evento.key === 'Escape') {
                    panelConfig.hidden = true;
                }
            }
        );

        contenedor.appendChild(panelConfig);

        construirAjustes();
    }

    function construirAjustes() {

        if (!panelConfig) return;

        panelConfig.replaceChildren();

        panelConfig.appendChild(
            crearElemento(
                'div',
                'pink-settings-title',
                '♡ Pink Lyrics 1.2'
            )
        );

        panelConfig.appendChild(
            crearElemento(
                'div',
                'pink-settings-subtitle',
                'Pastel Edition · Personalización'
            )
        );

        function slider(
            titulo,
            clave,
            min,
            max,
            paso,
            formato
        ) {

            const fila = crearElemento(
                'div',
                'pink-setting-row'
            );

            const etiqueta = crearElemento(
                'label',
                'pink-setting-label'
            );

            const nombre = crearElemento(
                'span',
                '',
                titulo
            );

            const valor = crearElemento(
                'span',
                '',
                formato(config[clave])
            );

            const input =
                document.createElement('input');

            input.type = 'range';
            input.min = min;
            input.max = max;
            input.step = paso;
            input.value = config[clave];

            input.setAttribute(
                'aria-label',
                titulo
            );

            etiqueta.append(nombre, valor);

            input.addEventListener('input', () => {

                config[clave] = Number(input.value);

                valor.textContent =
                    formato(config[clave]);

                guardarConfig();
            });

            fila.append(etiqueta, input);

            panelConfig.appendChild(fila);
        }

        function interruptor(titulo, clave) {

            const fila = crearElemento(
                'label',
                'pink-setting-label pink-setting-row'
            );

            const nombre = crearElemento(
                'span',
                '',
                titulo
            );

            const input =
                document.createElement('input');

            input.type = 'checkbox';
            input.checked = config[clave];

            input.addEventListener('change', () => {

                config[clave] = input.checked;

                guardarConfig();
            });

            fila.append(nombre, input);

            panelConfig.appendChild(fila);
        }

        function selectorColor(titulo, clave) {

            const fila = crearElemento(
                'label',
                'pink-setting-label pink-setting-row'
            );

            const nombre = crearElemento(
                'span',
                '',
                titulo
            );

            const input =
                document.createElement('input');

            input.type = 'color';
            input.value = config[clave];

            input.addEventListener('input', () => {

                config[clave] = input.value;

                guardarConfig();
            });

            fila.append(nombre, input);

            panelConfig.appendChild(fila);
        }

        slider(
            'Tamaño de letra',
            'tamano', 18, 45, 1,
            v => v + ' px'
        );

        slider(
            'Grosor de letra',
            'grosor', 400, 900, 50,
            v => String(v)
        );

        slider(
            'Separación de versos',
            'separacion', 5, 50, 1,
            v => v + ' px'
        );

        slider(
            'Opacidad inactiva',
            'opacidad', .1, 1, .05,
            v => Math.round(v * 100) + '%'
        );

        slider(
            'Desenfoque',
            'desenfoque', 0, 4, .1,
            v => v.toFixed(1) + ' px'
        );

        slider(
            'Escala del verso activo',
            'escala', 1, 1.2, .01,
            v => Math.round(v * 100) + '%'
        );

        slider(
            'Duración de transición',
            'velocidad', 150, 1200, 50,
            v => v + ' ms'
        );

        slider(
            'Intensidad del brillo',
            'brillo', 0, 30, 1,
            v => v + ' px'
        );

        panelConfig.appendChild(
            crearElemento(
                'hr',
                'pink-setting-divider'
            )
        );

        interruptor(
            'Animación progresiva',
            'progresiva'
        );

        interruptor(
            'Efecto de rebote',
            'rebote'
        );

        interruptor(
            'Efecto de profundidad',
            'profundidad'
        );

        interruptor(
            'Puntos instrumentales',
            'espera'
        );

        interruptor(
            'Brillo rosa',
            'resplandor'
        );

        interruptor(
            'Desplazamiento automático',
            'autoscroll'
        );

        panelConfig.appendChild(
            crearElemento(
                'hr',
                'pink-setting-divider'
            )
        );

        selectorColor(
            'Color del verso activo',
            'colorActivo'
        );

        selectorColor(
            'Color de versos inactivos',
            'colorInactivo'
        );

        selectorColor(
            'Color de acento',
            'colorRosa'
        );

        panelConfig.appendChild(
            crearElemento(
                'hr',
                'pink-setting-divider'
            )
        );

        /* Ajuste individual por canción */

        const etiquetaSync = crearElemento(
            'div',
            'pink-setting-label'
        );

        const tituloSync = crearElemento(
            'span',
            '',
            'Sincronización'
        );

        const valorSync = crearElemento(
            'span',
            '',
            ''
        );

        etiquetaSync.append(
            tituloSync,
            valorSync
        );

        panelConfig.appendChild(etiquetaSync);

        function actualizarValorSync() {

            const valor =
                Number(offsets[cancionActual] || 0);

            valorSync.textContent =
                (valor > 0 ? '+' : '') +
                valor.toFixed(2) + ' s';
        }

        function cambiarOffset(cantidad) {

            const actual =
                Number(offsets[cancionActual] || 0);

            const nuevo = cantidad === null
                ? 0
                : Math.max(
                    -30,
                    Math.min(
                        30,
                        Math.round(
                            (actual + cantidad) * 100
                        ) / 100
                    )
                );

            offsets[cancionActual] = nuevo;

            GM_setValue(
                'pinkLyricsOffsets12',
                offsets
            );

            actualizarValorSync();

            versoActivo = -2;
        }

        const botonesSync = crearElemento(
            'div',
            'pink-sync-buttons'
        );

        botonesSync.append(

            crearBoton(
                '-0.5 s',
                'pink-action',
                () => cambiarOffset(-.5)
            ),

            crearBoton(
                '-0.1 s',
                'pink-action',
                () => cambiarOffset(-.1)
            ),

            crearBoton(
                '0',
                'pink-action',
                () => cambiarOffset(null)
            ),

            crearBoton(
                '+0.1 s',
                'pink-action',
                () => cambiarOffset(.1)
            ),

            crearBoton(
                '+0.5 s',
                'pink-action',
                () => cambiarOffset(.5)
            )
        );

        panelConfig.appendChild(botonesSync);

        panelConfig.appendChild(
            crearElemento(
                'div',
                'pink-note',
                'Positivo: adelanta la letra. ' +
                'Negativo: retrasa la letra. ' +
                'El ajuste se guarda por canción.'
            )
        );

        actualizarValorSync();

        panelConfig.appendChild(

            crearBoton(
                'Restablecer configuración',
                'pink-action pink-reset',
                () => {

                    config = { ...DEFAULT };

                    guardarConfig();

                    construirAjustes();
                }
            )
        );

        panelConfig.appendChild(

            crearBoton(
                'Cerrar configuración ♡',
                'pink-action pink-reset',
                () => {
                    panelConfig.hidden = true;
                }
            )
        );
    }

    /* ==========================================
       DESPLAZAMIENTO SUAVE PERSONALIZADO
       ========================================== */

    let animacionScroll = 0;

    function centrarElemento(elemento, inmediato) {

        if (
            !elemento ||
            !areaLetras ||
            !config.autoscroll
        ) {
            return;
        }

        if (
            !inmediato &&
            Date.now() - ultimaInteraccion < 4000
        ) {
            return;
        }

        const area = areaLetras;

        const destino =
            elemento.getBoundingClientRect().top -
            area.getBoundingClientRect().top +
            area.scrollTop -
            area.clientHeight / 2 +
            elemento.offsetHeight / 2;

        const objetivo = Math.max(
            0,
            Math.min(
                destino,
                area.scrollHeight - area.clientHeight
            )
        );

        cancelAnimationFrame(animacionScroll);

        if (
            inmediato ||
            movimientoReducido.matches
        ) {
            area.scrollTop = objetivo;
            return;
        }

        const inicio = area.scrollTop;

        const distancia = objetivo - inicio;

        const duracion = config.velocidad;

        const tiempoInicial = performance.now();

        function animar(ahora) {

            if (
                !area.isConnected ||
                area !== areaLetras
            ) {
                return;
            }

            const progreso = Math.min(
                1,
                (ahora - tiempoInicial) / duracion
            );

            const curva =
                1 - Math.pow(1 - progreso, 3);

            area.scrollTop =
                inicio + distancia * curva;

            if (progreso < 1) {
                animacionScroll =
                    requestAnimationFrame(animar);
            }
        }

        animacionScroll =
            requestAnimationFrame(animar);
    }

    /* ==========================================
       CREAR PINK LYRICS
       ========================================== */

    function mostrarLetras() {

        if (
            !letras.some(v => !v.silencio) ||
            !pestanaLetraActiva()
        ) {
            return;
        }

        const original = obtenerOriginal();

        if (!original?.parentElement) {
            return;
        }

        limpiarLetras();

        panelOriginal = original.parentElement;

        originalOculto = original;

        contenedor = crearElemento(
            'div',
            ''
        );

        contenedor.id = 'pink-lyrics';

        contenedor.setAttribute(
            'aria-label',
            'Pink Lyrics: letras sincronizadas'
        );

        const alturaOriginal =
            original.getBoundingClientRect().height;

        const alturaDisponible = Math.max(
            180,
            Math.min(
                alturaOriginal ||
                    window.innerHeight * .65,
                window.innerHeight * .72
            )
        );

        contenedor.style.height =
            alturaDisponible + 'px';

        /* Barra superior */

        const toolbar = crearElemento(
            'div',
            'pink-toolbar'
        );

        toolbar.appendChild(
            crearElemento(
                'span',
                '',
                '♡ PINK LYRICS 1.2'
            )
        );

        const ajustes = crearBoton(
            '⚙',
            'pink-icon-button',
            () => {
                panelConfig.hidden =
                    !panelConfig.hidden;
            }
        );

        ajustes.title =
            'Configurar Pink Lyrics';

        ajustes.setAttribute(
            'aria-label',
            'Configurar Pink Lyrics'
        );

        toolbar.appendChild(ajustes);

        contenedor.appendChild(toolbar);

        /* Área de versos */

        areaLetras = crearElemento(
            'div',
            'pink-scroll'
        );

        contenedor.appendChild(areaLetras);

        const espacioSuperior = crearElemento(
            'div',
            'pink-spacer'
        );

        areaLetras.appendChild(espacioSuperior);

        /* Puntos de espera */

        puntos = crearElemento(
            'div',
            'pink-wait'
        );

        puntos.setAttribute(
            'aria-label',
            'Pausa instrumental'
        );

        for (let i = 0; i < 3; i++) {

            puntos.appendChild(
                crearElemento(
                    'span',
                    'pink-dot'
                )
            );
        }

        areaLetras.appendChild(puntos);

        /* Crear cada verso */

        elementos = letras.map((verso, indice) => {

            if (verso.silencio) {
                return null;
            }

            const elemento = crearElemento(
                'div',
                'pink-line'
            );

            const texto = crearElemento(
                'span',
                'pink-text',
                verso.texto
            );

            elemento.appendChild(texto);

            elemento.tabIndex = 0;

            elemento.setAttribute(
                'role',
                'button'
            );

            elemento.dataset.index = indice;

            function saltarAlVerso() {

                const video = obtenerVideo();

                if (!video) return;

                const ajuste =
                    Number(
                        offsets[cancionActual] || 0
                    ) + config.ajuste;

                video.currentTime = Math.max(
                    0,
                    verso.tiempo - ajuste
                );

                ultimaInteraccion = 0;

                versoActivo = -2;
            }

            elemento.addEventListener(
                'click',
                saltarAlVerso
            );

            elemento.addEventListener(
                'keydown',
                evento => {

                    if (
                        evento.key === 'Enter' ||
                        evento.key === ' '
                    ) {
                        evento.preventDefault();
                        evento.stopPropagation();

                        saltarAlVerso();
                    }
                }
            );

            areaLetras.appendChild(elemento);

            return elemento;
        });

        areaLetras.appendChild(
            crearElemento(
                'div',
                'pink-credit',
                '♡ Pink Lyrics · Letras de LRCLIB'
            )
        );

        const espacioInferior = crearElemento(
            'div',
            'pink-spacer'
        );

        areaLetras.appendChild(espacioInferior);

        /* Permitir desplazamiento manual */

        function interaccionManual() {

            ultimaInteraccion = Date.now();

            cancelAnimationFrame(animacionScroll);
        }

        areaLetras.addEventListener(
            'wheel',
            interaccionManual,
            { passive: true }
        );

        areaLetras.addEventListener(
            'touchstart',
            interaccionManual,
            { passive: true }
        );

        /* Insertar sin alterar otros paneles */

        panelOriginal.appendChild(contenedor);

        original.classList.add(
            'pink-original-hidden'
        );

        const espacio =
            Math.round(areaLetras.clientHeight * .4);

        espacioSuperior.style.height =
            espacio + 'px';

        espacioInferior.style.height =
            espacio + 'px';

        crearPanelConfig();

        aplicarConfig();

        versoActivo = -2;

        console.log(
            '🌸 Pink Lyrics 1.2: letras cargadas'
        );
    }

    /* ==========================================
       EFECTO DE PROFUNDIDAD
       ========================================== */

    function actualizarProfundidad(indice) {

        elementos.forEach((elemento, i) => {

            if (!elemento) return;

            const activo =
                i === indice && !esperaActiva;

            elemento.classList.toggle(
                'active',
                activo
            );

            if (activo) {

                elemento.style.opacity = '1';
                elemento.style.filter = 'none';

                elemento.setAttribute(
                    'aria-current',
                    'true'
                );

                return;
            }

            elemento.removeAttribute(
                'aria-current'
            );

            const distancia = Math.abs(
                i - Math.max(0, indice)
            );

            if (config.profundidad) {

                const opacidad = Math.max(
                    .12,
                    Math.min(
                        .85,
                        config.opacidad +
                        .20 -
                        Math.max(0, distancia - 1) * .10
                    )
                );

                const blur = Math.min(
                    5,
                    config.desenfoque *
                    Math.max(.25, distancia * .5)
                );

                elemento.style.opacity =
                    String(opacidad);

                elemento.style.filter =
                    'blur(' + blur + 'px)';

            } else {

                elemento.style.opacity =
                    String(config.opacidad);

                elemento.style.filter =
                    'blur(' +
                    config.desenfoque +
                    'px)';
            }
        });
    }

    /* ==========================================
       SINCRONIZACIÓN Y ANIMACIONES
       ========================================== */

    function sincronizarLetras() {

        if (
            !contenedor?.isConnected ||
            !letras.length ||
            !pestanaLetraActiva()
        ) {
            return;
        }

        const video = obtenerVideo();

        if (!video) return;

        contenedor.classList.toggle(
            'paused',
            video.paused
        );

        const tiempo =
            video.currentTime +
            Number(offsets[cancionActual] || 0) +
            config.ajuste;

        let indice = -1;

        for (let i = 0; i < letras.length; i++) {

            if (tiempo >= letras[i].tiempo) {
                indice = i;
            } else {
                break;
            }
        }

        const actual = letras[indice];

        const siguiente = letras[indice + 1];

        const duracionVerso = actual
            ? Math.max(
                .1,
                (siguiente?.tiempo ||
                    video.duration ||
                    actual.tiempo + 4) -
                actual.tiempo
            )
            : 0;

        const tiempoTranscurrido = actual
            ? tiempo - actual.tiempo
            : 0;

        /* Detectar pausas instrumentales.

           Si el LRC no marca silencios,
           se estima una pausa cuando existe
           un intervalo muy largo entre versos.
        */

        const pausaInicial =
            indice < 0 &&
            letras[0].tiempo - tiempo > 1;

        const pausaMarcada =
            Boolean(actual?.silencio);

        const pausaEstimada =
            Boolean(
                actual &&
                !actual.silencio &&
                siguiente &&
                duracionVerso >= 12 &&
                tiempoTranscurrido >=
                    Math.min(
                        8,
                        duracionVerso * .55
                    ) &&
                siguiente.tiempo - tiempo > 1
            );

        const esperando =
            config.espera &&
            (
                pausaInicial ||
                pausaMarcada ||
                pausaEstimada
            );

        const cambio =
            indice !== versoActivo ||
            esperando !== esperaActiva;

        versoActivo = indice;

        esperaActiva = esperando;

        if (cambio) {

            actualizarProfundidad(indice);

            puntos.classList.toggle(
                'visible',
                esperando
            );

            if (esperando) {

                /* Colocar los puntos antes
                   del próximo verso visible. */

                let proximo = null;

                for (
                    let i = indice + 1;
                    i < elementos.length;
                    i++
                ) {
                    if (elementos[i]) {
                        proximo = elementos[i];
                        break;
                    }
                }

                if (proximo) {
                    areaLetras.insertBefore(
                        puntos,
                        proximo
                    );
                } else {
                    areaLetras.appendChild(puntos);
                }

                centrarElemento(puntos, false);

            } else {

                centrarElemento(
                    elementos[indice],
                    false
                );
            }
        }

        /* Relleno progresivo del verso.

           LRCLIB normalmente proporciona
           marcas por verso, no por palabra.

           Por eso el avance se interpola
           entre dos marcas de tiempo.
        */

        const elementoActivo =
            elementos[indice];

        if (
            elementoActivo &&
            actual &&
            !esperando
        ) {

            const duracionAnimacion =
                Math.max(
                    .1,
                    pausaEstimada
                        ? Math.min(duracionVerso, 8)
                        : duracionVerso >= 12 &&
                          config.espera
                            ? Math.min(
                                8,
                                duracionVerso * .55
                            )
                            : duracionVerso
                );

            const progreso = Math.max(
                0,
                Math.min(
                    1,
                    tiempoTranscurrido /
                    duracionAnimacion
                )
            );

            elementoActivo.style.setProperty(
                '--progress',
                (progreso * 100).toFixed(2) + '%'
            );
        }
    }

    /* ==========================================
       DETECTAR CAMBIOS DE CANCIÓN
       ========================================== */

    async function actualizarCancion() {

        if (!pestanaLetraActiva()) {

            if (contenedor) {
                limpiarLetras();
            }

            return;
        }

        const cancion = obtenerCancion();

        if (!cancion) return;

        const identificador =
            identificar(cancion);

        if (identificador === cancionActual) {

            if (
                estado === 'lista' &&
                (
                    !contenedor ||
                    !contenedor.isConnected ||
                    !originalOculto?.isConnected
                )
            ) {

                limpiarLetras();

                mostrarLetras();
            }

            return;
        }

        cancionActual = identificador;

        const idSolicitud = ++solicitud;

        estado = 'buscando';

        limpiarLetras();

        letras = [];

        console.log(
            '🌸 Pink Lyrics: buscando',
            cancion.titulo,
            cancion.artista
        );

        const textoLRC =
            await buscarLetras(cancion);

        if (idSolicitud !== solicitud) {
            return;
        }

        const actual = obtenerCancion();

        if (
            !actual ||
            identificar(actual) !== identificador
        ) {

            cancionActual = '';
            estado = '';

            return;
        }

        if (!textoLRC) {

            estado = 'no-disponible';

            console.log(
                'Pink Lyrics: se conservan ' +
                'las letras originales'
            );

            return;
        }

        letras = procesarLRC(textoLRC);

        estado = letras.some(
            verso => !verso.silencio
        ) ? 'lista' : 'no-disponible';

        if (
            estado === 'lista' &&
            pestanaLetraActiva()
        ) {
            mostrarLetras();
        }
    }

    /* ==========================================
       ADAPTACIÓN AL TAMAÑO DE LA VENTANA
       ========================================== */

    window.addEventListener('resize', () => {

        if (!contenedor || !areaLetras) {
            return;
        }

        const altura = Math.max(
            180,
            window.innerHeight * .65
        );

        contenedor.style.height =
            altura + 'px';

        areaLetras.querySelectorAll(
            '.pink-spacer'
        ).forEach(elemento => {

            elemento.style.height =
                Math.round(
                    areaLetras.clientHeight * .4
                ) + 'px';
        });

        centrarElemento(
            elementos[versoActivo],
            true
        );
    });

    /* ==========================================
       INICIAR PINK LYRICS 1.2
       ========================================== */

    setInterval(actualizarCancion, 700);

    setInterval(sincronizarLetras, 40);

    console.log(
        '🌸 Pink Lyrics 1.2 - Pastel Edition activado'
    );

})();

// ==========================================
// FIN DE PINK LYRICS 1.2
// ==========================================
