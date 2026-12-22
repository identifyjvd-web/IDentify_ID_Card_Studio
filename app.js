/* IDentify° ID Card Studio — Interactive App Controller & Integration Bridge */
(function (global) {
    'use strict';

    const STORAGE_TPL_KEY = 'identify_card_studio_template_v1';
    const STORAGE_THEME_KEY = 'identify_card_studio_theme_v1';

    const FONT_OPTIONS = [
        'Poppins',
        'Inter',
        'Noto Sans Devanagari',
        'Montserrat',
        'Roboto',
        'Georgia',
        'Arial'
    ];

    const THEME_SWATCHES = [
        ['#047857', '#f59e0b'],
        ['#1e3a8a', '#d97706'],
        ['#be123c', '#1e293b'],
        ['#0f172a', '#10b981'],
        ['#1d4ed8', '#0ea5e9'],
        ['#6d28d9', '#f59e0b'],
        ['#b45309', '#0f172a'],
        ['#0f766e', '#ec4899']
    ];

    const state = {
        mode: 'designer', // designer | a4
        side: 'front',    // front | back
        activeTab: 'data',
        records: [],
        columns: [],
        filteredIndices: [],
        selectedUids: new Set(),
        activeRecordIdx: 0,
        schoolMeta: {},
        objectUrls: [],
        template: null,
        selectedElId: null,
        zoom: 1,
        basePxPerMm: 7.5, // crisp screen scale
        a4Page: 0,
        a4Config: {
            pageOrientation: 'portrait',
            marginX: 6,
            marginY: 8,
            gapX: 3.5,
            gapY: 3.5,
            cols: 0,
            rows: 0,
            rotateCards: false,
            cropMarks: true,
            cutBorder: true,
            mirrorBack: true,
            autoCenter: true
        },
        exportOpts: {
            format: 'jpg',   // jpg | pdf | psd
            layout: 'single', // single | a4
            scope: 'selected', // current | selected
            dpi: 300,
            quality: 0.95,
            includeBack: false,
            showSheetFooter: true
        },
        exportCancelled: false,
        drag: null
    };

    const $ = (id) => document.getElementById(id);

    function escapeHtml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function showToast(msg, type) {
        const wrap = $('toast-container');
        if (!wrap) return;
        const el = document.createElement('div');
        el.className = `toast ${type || ''}`;
        el.textContent = msg;
        wrap.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(8px)';
            el.style.transition = 'all 0.2s ease';
            setTimeout(() => el.remove(), 220);
        }, 3200);
    }

    function currentElements() {
        return state.side === 'back' ? state.template.backElements : state.template.elements;
    }

    function setCurrentElements(arr) {
        if (state.side === 'back') state.template.backElements = arr;
        else state.template.elements = arr;
    }

    function getSelectedElement() {
        if (!state.selectedElId) return null;
        return currentElements().find(e => e.id === state.selectedElId) || null;
    }

    function getActiveRecord() {
        return state.records[state.activeRecordIdx] || state.records[0] || {};
    }

    function getSelectedRecords() {
        const list = state.records.filter(r => state.selectedUids.has(r._uid));
        return list.length > 0 ? list : (state.records.length ? [getActiveRecord()] : []);
    }

    function saveTemplateLocal() {
        try {
            // Avoid overflowing localStorage if huge background image
            const copy = global.IDCardTemplates.cloneTemplate(state.template);
            if ((copy.bgImage || '').length > 500000) copy.bgImage = '';
            if ((copy.backBgImage || '').length > 500000) copy.backBgImage = '';
            localStorage.setItem(STORAGE_TPL_KEY, JSON.stringify(copy));
        } catch (e) { /* ignore quota */ }
    }

    function revokeObjectUrls() {
        state.objectUrls.forEach(u => {
            try { URL.revokeObjectURL(u); } catch (e) {}
        });
        state.objectUrls = [];
    }

    /* ================= INIT & DEMO ================= */
    function loadDemoData() {
        revokeObjectUrls();
        const { DEMO_SCHOOL, DEMO_RECORDS } = global.IDCardSampleData;
        state.schoolMeta = Object.assign({}, DEMO_SCHOOL);
        state.records = DEMO_RECORDS.map((r, i) => global.IDCardDataEngine.normalizeRecord(r, i));
        state.columns = global.IDCardDataEngine.detectColumns(state.records);
        state.selectedUids = new Set(state.records.map(r => r._uid));
        state.activeRecordIdx = 0;
        state.a4Page = 0;
        $('data-stats-bar').innerHTML = `<span>डेमो डेटा सक्रिय: <strong>${state.records.length} रिकॉर्ड</strong></span><span>फ़ोटो: <strong>${state.records.length}</strong></span>`;
        refreshClassFilter();
        applyRecordFilters();
        renderTemplateGallery();
        renderAll();
    }

    function loadImportedDataset(dataset) {
        if (!dataset || !Array.isArray(dataset.records) || dataset.records.length === 0) {
            showToast('कोई मान्य रिकॉर्ड नहीं मिला।', 'error');
            return;
        }
        revokeObjectUrls();
        state.objectUrls = dataset.objectUrls || [];
        state.records = dataset.records;
        state.columns = dataset.columns || global.IDCardDataEngine.detectColumns(state.records);
        state.schoolMeta = Object.assign({}, state.schoolMeta, dataset.schoolMeta || {});
        if (dataset.schoolMeta && dataset.schoolMeta.name) {
            state.schoolMeta.name = dataset.schoolMeta.name;
        }
        state.selectedUids = new Set(state.records.map(r => r._uid));
        state.activeRecordIdx = 0;
        state.a4Page = 0;

        const st = dataset.stats || {};
        $('data-stats-bar').innerHTML = `
            <span>कुल: <strong>${state.records.length}</strong></span>
            <span>फ़ोटो मैच: <strong>${st.matchedPhotos ?? state.records.filter(r => r._photoUrl).length}</strong></span>
            <span>QR मैच: <strong>${st.matchedQrs ?? 0}</strong></span>
        `;

        refreshClassFilter();
        applyRecordFilters();
        renderTemplateGallery();
        renderAll();
        showToast(`${state.records.length} रिकॉर्ड लोड हो गए!`, 'success');
    }

    /* ================= FILTER & RECORD LIST ================= */
    function refreshClassFilter() {
        const sel = $('filter-class');
        const prev = sel.value;
        const classes = global.IDCardDataEngine.getRecordClasses(state.records);
        sel.innerHTML = '<option value="all">सभी क्लास</option>' +
            classes.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        if (classes.includes(prev)) sel.value = prev;
    }

    function applyRecordFilters() {
        const q = ($('search-records').value || '').trim().toLowerCase();
        const cls = $('filter-class').value || 'all';

        state.filteredIndices = [];
        state.records.forEach((r, idx) => {
            if (cls !== 'all' && r['Class'] !== cls) return;
            if (q) {
                const hay = [r['Student Name'], r['Father Name'], r['Sn'], r['Id No'], r['Class'], r['Mobile'], r['Roll No']].join(' ').toLowerCase();
                if (!hay.includes(q)) return;
            }
            state.filteredIndices.push(idx);
        });
        renderRecordList();
    }

    function renderRecordList() {
        const container = $('record-list');
        if (state.filteredIndices.length === 0) {
            container.innerHTML = '<div style="text-align:center;padding:18px 8px;color:var(--text-muted);font-size:12px;">कोई रिकॉर्ड नहीं मिला</div>';
        } else {
            container.innerHTML = state.filteredIndices.map(idx => {
                const r = state.records[idx];
                const checked = state.selectedUids.has(r._uid) ? 'checked' : '';
                const active = idx === state.activeRecordIdx ? 'active' : '';
                const imgSrc = r._photoUrl || '';
                const sub = [r['Class'] ? (r['Section'] ? `${r['Class']}-${r['Section']}` : r['Class']) : '', r['Sn'] ? `SN ${r['Sn']}` : '', r['Mobile'] || ''].filter(Boolean).join(' • ');
                return `
                    <div class="record-item ${active}" data-idx="${idx}">
                        <input type="checkbox" class="rec-chk" data-uid="${escapeHtml(r._uid)}" ${checked}>
                        ${imgSrc
                            ? `<img class="record-avatar" src="${imgSrc}" alt="">`
                            : `<div class="record-avatar" style="display:grid;place-items:center;font-size:10px;color:var(--text-muted);font-weight:700;">NO</div>`}
                        <div class="record-meta">
                            <div class="record-name">${escapeHtml(r['Student Name'] || 'Unnamed')}</div>
                            <div class="record-sub">${escapeHtml(sub || r['Id No'])}</div>
                        </div>
                    </div>
                `;
            }).join('');

            container.querySelectorAll('.record-item').forEach(el => {
                el.addEventListener('click', (e) => {
                    if (e.target.classList.contains('rec-chk')) return;
                    state.activeRecordIdx = Number(el.dataset.idx);
                    renderRecordList();
                    renderStage();
                });
            });

            container.querySelectorAll('.rec-chk').forEach(chk => {
                chk.addEventListener('change', () => {
                    const uid = chk.dataset.uid;
                    if (chk.checked) state.selectedUids.add(uid);
                    else state.selectedUids.delete(uid);
                    updateSelectionCounts();
                    if (state.mode === 'a4') renderStage();
                });
            });
        }
        updateSelectionCounts();
    }

    function updateSelectionCounts() {
        const total = state.records.length;
        const selected = state.selectedUids.size;
        const visible = state.filteredIndices.length;
        $('selected-count-label').textContent = `${selected} / ${total} चुने हुए`;
        $('visible-count-label').textContent = `${visible} दिखे`;
        const allVisibleSelected = visible > 0 && state.filteredIndices.every(i => state.selectedUids.has(state.records[i]._uid));
        $('chk-select-all').checked = allVisibleSelected;

        const cur = getActiveRecord();
        $('current-record-label').textContent = `${cur['Student Name'] || 'Card'} (${state.activeRecordIdx + 1} / ${Math.max(1, total)})`;
        if ($('export-selected-count')) $('export-selected-count').textContent = `${selected || 1} कार्ड`;
        if ($('export-current-name')) $('export-current-name').textContent = cur['Student Name'] || 'वर्तमान कार्ड';
    }

    /* ================= TEMPLATE GALLERY ================= */
    async function renderTemplateGallery() {
        const wrap = $('template-gallery');
        wrap.innerHTML = '';
        const sampleRec = getActiveRecord();

        for (const tpl of global.IDCardTemplates.BUILTIN_TEMPLATES) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `template-card ${state.template && state.template.id === tpl.id ? 'active' : ''}`;
            btn.innerHTML = `
                <div class="template-thumb-wrap"><canvas></canvas></div>
                <div class="template-name">${escapeHtml(tpl.name)}</div>
                <div class="template-meta">${tpl.widthMm}×${tpl.heightMm} mm • ${tpl.orientation === 'landscape' ? 'आड़ा' : 'सीधा'}</div>
            `;
            btn.addEventListener('click', () => {
                state.template = global.IDCardTemplates.cloneTemplate(tpl);
                state.selectedElId = null;
                state.a4Page = 0;
                saveTemplateLocal();
                renderTemplateGallery();
                fitZoom();
                renderAll();
                showToast(`टेम्पलेट बदला: ${tpl.name}`);
            });
            wrap.appendChild(btn);

            const cvs = btn.querySelector('canvas');
            global.IDCardRenderer.renderCardToCanvas(tpl, sampleRec, state.schoolMeta, {
                dpi: 96,
                side: 'front',
                targetCanvas: cvs
            });
        }
    }

    /* ================= STAGE RENDERING ================= */
    let stageRenderToken = 0;

    function fitZoom() {
        const wrap = $('stage-canvas-wrap');
        if (!wrap || !state.template) return;
        const availW = Math.max(200, wrap.clientWidth - 68);
        const availH = Math.max(200, wrap.clientHeight - 68);
        const baseW = state.template.widthMm * state.basePxPerMm;
        const baseH = state.template.heightMm * state.basePxPerMm;
        const z = Math.min(availW / baseW, availH / baseH, 1.8);
        state.zoom = Math.max(0.45, Math.round(z * 20) / 20);
        $('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;
    }

    async function renderStage() {
        const myToken = ++stageRenderToken;
        const tpl = state.template;
        const isA4 = state.mode === 'a4';

        $('card-board').classList.toggle('hidden', isA4);
        $('a4-preview-canvas').classList.toggle('hidden', !isA4);
        $('designer-zoom-controls').classList.toggle('hidden', isA4);
        $('a4-page-controls').classList.toggle('hidden', !isA4);
        $('a4-settings-strip').classList.toggle('hidden', !isA4);

        // Update clear bg buttons
        $('btn-clear-bg-front').classList.toggle('hidden', !tpl.bgImage);
        $('btn-clear-bg-back').classList.toggle('hidden', !tpl.backBgImage);
        $('card-width-mm').value = tpl.widthMm;
        $('card-height-mm').value = tpl.heightMm;

        if (!isA4) {
            const dispW = Math.round(tpl.widthMm * state.basePxPerMm * state.zoom);
            const dispH = Math.round(tpl.heightMm * state.basePxPerMm * state.zoom);
            const board = $('card-board');
            board.style.width = `${dispW}px`;
            board.style.height = `${dispH}px`;
            $('stage-info-pill').textContent = `${tpl.widthMm} × ${tpl.heightMm} mm • ${tpl.widthMm > tpl.heightMm ? 'लैंडस्केप' : 'पोर्ट्रेट'}`;

            const canvas = $('card-preview-canvas');
            const renderDpi = Math.max(150, Math.min(300, Math.round(state.zoom * 180)));
            const temp = await global.IDCardRenderer.renderCardToCanvas(tpl, getActiveRecord(), state.schoolMeta, {
                dpi: renderDpi,
                side: state.side
            });
            if (myToken !== stageRenderToken) return;
            canvas.width = temp.width;
            canvas.height = temp.height;
            canvas.getContext('2d').drawImage(temp, 0, 0);
            renderOverlayBoxes();
        } else {
            const selected = getSelectedRecords();
            const layout = global.IDCardRenderer.computeA4Layout(tpl.widthMm, tpl.heightMm, state.a4Config);
            const totalPages = Math.max(1, Math.ceil(selected.length / layout.perPage));
            if (state.a4Page >= totalPages) state.a4Page = totalPages - 1;
            const slice = selected.slice(state.a4Page * layout.perPage, (state.a4Page + 1) * layout.perPage);

            $('a4-page-label').textContent = `पेज ${state.a4Page + 1} / ${totalPages}`;
            $('stage-info-pill').textContent = `${layout.perPage} कार्ड / A4 (${layout.cols}×${layout.rows}) • ${layout.pageW}×${layout.pageH} mm`;

            const a4Canvas = $('a4-preview-canvas');
            const { canvas: rendered } = await global.IDCardRenderer.renderA4SheetToCanvas(tpl, slice, state.schoolMeta, state.a4Config, {
                dpi: 130,
                side: state.side,
                sheetLabel: `${state.schoolMeta.name || ''} • Sheet ${state.a4Page + 1}/${totalPages} (${state.side.toUpperCase()}) • ${slice.length} Cards`
            });
            if (myToken !== stageRenderToken) return;

            a4Canvas.width = rendered.width;
            a4Canvas.height = rendered.height;
            a4Canvas.getContext('2d').drawImage(rendered, 0, 0);

            const wrap = $('stage-canvas-wrap');
            const maxW = Math.max(240, wrap.clientWidth - 48);
            const maxH = Math.max(240, wrap.clientHeight - 48);
            const ratio = Math.min(maxW / rendered.width, maxH / rendered.height, 1.15);
            a4Canvas.style.width = `${Math.round(rendered.width * ratio)}px`;
            a4Canvas.style.height = `${Math.round(rendered.height * ratio)}px`;
        }
        updateSelectionCounts();
    }

    function renderOverlayBoxes() {
        const overlay = $('element-overlay');
        overlay.innerHTML = '';
        const tpl = state.template;
        const elements = currentElements();
        const pxPerMm = state.basePxPerMm * state.zoom;

        elements.forEach(el => {
            if (!el || el.visible === false) return;
            const box = document.createElement('div');
            box.className = 'el-box' + (el.id === state.selectedElId ? ' selected' : '') + (el.locked ? ' locked' : '');
            box.dataset.elId = el.id;
            box.style.left = `${el.x * pxPerMm}px`;
            box.style.top = `${el.y * pxPerMm}px`;
            box.style.width = `${Math.max(4, el.w * pxPerMm)}px`;
            box.style.height = `${Math.max(4, el.h * pxPerMm)}px`;
            box.title = el.label || el.id;

            if (el.id === state.selectedElId && !el.locked) {
                ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(dir => {
                    const h = document.createElement('div');
                    h.className = `resize-handle handle-${dir}`;
                    h.dataset.dir = dir;
                    box.appendChild(h);
                });
            }

            box.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                state.selectedElId = el.id;
                renderLayerList();
                renderInspector();

                if (el.locked) {
                    renderOverlayBoxes();
                    return;
                }

                const dir = e.target.dataset.dir || '';
                const startPxPerMm = state.basePxPerMm * state.zoom;
                state.drag = {
                    elId: el.id,
                    mode: dir ? 'resize' : 'move',
                    dir,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: el.x,
                    origY: el.y,
                    origW: el.w,
                    origH: el.h,
                    pxPerMm: startPxPerMm
                };
                box.setPointerCapture(e.pointerId);
                renderOverlayBoxes();
            });

            overlay.appendChild(box);
        });
    }

    function clearSnapGuides() {
        $('element-overlay').querySelectorAll('.snap-guide-v, .snap-guide-h').forEach(g => g.remove());
    }

    function showSnapGuide(type, posPx) {
        const g = document.createElement('div');
        g.className = type === 'v' ? 'snap-guide-v' : 'snap-guide-h';
        if (type === 'v') g.style.left = `${posPx}px`;
        else g.style.top = `${posPx}px`;
        $('element-overlay').appendChild(g);
    }

    window.addEventListener('pointermove', (e) => {
        if (!state.drag) return;
        const d = state.drag;
        const el = currentElements().find(x => x.id === d.elId);
        if (!el) return;

        const dxMm = (e.clientX - d.startX) / d.pxPerMm;
        const dyMm = (e.clientY - d.startY) / d.pxPerMm;
        const round2 = (n) => Math.round(n * 10) / 10;
        clearSnapGuides();

        if (d.mode === 'move') {
            let nx = d.origX + dxMm;
            let ny = d.origY + dyMm;

            // Snap to card center!
            const centerX = state.template.widthMm / 2;
            const centerY = state.template.heightMm / 2;
            if (Math.abs((nx + el.w / 2) - centerX) < 0.7) {
                nx = centerX - el.w / 2;
                showSnapGuide('v', centerX * d.pxPerMm);
            }
            if (Math.abs((ny + el.h / 2) - centerY) < 0.7) {
                ny = centerY - el.h / 2;
                showSnapGuide('h', centerY * d.pxPerMm);
            }
            el.x = round2(nx);
            el.y = round2(ny);
        } else {
            let { origX: x, origY: y, origW: w, origH: h } = d;
            if (d.dir.includes('e')) w = Math.max(2, d.origW + dxMm);
            if (d.dir.includes('s')) h = Math.max(0.4, d.origH + dyMm);
            if (d.dir.includes('w')) {
                const nw = Math.max(2, d.origW - dxMm);
                x = d.origX + (d.origW - nw);
                w = nw;
            }
            if (d.dir.includes('n')) {
                const nh = Math.max(0.4, d.origH - dyMm);
                y = d.origY + (d.origH - nh);
                h = nh;
            }
            el.x = round2(x);
            el.y = round2(y);
            el.w = round2(w);
            el.h = round2(h);
        }
        renderStage();
        syncInspectorPositionInputs(el);
    });

    window.addEventListener('pointerup', () => {
        if (!state.drag) return;
        state.drag = null;
        clearSnapGuides();
        saveTemplateLocal();
    });

    function syncInspectorPositionInputs(el) {
        const map = { 'prop-x': el.x, 'prop-y': el.y, 'prop-w': el.w, 'prop-h': el.h };
        Object.keys(map).forEach(id => {
            const inp = $(id);
            if (inp && document.activeElement !== inp) inp.value = map[id];
        });
    }

    /* ================= LAYERS PANEL ================= */
    function renderLayerList() {
        const els = currentElements();
        $('layers-side-title').textContent = state.side === 'back' ? 'पीछे की लेयर्स (Back)' : 'आगे की लेयर्स (Front)';
        $('layers-count').textContent = els.length;

        const wrap = $('layer-list');
        // Show top layer first (like Photoshop)
        const reversed = els.map((el, idx) => ({ el, idx })).reverse();
        wrap.innerHTML = reversed.map(({ el, idx }) => `
            <div class="layer-item ${el.id === state.selectedElId ? 'active' : ''}" data-id="${escapeHtml(el.id)}">
                <span class="layer-badge">${escapeHtml(el.type === 'field' ? 'DATA' : el.type)}</span>
                <span class="layer-name">${escapeHtml(el.label || el.fieldKey || el.text || el.id)}</span>
                <button type="button" class="layer-act" data-act="up" data-idx="${idx}" title="ऊपर लाएँ">↑</button>
                <button type="button" class="layer-act" data-act="down" data-idx="${idx}" title="नीचे भेजें">↓</button>
                <button type="button" class="layer-act" data-act="vis" data-idx="${idx}" title="दिखाएँ / छिपाएँ">${el.visible === false ? '○' : '●'}</button>
            </div>
        `).join('');

        wrap.querySelectorAll('.layer-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const actBtn = e.target.closest('.layer-act');
                if (actBtn) {
                    e.stopPropagation();
                    const idx = Number(actBtn.dataset.idx);
                    const act = actBtn.dataset.act;
                    const arr = currentElements();
                    if (act === 'vis') {
                        arr[idx].visible = arr[idx].visible === false ? true : false;
                    } else if (act === 'up' && idx < arr.length - 1) {
                        [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                    } else if (act === 'down' && idx > 0) {
                        [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
                    }
                    saveTemplateLocal();
                    renderLayerList();
                    renderStage();
                    return;
                }
                state.selectedElId = item.dataset.id;
                renderLayerList();
                renderInspector();
                renderOverlayBoxes();
            });
        });
    }

    /* ================= RIGHT INSPECTOR ================= */
    function bindProp(id, handler) {
        const el = $(id);
        if (!el) return;
        const evt = (el.type === 'checkbox' || el.tagName === 'SELECT') ? 'change' : 'input';
        el.addEventListener(evt, () => {
            handler(el);
            saveTemplateLocal();
            renderStage();
        });
    }

    function renderInspector() {
        const body = $('inspector-body');
        const sel = getSelectedElement();
        $('inspector-deselect-btn').classList.toggle('hidden', !sel);

        if (!sel) {
            $('inspector-title').textContent = 'कार्ड और स्कूल सेटिंग्स';
            const tpl = state.template;
            const bgColor = state.side === 'back' ? tpl.backBgColor : tpl.bgColor;
            body.innerHTML = `
                <div class="section-card">
                    <h4 class="section-title">स्कूल / संस्थान ब्रांडिंग</h4>
                    <div class="field-group">
                        <label for="meta-school-name">स्कूल का नाम</label>
                        <input class="input" id="meta-school-name" value="${escapeHtml(state.schoolMeta.name || '')}">
                    </div>
                    <div class="field-group">
                        <label for="meta-school-code">स्कूल कोड (फ़ाइल नाम के लिए)</label>
                        <input class="input" id="meta-school-code" value="${escapeHtml(state.schoolMeta.code || '')}">
                    </div>
                    <div class="grid-2">
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-upload-logo">लोगो बदलें</button>
                        <button type="button" class="btn btn-danger btn-sm" id="btn-remove-logo">लोगो हटाएँ</button>
                    </div>
                </div>

                <div class="section-card">
                    <h4 class="section-title">कार्ड बैकग्राउंड (${state.side === 'back' ? 'पीछे' : 'आगे'})</h4>
                    <div class="color-row">
                        <input type="color" class="color-input" id="card-bg-color" value="${bgColor || '#ffffff'}">
                        <input class="input" id="card-bg-hex" value="${bgColor || '#ffffff'}">
                    </div>
                    <h4 class="section-title" style="margin-top:4px;">त्वरित थीम रंग</h4>
                    <div class="swatch-row">
                        ${THEME_SWATCHES.map(([p, a]) => `
                            <button type="button" class="swatch" data-primary="${p}" data-accent="${a}"
                                style="background:linear-gradient(135deg, ${p} 60%, ${a} 60%);" title="${p} / ${a}"></button>
                        `).join('')}
                    </div>
                </div>

                <div class="section-card">
                    <h4 class="section-title">शॉर्टकट्स</h4>
                    <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.6;">
                        • कार्ड पर किसी भी नाम, फ़ोटो या QR को सीधे खींचकर (Drag) सेट करें<br>
                        • <strong>Arrow Keys</strong>: बारीक 0.2 mm शिफ़्ट<br>
                        • <strong>Shift + Arrow</strong>: 1 mm शिफ़्ट<br>
                        • <strong>Ctrl + D</strong>: लेयर डुप्लिकेट करें<br>
                        • <strong>Delete</strong>: लेयर हटाएँ
                    </div>
                </div>
            `;

            bindProp('meta-school-name', e => { state.schoolMeta.name = e.value; });
            bindProp('meta-school-code', e => { state.schoolMeta.code = e.value.toUpperCase(); });
            $('btn-upload-logo').addEventListener('click', () => $('input-school-logo').click());
            $('btn-remove-logo').addEventListener('click', () => {
                state.schoolMeta.logoDataUrl = '';
                renderStage();
            });
            bindProp('card-bg-color', e => {
                if (state.side === 'back') state.template.backBgColor = e.value;
                else state.template.bgColor = e.value;
                $('card-bg-hex').value = e.value;
            });
            bindProp('card-bg-hex', e => {
                if (/^#[0-9a-f]{6}$/i.test(e.value)) {
                    if (state.side === 'back') state.template.backBgColor = e.value;
                    else state.template.bgColor = e.value;
                    $('card-bg-color').value = e.value;
                }
            });
            body.querySelectorAll('.swatch').forEach(sw => {
                sw.addEventListener('click', () => applyThemeColors(sw.dataset.primary, sw.dataset.accent));
            });
            return;
        }

        // Element Inspector
        $('inspector-title').textContent = sel.label || sel.type.toUpperCase();

        let specificHtml = '';
        if (sel.type === 'field' || sel.type === 'text') {
            const colOptions = state.columns.map(c =>
                `<option value="${escapeHtml(c)}" ${sel.fieldKey === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
            ).join('');
            const fontOpts = FONT_OPTIONS.map(f =>
                `<option value="${f}" ${sel.fontFamily === f ? 'selected' : ''}>${f}</option>`
            ).join('');
            specificHtml = `
                <div class="section-card">
                    <h4 class="section-title">${sel.type === 'field' ? 'डेटा फ़ील्ड' : 'टेक्स्ट'}</h4>
                    ${sel.type === 'field' ? `
                        <div class="field-group">
                            <label for="prop-field-key">Excel कॉलम चुनें</label>
                            <select class="select" id="prop-field-key">${colOptions}</select>
                        </div>
                        <div class="grid-2">
                            <div class="field-group">
                                <label for="prop-prefix">पहले (Prefix)</label>
                                <input class="input" id="prop-prefix" value="${escapeHtml(sel.prefix || '')}" placeholder="उदा. Father: ">
                            </div>
                            <div class="field-group">
                                <label for="prop-suffix">बाद में (Suffix)</label>
                                <input class="input" id="prop-suffix" value="${escapeHtml(sel.suffix || '')}">
                            </div>
                        </div>
                    ` : `
                        <div class="field-group">
                            <label for="prop-text">टेक्स्ट ({{SCHOOL_NAME}} भी चलता है)</label>
                            <textarea class="textarea" id="prop-text">${escapeHtml(sel.text || '')}</textarea>
                        </div>
                    `}
                    <div class="field-group">
                        <label for="prop-font">फ़ॉन्ट</label>
                        <select class="select" id="prop-font">${fontOpts}</select>
                    </div>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-size">साइज़ (pt)</label>
                            <input type="number" class="input" id="prop-size" min="3" max="42" step="0.2" value="${sel.fontSize || 8}">
                        </div>
                        <div class="field-group">
                            <label for="prop-weight">मोटाई (Weight)</label>
                            <select class="select" id="prop-weight">
                                ${['400', '500', '600', '700', '800'].map(w => `<option value="${w}" ${String(sel.fontWeight) === w ? 'selected' : ''}>${w}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="field-group">
                        <label>टेक्स्ट रंग</label>
                        <div class="color-row">
                            <input type="color" class="color-input" id="prop-color" value="${sel.color || '#0f172a'}">
                            <input class="input" id="prop-color-hex" value="${sel.color || '#0f172a'}">
                        </div>
                    </div>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-align">अलाइन</label>
                            <select class="select" id="prop-align">
                                <option value="left" ${sel.align === 'left' ? 'selected' : ''}>बाएँ (Left)</option>
                                <option value="center" ${sel.align === 'center' ? 'selected' : ''}>बीच (Center)</option>
                                <option value="right" ${sel.align === 'right' ? 'selected' : ''}>दाएँ (Right)</option>
                            </select>
                        </div>
                        <div class="field-group">
                            <label for="prop-valign">वर्टिकल</label>
                            <select class="select" id="prop-valign">
                                <option value="top" ${sel.valign === 'top' ? 'selected' : ''}>ऊपर</option>
                                <option value="middle" ${sel.valign === 'middle' ? 'selected' : ''}>मध्य</option>
                                <option value="bottom" ${sel.valign === 'bottom' ? 'selected' : ''}>नीचे</option>
                            </select>
                        </div>
                    </div>
                    <div class="grid-2">
                        <label class="toggle-row"><input type="checkbox" id="prop-uppercase" ${sel.uppercase ? 'checked' : ''}> UPPERCASE</label>
                        <label class="toggle-row"><input type="checkbox" id="prop-italic" ${sel.italic ? 'checked' : ''}> इटैलिक</label>
                    </div>
                    <label class="toggle-row"><input type="checkbox" id="prop-autofit" ${sel.autoFit !== false ? 'checked' : ''}> बॉक्स में ऑटो-फ़िट करें</label>
                </div>
            `;
        } else if (sel.type === 'photo' || sel.type === 'logo') {
            specificHtml = `
                <div class="section-card">
                    <h4 class="section-title">इमेज स्टाइल</h4>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-img-shape">आकार (Shape)</label>
                            <select class="select" id="prop-img-shape">
                                <option value="rect" ${sel.shape === 'rect' ? 'selected' : ''}>चौकोर</option>
                                <option value="rounded" ${sel.shape === 'rounded' ? 'selected' : ''}>गोल कोने</option>
                                <option value="circle" ${sel.shape === 'circle' ? 'selected' : ''}>गोल (Circle)</option>
                            </select>
                        </div>
                        <div class="field-group">
                            <label for="prop-img-fit">फ़िट मोड</label>
                            <select class="select" id="prop-img-fit">
                                <option value="cover" ${sel.fit === 'cover' ? 'selected' : ''}>Cover (फ़िल)</option>
                                <option value="contain" ${sel.fit === 'contain' ? 'selected' : ''}>Contain (पूरा)</option>
                            </select>
                        </div>
                    </div>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-radius">कोना गोल (mm)</label>
                            <input type="number" class="input" id="prop-radius" min="0" max="20" step="0.2" value="${sel.radius || 0}">
                        </div>
                        <div class="field-group">
                            <label for="prop-bw">बॉर्डर (mm)</label>
                            <input type="number" class="input" id="prop-bw" min="0" max="5" step="0.1" value="${sel.borderWidth || 0}">
                        </div>
                    </div>
                    <div class="field-group">
                        <label>बॉर्डर रंग</label>
                        <div class="color-row">
                            <input type="color" class="color-input" id="prop-bc" value="${sel.borderColor || '#0f766e'}">
                            <input class="input" id="prop-bc-hex" value="${sel.borderColor || '#0f766e'}">
                        </div>
                    </div>
                </div>
            `;
        } else if (sel.type === 'shape') {
            specificHtml = `
                <div class="section-card">
                    <h4 class="section-title">शेप स्टाइल</h4>
                    <div class="field-group">
                        <label for="prop-shape-type">प्रकार</label>
                        <select class="select" id="prop-shape-type">
                            <option value="rect" ${sel.shapeType === 'rect' ? 'selected' : ''}>आयत (Rect)</option>
                            <option value="rounded" ${sel.shapeType === 'rounded' ? 'selected' : ''}>गोल कोने</option>
                            <option value="ellipse" ${sel.shapeType === 'ellipse' ? 'selected' : ''}>अंडाकार / गोल</option>
                            <option value="line" ${sel.shapeType === 'line' ? 'selected' : ''}>लाइन</option>
                        </select>
                    </div>
                    <div class="grid-2">
                        <div class="field-group">
                            <label>रंग 1 (Fill)</label>
                            <input type="color" class="color-input" id="prop-fill" value="${sel.fill || '#0f766e'}" style="width:100%;">
                        </div>
                        <div class="field-group">
                            <label>ग्रेडिएंट रंग 2</label>
                            <input type="color" class="color-input" id="prop-fill2" value="${sel.fill2 || sel.fill || '#0f766e'}" style="width:100%;">
                        </div>
                    </div>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-radius">कोने (mm)</label>
                            <input type="number" class="input" id="prop-radius" min="0" max="20" step="0.2" value="${sel.radius || 0}">
                        </div>
                        <div class="field-group">
                            <label for="prop-opacity">अपारदर्शिता</label>
                            <input type="number" class="input" id="prop-opacity" min="0.1" max="1" step="0.05" value="${sel.opacity !== undefined ? sel.opacity : 1}">
                        </div>
                    </div>
                </div>
            `;
        } else if (sel.type === 'qr') {
            specificHtml = `
                <div class="section-card">
                    <h4 class="section-title">QR कोड स्टाइल</h4>
                    <div class="grid-2">
                        <div class="field-group">
                            <label for="prop-radius">कोना गोल (mm)</label>
                            <input type="number" class="input" id="prop-radius" min="0" max="8" step="0.2" value="${sel.radius || 0}">
                        </div>
                        <div class="field-group">
                            <label for="prop-bw">बॉर्डर (mm)</label>
                            <input type="number" class="input" id="prop-bw" min="0" max="2" step="0.05" value="${sel.borderWidth || 0}">
                        </div>
                    </div>
                </div>
            `;
        }

        body.innerHTML = `
            <div class="section-card">
                <h4 class="section-title">स्थिति और साइज़ (mm)</h4>
                <div class="field-group">
                    <label for="prop-label">लेयर नाम (PSD लेयर नाम)</label>
                    <input class="input" id="prop-label" value="${escapeHtml(sel.label || '')}">
                </div>
                <div class="grid-4">
                    <div class="field-group"><label>X</label><input type="number" step="0.1" class="input" id="prop-x" value="${sel.x}"></div>
                    <div class="field-group"><label>Y</label><input type="number" step="0.1" class="input" id="prop-y" value="${sel.y}"></div>
                    <div class="field-group"><label>W</label><input type="number" step="0.1" class="input" id="prop-w" value="${sel.w}"></div>
                    <div class="field-group"><label>H</label><input type="number" step="0.1" class="input" id="prop-h" value="${sel.h}"></div>
                </div>
                <div class="grid-2">
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-center-h">बीच में (H)</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-center-v">बीच में (V)</button>
                </div>
            </div>
            ${specificHtml}
            <div class="section-card">
                <h4 class="section-title">लेयर एक्शन</h4>
                <label class="toggle-row"><input type="checkbox" id="prop-locked" ${sel.locked ? 'checked' : ''}> लॉक करें (गलती से न हिले)</label>
                <div class="grid-2">
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-dup-el">डुप्लिकेट</button>
                    <button type="button" class="btn btn-danger btn-sm" id="btn-del-el">हटाएँ</button>
                </div>
            </div>
        `;

        bindProp('prop-label', e => { sel.label = e.value; renderLayerList(); });
        bindProp('prop-x', e => { sel.x = Number(e.value) || 0; });
        bindProp('prop-y', e => { sel.y = Number(e.value) || 0; });
        bindProp('prop-w', e => { sel.w = Math.max(0.4, Number(e.value) || 1); });
        bindProp('prop-h', e => { sel.h = Math.max(0.4, Number(e.value) || 1); });
        bindProp('prop-locked', e => { sel.locked = e.checked; });

        $('btn-center-h').addEventListener('click', () => {
            sel.x = Math.round(((state.template.widthMm - sel.w) / 2) * 10) / 10;
            saveTemplateLocal();
            renderStage();
            syncInspectorPositionInputs(sel);
        });
        $('btn-center-v').addEventListener('click', () => {
            sel.y = Math.round(((state.template.heightMm - sel.h) / 2) * 10) / 10;
            saveTemplateLocal();
            renderStage();
            syncInspectorPositionInputs(sel);
        });
        $('btn-dup-el').addEventListener('click', duplicateSelectedElement);
        $('btn-del-el').addEventListener('click', deleteSelectedElement);

        if (sel.type === 'field' || sel.type === 'text') {
            if (sel.type === 'field') {
                bindProp('prop-field-key', e => { sel.fieldKey = e.value; sel.label = e.value; renderLayerList(); });
                bindProp('prop-prefix', e => { sel.prefix = e.value; });
                bindProp('prop-suffix', e => { sel.suffix = e.value; });
            } else {
                bindProp('prop-text', e => { sel.text = e.value; });
            }
            bindProp('prop-font', e => { sel.fontFamily = e.value; });
            bindProp('prop-size', e => { sel.fontSize = Math.max(3, Number(e.value) || 8); });
            bindProp('prop-weight', e => { sel.fontWeight = e.value; });
            bindProp('prop-color', e => { sel.color = e.value; $('prop-color-hex').value = e.value; });
            bindProp('prop-color-hex', e => { if (/^#[0-9a-f]{6}$/i.test(e.value)) { sel.color = e.value; $('prop-color').value = e.value; } });
            bindProp('prop-align', e => { sel.align = e.value; });
            bindProp('prop-valign', e => { sel.valign = e.value; });
            bindProp('prop-uppercase', e => { sel.uppercase = e.checked; });
            bindProp('prop-italic', e => { sel.italic = e.checked; });
            bindProp('prop-autofit', e => { sel.autoFit = e.checked; });
        } else if (sel.type === 'photo' || sel.type === 'logo') {
            bindProp('prop-img-shape', e => { sel.shape = e.value; });
            bindProp('prop-img-fit', e => { sel.fit = e.value; });
            bindProp('prop-radius', e => { sel.radius = Number(e.value) || 0; });
            bindProp('prop-bw', e => { sel.borderWidth = Number(e.value) || 0; });
            bindProp('prop-bc', e => { sel.borderColor = e.value; $('prop-bc-hex').value = e.value; });
            bindProp('prop-bc-hex', e => { if (/^#[0-9a-f]{6}$/i.test(e.value)) { sel.borderColor = e.value; $('prop-bc').value = e.value; } });
        } else if (sel.type === 'shape') {
            bindProp('prop-shape-type', e => { sel.shapeType = e.value; });
            bindProp('prop-fill', e => { sel.fill = e.value; });
            bindProp('prop-fill2', e => { sel.fill2 = e.value; });
            bindProp('prop-radius', e => { sel.radius = Number(e.value) || 0; });
            bindProp('prop-opacity', e => { sel.opacity = Math.max(0.05, Math.min(1, Number(e.value) || 1)); });
        } else if (sel.type === 'qr') {
            bindProp('prop-radius', e => { sel.radius = Number(e.value) || 0; });
            bindProp('prop-bw', e => { sel.borderWidth = Number(e.value) || 0; });
        }
    }

    function applyThemeColors(primary, accent) {
        const oldP = (state.template.primaryColor || '').toLowerCase();
        const oldA = (state.template.accentColor || '').toLowerCase();
        [state.template.elements, state.template.backElements].forEach(arr => {
            (arr || []).forEach(el => {
                if (el.fill && el.fill.toLowerCase() === oldP) el.fill = primary;
                if (el.fill2 && el.fill2.toLowerCase() === oldP) el.fill2 = primary;
                if (el.borderColor && el.borderColor.toLowerCase() === oldP) el.borderColor = primary;
                if (el.color && el.color.toLowerCase() === oldP) el.color = primary;
                if (el.fill && el.fill.toLowerCase() === oldA) el.fill = accent;
                if (el.stroke && el.stroke.toLowerCase() === oldA) el.stroke = accent;
            });
        });
        state.template.primaryColor = primary;
        state.template.accentColor = accent;
        saveTemplateLocal();
        renderStage();
        showToast('थीम रंग अपडेट हो गए!');
    }

    function addElement(kind) {
        const T = global.IDCardTemplates;
        const w = state.template.widthMm;
        const h = state.template.heightMm;
        let el;
        if (kind === 'field') el = T.baseField(T.uid('fld'), 'Student Field', state.columns[2] || 'Student Name', 4, h / 2 - 2.5, Math.min(40, w - 8), 5, { prefix: '' });
        else if (kind === 'text') el = T.baseText(T.uid('txt'), 'Custom Text', 4, h / 2 - 3, Math.min(40, w - 8), 6, 'नया टेक्स्ट');
        else if (kind === 'photo') el = T.basePhoto((w - 20) / 2, 16, 20, 24);
        else if (kind === 'qr') el = T.baseQr(w - 17, h - 18, 13, 13);
        else if (kind === 'logo') el = T.baseLogo(4, 4, 10, 10);
        else el = T.baseShape(T.uid('shp'), 'Accent Box', 'rounded', 4, h / 2 - 5, Math.min(36, w - 8), 10, { fill: state.template.primaryColor || '#047857', radius: 1.5 });

        currentElements().push(el);
        state.selectedElId = el.id;
        saveTemplateLocal();
        renderLayerList();
        renderInspector();
        renderStage();
    }

    function duplicateSelectedElement() {
        const sel = getSelectedElement();
        if (!sel) return;
        const copy = JSON.parse(JSON.stringify(sel));
        copy.id = global.IDCardTemplates.uid(sel.type);
        copy.label = `${sel.label || sel.type} Copy`;
        copy.x = Math.round((copy.x + 2) * 10) / 10;
        copy.y = Math.round((copy.y + 2) * 10) / 10;
        currentElements().push(copy);
        state.selectedElId = copy.id;
        saveTemplateLocal();
        renderLayerList();
        renderInspector();
        renderStage();
    }

    function deleteSelectedElement() {
        if (!state.selectedElId) return;
        setCurrentElements(currentElements().filter(e => e.id !== state.selectedElId));
        state.selectedElId = null;
        saveTemplateLocal();
        renderLayerList();
        renderInspector();
        renderStage();
    }

    function renderAll() {
        renderLayerList();
        renderInspector();
        renderStage();
    }

    /* ================= EXPORT MODAL & RUNNER ================= */
    function updateExportSummary() {
        const o = state.exportOpts;
        const count = o.scope === 'current' ? 1 : getSelectedRecords().length;
        const layout = global.IDCardRenderer.computeA4Layout(state.template.widthMm, state.template.heightMm, state.a4Config);
        const pages = Math.max(1, Math.ceil(count / layout.perPage));
        const fmtLabel = o.format === 'psd' ? 'असली लेयर वाली PSD' : o.format.toUpperCase();
        const sideLabel = o.includeBack ? ' (आगे + पीछे दोनों)' : '';

        $('export-a4-cap-hint').textContent = `${layout.perPage} कार्ड / A4 (${layout.cols}×${layout.rows})`;
        $('export-jpg-quality-wrap').classList.toggle('hidden', o.format !== 'jpg');

        let txt = '';
        if (o.layout === 'single') {
            if (count === 1 && !(o.format === 'jpg' && o.includeBack)) {
                txt = `आउटपुट: <strong>1 ${fmtLabel} फ़ाइल</strong>${sideLabel} • ${state.template.widthMm}×${state.template.heightMm} mm @ ${o.dpi} DPI`;
            } else if (o.format === 'pdf') {
                txt = `आउटपुट: <strong>1 मल्टी-पेज PDF</strong> (${count * (o.includeBack ? 2 : 1)} पेज)${sideLabel} @ ${o.dpi} DPI`;
            } else {
                txt = `आउटपुट: <strong>1 ZIP फ़ाइल</strong> जिसमें <strong>${count} अलग-अलग ${fmtLabel} फ़ाइलें</strong> होंगी${sideLabel} @ ${o.dpi} DPI`;
            }
        } else {
            const perSheet = o.format === 'psd' ? ' (हर कार्ड अलग Photoshop फ़ोल्डर में)' : '';
            txt = `आउटपुट: <strong>${pages} A4 शीट (${fmtLabel})</strong> — <strong>${count} कार्ड</strong> (${layout.perPage} प्रति पेज)${sideLabel}${perSheet} @ ${o.dpi} DPI`;
        }
        $('export-summary-text').innerHTML = txt;
    }

    function openExportModal(preset) {
        if (preset) Object.assign(state.exportOpts, preset);
        document.querySelectorAll('#export-format-grid .option-card').forEach(b => b.classList.toggle('active', b.dataset.format === state.exportOpts.format));
        document.querySelectorAll('#export-layout-grid .option-card').forEach(b => b.classList.toggle('active', b.dataset.layout === state.exportOpts.layout));
        document.querySelectorAll('#export-scope-grid .option-card').forEach(b => b.classList.toggle('active', b.dataset.scope === state.exportOpts.scope));
        $('export-form-view').classList.remove('hidden');
        $('export-footer-form').classList.remove('hidden');
        $('export-progress-view').classList.add('hidden');
        $('export-footer-progress').classList.add('hidden');
        updateSelectionCounts();
        updateExportSummary();
        $('export-modal').classList.remove('hidden');
    }

    function closeExportModal() {
        $('export-modal').classList.add('hidden');
    }

    async function runExport(customOpts) {
        const o = Object.assign({}, state.exportOpts, customOpts || {});
        const records = o.scope === 'current' ? [getActiveRecord()] : getSelectedRecords();
        if (records.length === 0) {
            showToast('एक्सपोर्ट करने के लिए कम से कम 1 रिकॉर्ड चुनें।', 'error');
            return;
        }

        state.exportCancelled = false;
        $('export-form-view').classList.add('hidden');
        $('export-footer-form').classList.add('hidden');
        $('export-progress-view').classList.remove('hidden');
        $('export-footer-progress').classList.remove('hidden');

        const setProg = (msg, pct) => {
            $('export-progress-status').textContent = msg;
            $('export-progress-pct').textContent = `${pct}%`;
            $('export-progress-fill').style.width = `${pct}%`;
        };

        const runOpts = {
            dpi: Number(o.dpi) || 300,
            quality: Number(o.quality) || 0.95,
            includeBack: Boolean(o.includeBack),
            showSheetFooter: Boolean(o.showSheetFooter),
            side: state.side,
            isCancelled: () => state.exportCancelled
        };

        try {
            const E = global.IDCardExporters;
            let res;
            setProg('एक्सपोर्ट शुरू हो रहा है...', 5);

            if (o.layout === 'a4') {
                if (o.format === 'jpg') res = await E.exportA4Jpg(state.template, records, state.schoolMeta, state.a4Config, runOpts, setProg);
                else if (o.format === 'pdf') res = await E.exportA4Pdf(state.template, records, state.schoolMeta, state.a4Config, runOpts, setProg);
                else res = await E.exportA4Psd(state.template, records, state.schoolMeta, state.a4Config, runOpts, setProg);
            } else {
                if (records.length === 1 && !runOpts.includeBack) {
                    setProg(`${o.format.toUpperCase()} फ़ाइल तैयार हो रही है...`, 40);
                    if (o.format === 'jpg') res = await E.exportSingleJpg(state.template, records[0], state.schoolMeta, runOpts);
                    else if (o.format === 'pdf') res = await E.exportSinglePdf(state.template, records[0], state.schoolMeta, runOpts);
                    else res = await E.exportSinglePsd(state.template, records[0], state.schoolMeta, runOpts);
                    setProg('डाउनलोड तैयार है!', 100);
                } else {
                    if (o.format === 'jpg') res = await E.exportBulkJpgZip(state.template, records, state.schoolMeta, runOpts, setProg);
                    else if (o.format === 'pdf') res = await E.exportBulkPdf(state.template, records, state.schoolMeta, runOpts, setProg);
                    else res = await E.exportBulkPsdZip(state.template, records, state.schoolMeta, runOpts, setProg);
                }
            }

            closeExportModal();
            showToast(`सफलतापूर्वक डाउनलोड हुआ: ${res.fileName}`, 'success');
        } catch (err) {
            closeExportModal();
            if (err && err.message === 'Export cancelled') showToast('एक्सपोर्ट रोक दिया गया।');
            else showToast(`एक्सपोर्ट त्रुटि: ${err.message || err}`, 'error');
        }
    }

    async function handleZipUpload(file) {
        try {
            showToast('ZIP फ़ाइल प्रोसेस हो रही है...');
            const ds = await global.IDCardDataEngine.parseZipFile(file);
            loadImportedDataset(ds);
        } catch (err) {
            showToast(err.message || 'ZIP पढ़ने में त्रुटि हुई', 'error');
        }
    }

    async function handleExcelUpload(file) {
        try {
            const ds = await global.IDCardDataEngine.parseExcelFile(file);
            loadImportedDataset(ds);
        } catch (err) {
            showToast(err.message || 'Excel पढ़ने में त्रुटि हुई', 'error');
        }
    }

    /* ================= EVENT BINDINGS ================= */
    function bindEvents() {
        // Theme
        $('theme-toggle-btn').addEventListener('click', () => {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const next = isDark ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem(STORAGE_THEME_KEY, next);
        });

        // Mode Switch
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.mode = btn.dataset.mode;
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b === btn));
                renderStage();
            });
        });

        // Left Tabs
        document.querySelectorAll('.panel-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                state.activeTab = tab.dataset.tab;
                document.querySelectorAll('.panel-tab').forEach(t => t.classList.toggle('active', t === tab));
                ['data', 'templates', 'layers'].forEach(k => $(`tab-${k}`).classList.toggle('hidden', k !== state.activeTab));
            });
        });

        // Side Toggle
        document.querySelectorAll('.side-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.side = btn.dataset.side;
                state.selectedElId = null;
                document.querySelectorAll('.side-btn').forEach(b => b.classList.toggle('active', b === btn));
                renderAll();
            });
        });

        // Imports
        $('header-import-btn').addEventListener('click', () => $('input-zip-file').click());
        $('zip-dropzone').addEventListener('click', () => $('input-zip-file').click());
        $('btn-upload-excel').addEventListener('click', () => $('input-excel-file').click());
        $('btn-upload-photos').addEventListener('click', () => $('input-photos-folder').click());
        $('btn-load-demo').addEventListener('click', () => { loadDemoData(); showToast('डेमो डेटा रीसेट हो गया।'); });

        const dz = $('zip-dropzone');
        dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
        dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
        dz.addEventListener('drop', (e) => {
            e.preventDefault();
            dz.classList.remove('dragover');
            const f = e.dataTransfer.files[0];
            if (!f) return;
            if (/\.zip$/i.test(f.name)) handleZipUpload(f);
            else if (/\.(xlsx|xls|csv)$/i.test(f.name)) handleExcelUpload(f);
            else showToast('कृपया .zip या .xlsx फ़ाइल ड्रॉप करें।', 'error');
        });

        $('input-zip-file').addEventListener('change', e => { if (e.target.files[0]) handleZipUpload(e.target.files[0]); e.target.value = ''; });
        $('input-excel-file').addEventListener('change', e => { if (e.target.files[0]) handleExcelUpload(e.target.files[0]); e.target.value = ''; });
        $('input-photos-folder').addEventListener('change', e => {
            if (!e.target.files.length) return;
            const res = global.IDCardDataEngine.attachImageFilesToRecords(state.records, e.target.files);
            state.objectUrls = state.objectUrls.concat(res.objectUrls);
            $('data-stats-bar').innerHTML = `<span>कुल: <strong>${state.records.length}</strong></span><span>फ़ोटो मैच: <strong>${res.matchedPhotos}</strong></span><span>QR मैच: <strong>${res.matchedQrs}</strong></span>`;
            renderRecordList();
            renderStage();
            showToast(`${res.addedImages} इमेज लोड हुईं (${res.matchedPhotos} फ़ोटो मैच)!`, 'success');
            e.target.value = '';
        });

        // Search & Filter & Select All
        $('search-records').addEventListener('input', applyRecordFilters);
        $('filter-class').addEventListener('change', applyRecordFilters);
        $('chk-select-all').addEventListener('change', (e) => {
            const checked = e.target.checked;
            state.filteredIndices.forEach(i => {
                if (checked) state.selectedUids.add(state.records[i]._uid);
                else state.selectedUids.delete(state.records[i]._uid);
            });
            renderRecordList();
            if (state.mode === 'a4') renderStage();
        });

        // Custom Background & Logo Uploads
        const bindImgUpload = (btnId, inpId, onDataUrl) => {
            $(btnId).addEventListener('click', () => $(inpId).click());
            $(inpId).addEventListener('change', async (e) => {
                const f = e.target.files[0];
                if (!f) return;
                const url = await global.IDCardDataEngine.blobToDataUrl(f);
                onDataUrl(url);
                saveTemplateLocal();
                renderStage();
                e.target.value = '';
            });
        };
        bindImgUpload('btn-upload-bg-front', 'input-bg-front', url => { state.template.bgImage = url; showToast('आगे का बैकग्राउंड सेट हो गया!', 'success'); });
        bindImgUpload('btn-upload-bg-back', 'input-bg-back', url => { state.template.backBgImage = url; showToast('पीछे का बैकग्राउंड सेट हो गया!', 'success'); });
        $('input-school-logo').addEventListener('change', async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            state.schoolMeta.logoDataUrl = await global.IDCardDataEngine.blobToDataUrl(f);
            renderStage();
            showToast('स्कूल लोगो अपडेट हो गया!', 'success');
            e.target.value = '';
        });
        $('btn-clear-bg-front').addEventListener('click', () => { state.template.bgImage = ''; saveTemplateLocal(); renderStage(); });
        $('btn-clear-bg-back').addEventListener('click', () => { state.template.backBgImage = ''; saveTemplateLocal(); renderStage(); });

        // Card Size
        $('btn-size-portrait').addEventListener('click', () => { state.template.widthMm = 54; state.template.heightMm = 86; state.template.orientation = 'portrait'; saveTemplateLocal(); fitZoom(); renderStage(); });
        $('btn-size-landscape').addEventListener('click', () => { state.template.widthMm = 86; state.template.heightMm = 54; state.template.orientation = 'landscape'; saveTemplateLocal(); fitZoom(); renderStage(); });
        $('card-width-mm').addEventListener('change', e => { state.template.widthMm = Math.max(25, Math.min(200, Number(e.target.value) || 54)); saveTemplateLocal(); fitZoom(); renderStage(); });
        $('card-height-mm').addEventListener('change', e => { state.template.heightMm = Math.max(25, Math.min(250, Number(e.target.value) || 86)); saveTemplateLocal(); fitZoom(); renderStage(); });

        // Template JSON Save/Load
        $('btn-save-template-json').addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(state.template, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `${global.IDCardDataEngine.sanitizeFilename(state.template.name || 'template')}.json`;
            a.click();
            showToast('टेम्पलेट JSON सेव हो गया!', 'success');
        });
        $('btn-load-template-json').addEventListener('click', () => $('input-template-json').click());
        $('input-template-json').addEventListener('change', async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            try {
                const parsed = JSON.parse(await f.text());
                if (!parsed || !Array.isArray(parsed.elements)) throw new Error('Invalid template JSON');
                state.template = parsed;
                state.selectedElId = null;
                saveTemplateLocal();
                fitZoom();
                renderAll();
                showToast('टेम्पलेट लोड हो गया!', 'success');
            } catch (err) {
                showToast('टेम्पलेट JSON पढ़ने में त्रुटि', 'error');
            }
            e.target.value = '';
        });

        // Add Element buttons
        document.querySelectorAll('[data-add]').forEach(btn => {
            btn.addEventListener('click', () => addElement(btn.dataset.add));
        });

        // Click empty stage to deselect
        $('stage-canvas-wrap').addEventListener('pointerdown', (e) => {
            if (e.target === $('stage-canvas-wrap') || e.target === $('card-preview-canvas') || e.target === $('element-overlay')) {
                if (state.selectedElId) {
                    state.selectedElId = null;
                    renderLayerList();
                    renderInspector();
                    renderOverlayBoxes();
                }
            }
        });
        $('inspector-deselect-btn').addEventListener('click', () => {
            state.selectedElId = null;
            renderLayerList();
            renderInspector();
            renderOverlayBoxes();
        });

        // Zoom
        $('zoom-in-btn').addEventListener('click', () => { state.zoom = Math.min(2.4, Math.round((state.zoom + 0.1) * 10) / 10); $('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`; renderStage(); });
        $('zoom-out-btn').addEventListener('click', () => { state.zoom = Math.max(0.4, Math.round((state.zoom - 0.1) * 10) / 10); $('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`; renderStage(); });
        $('zoom-fit-btn').addEventListener('click', () => { fitZoom(); renderStage(); });

        // Record Nav
        $('prev-record-btn').addEventListener('click', () => {
            if (!state.records.length) return;
            state.activeRecordIdx = (state.activeRecordIdx - 1 + state.records.length) % state.records.length;
            renderRecordList();
            renderStage();
        });
        $('next-record-btn').addEventListener('click', () => {
            if (!state.records.length) return;
            state.activeRecordIdx = (state.activeRecordIdx + 1) % state.records.length;
            renderRecordList();
            renderStage();
        });

        // A4 Controls
        const bindA4 = (id, key, isBool, isNum) => {
            $(id).addEventListener('change', (e) => {
                state.a4Config[key] = isBool ? e.target.checked : (isNum ? Number(e.target.value) || 0 : e.target.value);
                state.a4Page = 0;
                renderStage();
            });
        };
        bindA4('a4-orientation', 'pageOrientation', false, false);
        bindA4('a4-margin-x', 'marginX', false, true);
        bindA4('a4-margin-y', 'marginY', false, true);
        bindA4('a4-gap-x', 'gapX', false, true);
        bindA4('a4-gap-y', 'gapY', false, true);
        bindA4('a4-cols', 'cols', false, true);
        bindA4('a4-rows', 'rows', false, true);
        bindA4('a4-rotate-cards', 'rotateCards', true, false);
        bindA4('a4-crop-marks', 'cropMarks', true, false);
        bindA4('a4-cut-border', 'cutBorder', true, false);
        bindA4('a4-mirror-back', 'mirrorBack', true, false);

        $('a4-prev-page').addEventListener('click', () => { if (state.a4Page > 0) { state.a4Page--; renderStage(); } });
        $('a4-next-page').addEventListener('click', () => { state.a4Page++; renderStage(); });

        // Quick Single Exports
        $('quick-single-jpg').addEventListener('click', () => { openExportModal({ format: 'jpg', layout: 'single', scope: 'current' }); runExport(); });
        $('quick-single-pdf').addEventListener('click', () => { openExportModal({ format: 'pdf', layout: 'single', scope: 'current' }); runExport(); });
        $('quick-single-psd').addEventListener('click', () => { openExportModal({ format: 'psd', layout: 'single', scope: 'current' }); runExport(); });

        // Export Modal
        $('open-export-btn').addEventListener('click', () => openExportModal({ layout: state.mode === 'a4' ? 'a4' : 'single' }));
        $('close-export-modal').addEventListener('click', closeExportModal);
        $('cancel-export-modal').addEventListener('click', closeExportModal);
        $('abort-export-btn').addEventListener('click', () => { state.exportCancelled = true; });
        $('start-export-btn').addEventListener('click', () => runExport());

        document.querySelectorAll('#export-format-grid .option-card').forEach(btn => {
            btn.addEventListener('click', () => {
                state.exportOpts.format = btn.dataset.format;
                document.querySelectorAll('#export-format-grid .option-card').forEach(b => b.classList.toggle('active', b === btn));
                updateExportSummary();
            });
        });
        document.querySelectorAll('#export-layout-grid .option-card').forEach(btn => {
            btn.addEventListener('click', () => {
                state.exportOpts.layout = btn.dataset.layout;
                document.querySelectorAll('#export-layout-grid .option-card').forEach(b => b.classList.toggle('active', b === btn));
                updateExportSummary();
            });
        });
        document.querySelectorAll('#export-scope-grid .option-card').forEach(btn => {
            btn.addEventListener('click', () => {
                state.exportOpts.scope = btn.dataset.scope;
                document.querySelectorAll('#export-scope-grid .option-card').forEach(b => b.classList.toggle('active', b === btn));
                updateExportSummary();
            });
        });
        $('export-dpi').addEventListener('change', e => { state.exportOpts.dpi = Number(e.target.value); updateExportSummary(); });
        $('export-jpg-quality').addEventListener('input', e => {
            state.exportOpts.quality = Number(e.target.value) / 100;
            $('export-jpg-quality-val').textContent = `${e.target.value}%`;
        });
        $('export-include-back').addEventListener('change', e => { state.exportOpts.includeBack = e.target.checked; updateExportSummary(); });
        $('export-sheet-footer').addEventListener('change', e => { state.exportOpts.showSheetFooter = e.target.checked; });

        // Keyboard Shortcuts
        window.addEventListener('keydown', (e) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target && e.target.tagName) || '')) return;
            if (state.mode !== 'designer') return;
            const sel = getSelectedElement();
            if (!sel) return;

            if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                deleteSelectedElement();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
                e.preventDefault();
                duplicateSelectedElement();
            } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !sel.locked) {
                e.preventDefault();
                const step = e.shiftKey ? 1 : 0.2;
                if (e.key === 'ArrowLeft') sel.x = Math.round((sel.x - step) * 10) / 10;
                if (e.key === 'ArrowRight') sel.x = Math.round((sel.x + step) * 10) / 10;
                if (e.key === 'ArrowUp') sel.y = Math.round((sel.y - step) * 10) / 10;
                if (e.key === 'ArrowDown') sel.y = Math.round((sel.y + step) * 10) / 10;
                saveTemplateLocal();
                renderStage();
                syncInspectorPositionInputs(sel);
            }
        });

        window.addEventListener('resize', () => {
            if (state.mode === 'designer') fitZoom();
            renderStage();
        });
    }

    /* ================= PUBLIC INTEGRATION BRIDGE ================= */
    global.IDentifyCardStudio = {
        version: '1.0.0',
        loadRecords(recordsArray, schoolMeta) {
            const list = (recordsArray || []).map((r, i) => global.IDCardDataEngine.normalizeRecord(r, i));
            loadImportedDataset({
                records: list,
                columns: global.IDCardDataEngine.detectColumns(list),
                schoolMeta: schoolMeta || {},
                stats: { total: list.length, matchedPhotos: list.filter(r => r._photoUrl).length, matchedQrs: list.filter(r => r._qrUrl).length }
            });
        },
        loadTemplate(tplObj) {
            if (!tplObj || !Array.isArray(tplObj.elements)) return;
            state.template = global.IDCardTemplates.cloneTemplate(tplObj);
            state.selectedElId = null;
            fitZoom();
            renderAll();
        },
        getState() {
            return {
                recordCount: state.records.length,
                selectedCount: state.selectedUids.size,
                template: state.template,
                a4Config: state.a4Config
            };
        },
        openExportModal
    };

    // Allow future Admin_Panel / School_Panel integration via iframe or window.open postMessage
    window.addEventListener('message', (e) => {
        if (e.origin !== window.location.origin && e.origin !== 'null') return;
        const msg = e.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'IDENTIFY_LOAD_RECORDS' && Array.isArray(msg.records)) {
            global.IDentifyCardStudio.loadRecords(msg.records, msg.schoolMeta || {});
        }
    });

    /* ================= BOOTSTRAP ================= */
    function init() {
        const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
        if (savedTheme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');

        try {
            const savedTpl = localStorage.getItem(STORAGE_TPL_KEY);
            state.template = savedTpl ? JSON.parse(savedTpl) : global.IDCardTemplates.cloneTemplate(global.IDCardTemplates.BUILTIN_TEMPLATES[0]);
        } catch (e) {
            state.template = global.IDCardTemplates.cloneTemplate(global.IDCardTemplates.BUILTIN_TEMPLATES[0]);
        }

        bindEvents();
        loadDemoData();
        fitZoom();
        renderStage();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window);
