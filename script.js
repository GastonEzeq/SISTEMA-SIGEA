const API_URL = 'http://localhost:3000/api';

const dbManager = {
    currentLoteId: 'lote_demo',

    init: () => {
        const loteGuardado = localStorage.getItem('sicit_lote_activo');
        if (loteGuardado) dbManager.currentLoteId = loteGuardado;
        console.log("📂 Lote:", dbManager.currentLoteId);

        dbManager.fetchData();
        // Polling cada 2s para actualizar datos
        setInterval(() => dbManager.fetchData(), 2000);
    },

    fetchData: async () => {
        try {
            const res = await fetch(`${API_URL}/lote/${dbManager.currentLoteId}`);
            const data = await res.json();
            if (JSON.stringify(data) !== JSON.stringify(app.state)) {
                app.state = data;
                app.refreshUI();
            }
        } catch (e) { console.error(e); }
    },

    update: async (data) => {
        // Actualización visual optimista
        app.state = { ...app.state, ...data };
        app.refreshUI();
        
        // Enviar al servidor (Tabla Operaciones/Estados)
        try {
            await fetch(`${API_URL}/lote`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...data, lote_id: dbManager.currentLoteId })
            });
        } catch (e) { app.showToast("Error servidor", "error"); }
    },

    // NUEVO: Guardar específicamente en Packing List
    savePacking: async (formData) => {
        try {
            const res = await fetch(`${API_URL}/packing-list`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, lote_id: dbManager.currentLoteId })
            });
            const result = await res.json();
            if(result.success) {
                app.showToast('Guardado en MySQL Correctamente', 'success');
                setTimeout(() => window.location.href = 'empresa.html', 1500);
            }
        } catch(e) { app.showToast("Error al guardar", "error"); }
    },

    reset: async () => {
        if(confirm("¿Borrar datos?")) {
            await fetch(`${API_URL}/lote/${dbManager.currentLoteId}`, { method: 'DELETE' });
            window.location.reload();
        }
    }
};

const app = {
    state: {},
    init: () => { dbManager.init(); app.checkAuth(); app.updateHeader(); },

    // --- NEGOCIO ---
    
    // Esta es la función que llama el formulario de packing_list.html
    savePackingForm: (e) => {
        e.preventDefault();
        const data = {
            factura_numero: document.getElementById('factura-nro').value,
            fecha_emision: document.getElementById('factura-fecha').value,
            lugar_emision: document.getElementById('lugar-emision').value,
            cant_bultos: document.getElementById('cant-bultos').value,
            peso_bruto: document.getElementById('peso-bruto').value,
            peso_neto: document.getElementById('peso-neto').value,
            volumen: document.getElementById('volumen').value,
            tipo_embalaje: document.getElementById('tipo-embalaje').value,
            descripcion_mercaderia: document.getElementById('mercaderia-desc').value
        };
        dbManager.savePacking(data);
    },

    // Resto de funciones normales
    empresaNCM: () => {
        const s = document.getElementById('ncm-select');
        if (s && s.value) {
            const d = s.options[s.selectedIndex].text.split(' - ')[1];
            dbManager.update({ ncm: s.value, ncm_descripcion: d });
            app.showToast('Guardado', 'success');
        }
    },
    uploadFile: (id) => { dbManager.update({ [`doc_${id}`]: true }); app.showToast('Cargado', 'success'); },
    solicitarSenasa: () => { dbManager.update({ solicitud_senasa: true }); app.showToast('Solicitado', 'success'); },
    
    despaOficializar: () => { if(document.getElementById('permiso-input').value) { dbManager.update({ permiso_oficializado: true, permiso_id: document.getElementById('permiso-input').value }); app.showToast('Oficializado', 'success'); }},
    despaPagar: () => { dbManager.update({ pago_realizado: true }); app.showToast('Pagado', 'success'); },
    despaSolicitarServicio: () => { if(document.getElementById('servicio-fecha').value) { dbManager.update({ servicio_solicitado: true }); app.showToast('Solicitado', 'success'); }},
    
    transporteCheck: (id) => { dbManager.update({ [`doc_${id}`]: true }); app.showToast('Validado', 'success'); },
    transporteEstado: () => { app.showToast('Estado Actualizado', 'success'); },
    
    arcaCanal: (c) => app.showToast(`Canal ${c}`, 'info'),
    arcaInspeccion: (ok) => { ok ? dbManager.update({ arca_aprobado: true }) : app.showToast('Rechazado', 'error'); },
    arcaCargarActa: () => { if(document.getElementById('arca-acta-input').value) app.showToast('Cargada', 'success'); },
    senasaEmitir: () => { dbManager.update({ senasa_aprobado: true }); app.showToast('Emitido', 'success'); app.toggleModal('screen-senasa'); },
    senasaConfirmarRechazo: () => { dbManager.update({ senasa_rechazado: true }); app.toggleModal('screen-senasa'); },

    // Login
    login: async (e) => {
        e.preventDefault();
        const user = document.getElementById('login-user').value.trim();
        const pass = document.getElementById('login-pass').value;
        const lote = document.getElementById('login-lote').value.trim();
        if (!lote) return app.showToast('Ingrese N° Lote', 'error');

        try {
            const res = await fetch(`${API_URL}/login`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: user, password: pass })
            });
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('sicit_user', JSON.stringify(data.user));
                localStorage.setItem('sicit_lote_activo', lote);
                const roles = { 'empresa': 'empresa.html', 'despa': 'despachante.html', 'transporte': 'transporte.html', 'oficial': 'organismos.html', 'admin': 'admin.html' };
                window.location.href = roles[data.user.role];
            } else app.showToast(data.message, 'error');
        } catch (e) { app.showToast('Error servidor', 'error'); }
    },
    logout: () => { localStorage.removeItem('sicit_user'); window.location.href = 'index.html'; },
    checkAuth: () => { if(!JSON.parse(localStorage.getItem('sicit_user')) && !window.location.pathname.endsWith('index.html')) window.location.href = 'index.html'; },

    // REFRESH UI
    refreshUI: () => {
        const d = app.state;
        const path = window.location.pathname;

        if(path.includes('empresa.html')) {
            if(d.doc_factura) app.uiMarkUploaded('factura');
            if(d.doc_packing) app.uiMarkUploaded('packing'); // Esto se pondrá verde si existe registro en packing_lists
            if(d.doc_origen) app.uiMarkUploaded('origen');
            if(d.ncm) { const s = document.getElementById('ncm-select'); if(s){ s.value = d.ncm; s.classList.add('bg-green-50'); } }
            if(d.solicitud_senasa) app.uiSolicitudEnviada();
            if(d.doc_factura && d.doc_packing && d.doc_origen && d.ncm && !d.solicitud_senasa) {
                const btn = document.getElementById('btn-solicitar-senasa'); if(btn) btn.disabled = false;
            }
        }

        // Despachante (Autorelleno desde MySQL)
        if(path.includes('despachante.html')) {
            const info = document.getElementById('info-compartida');
            if(info && (d.ncm || d.factura_numero)) {
                info.innerHTML = `
                <div class="bg-blue-50 p-4 rounded border border-blue-200 mb-6 animate-fade-in">
                    <h4 class="font-bold text-blue-800 mb-2"><i class="fas fa-database"></i> Datos MySQL (Lote ${dbManager.currentLoteId})</h4>
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div><span class="block text-xs text-blue-400">Factura</span><strong>${d.factura_numero || '-'}</strong></div>
                        <div><span class="block text-xs text-blue-400">Bultos</span><strong>${d.cant_bultos || '-'}</strong></div>
                        <div><span class="block text-xs text-blue-400">Peso Neto</span><strong>${d.peso_neto || '-'} kg</strong></div>
                        <div><span class="block text-xs text-blue-400">Volumen</span><strong>${d.volumen || '-'} m³</strong></div>
                    </div>
                </div>`;
            }
            if(d.permiso_oficializado) app.uiDespaPermisoOk(d.permiso_id);
            if(d.pago_realizado) app.uiDespaPagoOk();
            if(d.servicio_solicitado) app.uiDespaServicioOk();
        }

        // Transporte
        if(path.includes('transporte.html')) {
            if(d.peso_bruto) document.getElementById('info-carga-transporte').innerHTML = `<div class="bg-slate-100 p-3 rounded text-center"><p class="text-xs text-slate-500">PESO BRUTO CONFIRMADO</p><p class="font-bold text-xl">${d.peso_bruto} kg</p></div>`;
            if(d.doc_crt) { const b=document.getElementById('btn-crt'); if(b) { b.innerText='Verificado'; b.className='text-green-600 font-bold text-sm'; } }
        }

        // Organismos
        if(path.includes('organismos.html')) {
            if(d.descripcion_mercaderia) document.getElementById('senasa-lbl-mercaderia').innerText = d.descripcion_mercaderia;
            if(d.cant_bultos) document.getElementById('senasa-lbl-lote').innerText = `${d.cant_bultos} Bultos (${d.tipo_embalaje || ''})`;
            if(d.arca_aprobado) { document.getElementById('arca-precinto-panel').classList.remove('hidden'); document.getElementById('status-arca').innerText = 'Aprobado'; }
            if(d.senasa_aprobado) { const b = document.getElementById('badge-senasa'); if(b) { b.innerText = 'Aprobado'; b.className = 'text-xs font-bold bg-green-100 text-green-800 px-2 py-1 rounded-full'; } }
        }
    },

    // UI HELPERS
    uiMarkUploaded: (id) => { const el = document.getElementById(`row-${id}`); if(el) { el.classList.add('bg-green-50', 'border-green-500'); el.querySelector('.status-text').innerText = 'Cargado'; } },
    uiSolicitudEnviada: () => { const btn = document.getElementById('btn-solicitar-senasa'); if(btn) { btn.innerText = 'ENVIADO'; btn.disabled = true; btn.classList.add('bg-green-600'); } },
    uiDespaPermisoOk: (val) => { const inp = document.getElementById('permiso-input'); if(inp) { inp.value = val; inp.disabled = true; } const btn = document.getElementById('btn-oficializar'); if(btn) { btn.innerText = 'Oficializado'; btn.disabled = true; } },
    uiDespaPagoOk: () => { const btn = document.getElementById('btn-pago'); if(btn) { btn.innerText = 'PAGADO'; btn.disabled = true; } },
    uiDespaServicioOk: () => { const btn = document.getElementById('btn-servicio'); if(btn) { btn.innerText = 'Confirmado'; btn.disabled = true; } },
    uiMarkSenasaApproved: () => { /* ... */ },
    updateHeader: () => { const u = JSON.parse(localStorage.getItem('sicit_user')); const l = localStorage.getItem('sicit_lote_activo'); if(u && document.getElementById('header-username')) document.getElementById('header-username').innerHTML = `${u.name} <small>(${l})</small>`; },
    showToast: (msg, type) => { const c = document.getElementById('toast-container'); if(!c) return; const t = document.createElement('div'); t.className = `toast ${type}`; t.innerHTML = msg; c.appendChild(t); setTimeout(() => t.classList.add('show'), 10); setTimeout(() => t.remove(), 3000); },
    toggleModal: (id) => document.getElementById(id)?.classList.toggle('hidden'),
    resetDB: () => dbManager.reset()
};

window.app = app;
document.addEventListener('DOMContentLoaded', app.init);