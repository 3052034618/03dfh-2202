(() => {
    'use strict';

    const TYPE_LABELS = {
        truck: '厢式车',
        container: '冷藏箱',
        box: '保温周转箱',
        warehouse: '冷库暂存区'
    };

    const TEMP_LABELS = {
        frozen: '冷冻区 (-18°C ~ -25°C)',
        chilled: '冷藏区 (0°C ~ 8°C)',
        constant: '恒温区 (15°C ~ 25°C)',
        deep: '深冷冻区 (-40°C ~ -60°C)'
    };

    const STACK_LABELS = {
        pallet: '托盘堆码',
        bulk: '散货堆放',
        shelf: '货架存放',
        empty: '空箱/空载'
    };

    const PROBE_TYPE_COLORS = {
        door: '#ef5350',
        evap: '#ab47bc',
        deep: '#ff9800',
        blind: '#78909c',
        general: '#42a5f5'
    };

    const PROBE_TYPE_LABELS = {
        door: '门区监测点',
        evap: '回风/蒸发器监测点',
        deep: '货堆深处监测点',
        blind: '盲区观察点',
        general: '常规监测点'
    };

    const FIX_LABELS = {
        magnetic: '磁吸固定',
        bracket: '支架固定',
        suspend: '悬挂',
        embedded: '埋入货物',
        sticky: '粘贴'
    };

    const state = {
        containerType: 'truck',
        length: 6,
        width: 2.4,
        height: 2.5,
        tempRange: 'frozen',
        stack: 'pallet',
        evapPos: 'front',
        doorPos: 'rear',
        probes: [],
        selectedProbeId: null,
        editingProbeId: null,
        isDragging: false,
        dragOffset: { x: 0, y: 0 },
        isAddingMode: false
    };

    let probeIdCounter = 1;

    const canvas = document.getElementById('planCanvas');
    const ctx = canvas.getContext('2d');

    function init() {
        bindTypeButtons();
        bindFormInputs();
        bindButtons();
        bindCanvasEvents();
        bindModalEvents();
        bindKeyboardEvents();
        draw();
        updateContainerInfo();
        updateProbeList();
        updateRiskPanel();
    }

    function bindTypeButtons() {
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.containerType = btn.dataset.type;
                applyTypeDefaults();
                updateContainerInfo();
                draw();
            });
        });
    }

    function applyTypeDefaults() {
        switch (state.containerType) {
            case 'truck':
                state.length = 6; state.width = 2.4; state.height = 2.5;
                state.evapPos = 'front'; state.doorPos = 'rear';
                break;
            case 'container':
                state.length = 12; state.width = 2.4; state.height = 2.6;
                state.evapPos = 'front'; state.doorPos = 'rear';
                break;
            case 'box':
                state.length = 1.2; state.width = 0.8; state.height = 0.6;
                state.evapPos = 'side'; state.doorPos = 'side';
                break;
            case 'warehouse':
                state.length = 20; state.width = 10; state.height = 4;
                state.evapPos = 'ceiling'; state.doorPos = 'side';
                break;
        }
        document.getElementById('length').value = state.length;
        document.getElementById('width').value = state.width;
        document.getElementById('height').value = state.height;
        document.querySelector(`input[name="evap"][value="${state.evapPos}"]`).checked = true;
        document.querySelector(`input[name="door"][value="${state.doorPos}"]`).checked = true;
    }

    function bindFormInputs() {
        document.getElementById('length').addEventListener('input', e => {
            state.length = parseFloat(e.target.value) || 0;
            updateContainerInfo();
            draw();
        });
        document.getElementById('width').addEventListener('input', e => {
            state.width = parseFloat(e.target.value) || 0;
            updateContainerInfo();
            draw();
        });
        document.getElementById('height').addEventListener('input', e => {
            state.height = parseFloat(e.target.value) || 0;
            updateContainerInfo();
            draw();
        });
        document.getElementById('tempRange').addEventListener('change', e => {
            state.tempRange = e.target.value;
        });
        document.querySelectorAll('input[name="stack"]').forEach(r => {
            r.addEventListener('change', e => { if (e.target.checked) state.stack = e.target.value; draw(); });
        });
        document.querySelectorAll('input[name="evap"]').forEach(r => {
            r.addEventListener('change', e => { if (e.target.checked) state.evapPos = e.target.value; draw(); });
        });
        document.querySelectorAll('input[name="door"]').forEach(r => {
            r.addEventListener('change', e => { if (e.target.checked) state.doorPos = e.target.value; draw(); });
        });
    }

    function bindButtons() {
        document.getElementById('generateBtn').addEventListener('click', generateProbes);
        document.getElementById('addProbeBtn').addEventListener('click', () => {
            state.isAddingMode = !state.isAddingMode;
            canvas.classList.toggle('can-add', state.isAddingMode);
            const btn = document.getElementById('addProbeBtn');
            btn.textContent = state.isAddingMode ? '❌ 点击画布放置探头' : '➕ 新增探头';
        });
        document.getElementById('clearBtn').addEventListener('click', () => {
            if (state.probes.length > 0 && confirm('确定要清空所有探头吗？')) {
                state.probes = [];
                state.selectedProbeId = null;
                probeIdCounter = 1;
                updateProbeList();
                updateRiskPanel();
                draw();
            }
        });
        document.getElementById('exportBtn').addEventListener('click', exportDiagram);
    }

    function bindCanvasEvents() {
        canvas.addEventListener('mousedown', onCanvasMouseDown);
        canvas.addEventListener('mousemove', onCanvasMouseMove);
        canvas.addEventListener('mouseup', onCanvasMouseUp);
        canvas.addEventListener('mouseleave', onCanvasMouseUp);
        canvas.addEventListener('dblclick', onCanvasDblClick);
    }

    function bindModalEvents() {
        document.getElementById('cancelProbeBtn').addEventListener('click', closeModal);
        document.getElementById('saveProbeBtn').addEventListener('click', saveProbeFromModal);
        document.getElementById('deleteProbeBtn').addEventListener('click', () => {
            if (state.editingProbeId !== null) {
                deleteProbe(state.editingProbeId);
                closeModal();
            }
        });
        document.getElementById('probeModal').addEventListener('click', e => {
            if (e.target.id === 'probeModal') closeModal();
        });
    }

    function bindKeyboardEvents() {
        document.addEventListener('keydown', e => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedProbeId !== null) {
                if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                    deleteProbe(state.selectedProbeId);
                }
            }
            if (e.key === 'Escape') {
                closeModal();
                state.isAddingMode = false;
                canvas.classList.remove('can-add');
                document.getElementById('addProbeBtn').textContent = '➕ 新增探头';
                state.selectedProbeId = null;
                draw();
            }
        });
    }

    function getCanvasMetrics(targetCanvas) {
        const c = targetCanvas || canvas;
        const padding = 60;
        const cw = c.width;
        const ch = c.height;
        const usableW = cw - padding * 2;
        const usableH = ch - padding * 2;
        const scaleX = usableW / state.length;
        const scaleY = usableH / state.width;
        const scale = Math.min(scaleX, scaleY);
        const drawW = state.length * scale;
        const drawH = state.width * scale;
        const offsetX = (cw - drawW) / 2;
        const offsetY = (ch - drawH) / 2;
        return { padding, cw, ch, scale, drawW, drawH, offsetX, offsetY };
    }

    function metersToCanvas(mx, my, metrics) {
        const m = metrics || getCanvasMetrics();
        return {
            x: m.offsetX + mx * m.scale,
            y: m.offsetY + my * m.scale
        };
    }

    function canvasToMeters(cx, cy) {
        const m = getCanvasMetrics();
        const rect = canvas.getBoundingClientRect();
        const scaleRatioX = canvas.width / rect.width;
        const scaleRatioY = canvas.height / rect.height;
        const px = (cx - rect.left) * scaleRatioX;
        const py = (cy - rect.top) * scaleRatioY;
        return {
            x: Math.max(0, Math.min(state.length, (px - m.offsetX) / m.scale)),
            y: Math.max(0, Math.min(state.width, (py - m.offsetY) / m.scale))
        };
    }

    function getDoorZones() {
        const zones = [];
        const depth = Math.min(1.5, state.length * 0.2);
        if (state.doorPos === 'rear' || state.doorPos === 'both') {
            zones.push({ x1: state.length - depth, y1: 0, x2: state.length, y2: state.width, type: 'door', label: '后门区' });
        }
        if (state.doorPos === 'side') {
            zones.push({ x1: 0, y1: state.width - depth, x2: state.length, y2: state.width, type: 'door', label: '侧门区' });
        }
        if (state.doorPos === 'both') {
            zones.push({ x1: 0, y1: 0, x2: depth, y2: state.width, type: 'door', label: '前门区' });
        }
        return zones;
    }

    function getEvapZones() {
        const zones = [];
        const size = Math.min(2, state.length * 0.15, state.width * 0.3);
        if (state.evapPos === 'front') {
            zones.push({ x1: 0, y1: 0, x2: size, y2: state.width, type: 'evap', label: '蒸发器/机组' });
        } else if (state.evapPos === 'ceiling') {
            zones.push({ x1: state.length * 0.35, y1: 0, x2: state.length * 0.65, y2: size * 0.6, type: 'evap', label: '顶部机组' });
        } else if (state.evapPos === 'side') {
            zones.push({ x1: 0, y1: 0, x2: size * 0.5, y2: size, type: 'evap', label: '侧部机组' });
        }
        return zones;
    }

    function getDeepZones() {
        const zones = [];
        if (state.stack === 'empty') return zones;
        const margin = 0.5;
        const cx = state.length / 2;
        const cy = state.width / 2;
        const w = Math.max(1, state.length * 0.4);
        const h = Math.max(1, state.width * 0.4);
        zones.push({
            x1: Math.max(margin, cx - w / 2),
            y1: Math.max(margin, cy - h / 2),
            x2: Math.min(state.length - margin, cx + w / 2),
            y2: Math.min(state.width - margin, cy + h / 2),
            type: 'deep',
            label: '货堆中心'
        });
        return zones;
    }

    function getBlindZones() {
        const zones = [];
        const s = Math.min(1, state.length * 0.1);
        const corners = [
            { x1: 0, y1: 0, x2: s, y2: s, label: '左上角' },
            { x1: state.length - s, y1: 0, x2: state.length, y2: s, label: '右上角' },
            { x1: 0, y1: state.width - s, x2: s, y2: state.width, label: '左下角' },
            { x1: state.length - s, y1: state.width - s, x2: state.length, y2: state.width, label: '右下角' }
        ];
        corners.forEach(c => zones.push({ ...c, type: 'blind' }));
        return zones;
    }

    function generateProbes() {
        state.probes = [];
        probeIdCounter = 1;
        const volume = state.length * state.width * state.height;
        const doorZones = getDoorZones();
        const evapZones = getEvapZones();
        const deepZones = getDeepZones();
        const blindZones = getBlindZones();

        doorZones.forEach((z, i) => {
            addProbeAuto({
                x: (z.x1 + z.x2) / 2,
                y: (z.y1 + z.y2) / 2,
                type: 'door',
                name: `门区探头${i + 1}`,
                height: Math.min(1.8, state.height * 0.7),
                fix: state.containerType === 'box' ? 'sticky' : 'magnetic',
                note: '靠近门口，温度波动较大，需重点监测'
            });
        });

        evapZones.forEach((z, i) => {
            const px = state.evapPos === 'front' ? z.x2 + 0.5 :
                     state.evapPos === 'ceiling' ? (z.x1 + z.x2) / 2 :
                     z.x2 + 0.3;
            const py = state.evapPos === 'ceiling' ? z.y2 + 0.3 :
                     state.evapPos === 'side' ? (z.y1 + z.y2) / 2 :
                     (z.y1 + z.y2) / 2;
            addProbeAuto({
                x: Math.max(0.3, Math.min(state.length - 0.3, px)),
                y: Math.max(0.3, Math.min(state.width - 0.3, py)),
                type: 'evap',
                name: `回风探头${i + 1}`,
                height: Math.min(2.0, state.height * 0.8),
                fix: 'bracket',
                note: '监测回风温度，评估制冷效果，避免直吹'
            });
        });

        deepZones.forEach((z, i) => {
            addProbeAuto({
                x: (z.x1 + z.x2) / 2,
                y: (z.y1 + z.y2) / 2,
                type: 'deep',
                name: `货芯探头${i + 1}`,
                height: state.height * 0.5,
                fix: 'embedded',
                note: '埋入货物中心，监测货物真实温度'
            });
        });

        const useBlinds = state.containerType === 'warehouse' || state.containerType === 'container';
        if (useBlinds) {
            blindZones.forEach((z, i) => {
                if (i < 2) {
                    addProbeAuto({
                        x: (z.x1 + z.x2) / 2,
                        y: (z.y1 + z.y2) / 2,
                        type: 'blind',
                        name: `盲区监测${i + 1}`,
                        height: state.height * 0.6,
                        fix: 'magnetic',
                        note: '角落盲区，空气流通差，易出现温度异常'
                    });
                }
            });
        }

        const extraCount = Math.max(0, Math.floor(volume / 30) - state.probes.length);
        for (let i = 0; i < extraCount; i++) {
            const grid = Math.ceil(Math.sqrt(extraCount + 4));
            const gx = (i % grid) + 1;
            const gy = Math.floor(i / grid) + 1;
            addProbeAuto({
                x: (state.length * gx) / (grid + 1),
                y: (state.width * gy) / (grid + 1),
                type: 'general',
                name: `常规探头${i + 1}`,
                height: state.height * 0.6,
                fix: 'suspend',
                note: '补充监测点，均匀覆盖空间'
            });
        }

        if (state.probes.length === 0) {
            addProbeAuto({
                x: state.length / 2,
                y: state.width / 2,
                type: 'general',
                name: '监测探头1',
                height: state.height * 0.6,
                fix: 'suspend',
                note: '空间中心点，代表性监测'
            });
        }

        state.selectedProbeId = null;
        updateProbeList();
        updateRiskPanel();
        draw();
    }

    function addProbeAuto(p) {
        state.probes.push({
            id: probeIdCounter++,
            x: p.x,
            y: p.y,
            type: p.type,
            name: p.name,
            height: p.height,
            fix: p.fix,
            note: p.note
        });
    }

    function onCanvasMouseDown(e) {
        const pos = canvasToMeters(e.clientX, e.clientY);

        if (state.isAddingMode) {
            const newProbe = {
                id: probeIdCounter++,
                x: pos.x,
                y: pos.y,
                type: 'general',
                name: `探头${probeIdCounter - 1}`,
                height: state.height * 0.6,
                fix: 'suspend',
                note: ''
            };
            state.probes.push(newProbe);
            state.selectedProbeId = newProbe.id;
            state.isAddingMode = false;
            canvas.classList.remove('can-add');
            document.getElementById('addProbeBtn').textContent = '➕ 新增探头';
            updateProbeList();
            updateRiskPanel();
            draw();
            openModal(newProbe.id);
            return;
        }

        const hit = findProbeAt(pos.x, pos.y);
        if (hit) {
            state.selectedProbeId = hit.id;
            state.isDragging = true;
            state.dragOffset = { x: pos.x - hit.x, y: pos.y - hit.y };
            updateProbeList();
            draw();
        } else {
            state.selectedProbeId = null;
            updateProbeList();
            draw();
        }
    }

    function onCanvasMouseMove(e) {
        if (!state.isDragging || state.selectedProbeId === null) return;
        const pos = canvasToMeters(e.clientX, e.clientY);
        const probe = state.probes.find(p => p.id === state.selectedProbeId);
        if (probe) {
            probe.x = Math.max(0.1, Math.min(state.length - 0.1, pos.x - state.dragOffset.x));
            probe.y = Math.max(0.1, Math.min(state.width - 0.1, pos.y - state.dragOffset.y));
            updateProbeList();
            updateRiskPanel();
            draw();
        }
    }

    function onCanvasMouseUp() {
        state.isDragging = false;
    }

    function onCanvasDblClick(e) {
        const pos = canvasToMeters(e.clientX, e.clientY);
        const hit = findProbeAt(pos.x, pos.y);
        if (hit) {
            openModal(hit.id);
        }
    }

    function findProbeAt(mx, my) {
        const m = getCanvasMetrics();
        const hitRadiusPx = 18;
        const hitRadiusM = hitRadiusPx / m.scale;
        for (let i = state.probes.length - 1; i >= 0; i--) {
            const p = state.probes[i];
            const dx = mx - p.x;
            const dy = my - p.y;
            if (Math.sqrt(dx * dx + dy * dy) <= hitRadiusM) return p;
        }
        return null;
    }

    function deleteProbe(id) {
        state.probes = state.probes.filter(p => p.id !== id);
        if (state.selectedProbeId === id) state.selectedProbeId = null;
        updateProbeList();
        updateRiskPanel();
        draw();
    }

    function openModal(id) {
        const probe = state.probes.find(p => p.id === id);
        if (!probe) return;
        state.editingProbeId = id;
        document.getElementById('probeName').value = probe.name;
        document.getElementById('probeType').value = probe.type;
        document.getElementById('probeHeight').value = probe.height;
        document.getElementById('probeFix').value = probe.fix;
        document.getElementById('probeNote').value = probe.note;
        document.getElementById('probeModal').classList.remove('hidden');
    }

    function closeModal() {
        state.editingProbeId = null;
        document.getElementById('probeModal').classList.add('hidden');
    }

    function saveProbeFromModal() {
        const probe = state.probes.find(p => p.id === state.editingProbeId);
        if (!probe) return closeModal();
        probe.name = document.getElementById('probeName').value || `探头${probe.id}`;
        probe.type = document.getElementById('probeType').value;
        probe.height = parseFloat(document.getElementById('probeHeight').value) || 1.5;
        probe.fix = document.getElementById('probeFix').value;
        probe.note = document.getElementById('probeNote').value;
        updateProbeList();
        updateRiskPanel();
        draw();
        closeModal();
    }

    function updateProbeList() {
        const el = document.getElementById('probeListContent');
        if (state.probes.length === 0) {
            el.innerHTML = '<p class="hint">暂无探头，请点击"生成布点方案"或"新增探头"</p>';
            return;
        }
        el.innerHTML = state.probes.map(p => `
            <div class="probe-list-item type-${p.type} ${state.selectedProbeId === p.id ? 'selected' : ''}" data-id="${p.id}">
                <div class="probe-info">
                    <div class="probe-name">${escapeHtml(p.name)}</div>
                    <div class="probe-detail">${PROBE_TYPE_LABELS[p.type]} · 位置(${p.x.toFixed(1)},${p.y.toFixed(1)}) · 高${p.height.toFixed(1)}m</div>
                </div>
                <button class="probe-del" data-id="${p.id}" title="删除">✕</button>
            </div>
        `).join('');
        el.querySelectorAll('.probe-list-item').forEach(item => {
            item.addEventListener('click', e => {
                if (e.target.classList.contains('probe-del')) return;
                state.selectedProbeId = parseInt(item.dataset.id);
                updateProbeList();
                draw();
            });
        });
        el.querySelectorAll('.probe-del').forEach(btn => {
            btn.addEventListener('click', e => {
                e.stopPropagation();
                deleteProbe(parseInt(btn.dataset.id));
            });
        });
    }

    function checkRisks() {
        const risks = [];
        if (state.probes.length === 0) {
            risks.push({ level: 'error', text: '尚未布设任何探头' });
            return risks;
        }

        const doorZones = getDoorZones();
        const evapZones = getEvapZones();
        const deepZones = getDeepZones();

        let doorCovered = 0;
        doorZones.forEach(z => {
            const covered = state.probes.some(p =>
                p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2
            );
            if (covered) doorCovered++;
        });
        if (doorZones.length > 0) {
            if (doorCovered === doorZones.length) {
                risks.push({ level: 'ok', text: `门区已全部覆盖 (${doorCovered}/${doorZones.length})` });
            } else if (doorCovered > 0) {
                risks.push({ level: 'warning', text: `门区部分覆盖 (${doorCovered}/${doorZones.length})，靠门频繁开合区域温度波动大，建议全部覆盖` });
            } else {
                risks.push({ level: 'error', text: '门区未覆盖！靠门频繁开合是最高风险区域，必须布设探头' });
            }
        }

        let evapCovered = 0;
        evapZones.forEach(z => {
            const zcx = (z.x1 + z.x2) / 2;
            const zcy = (z.y1 + z.y2) / 2;
            const near = state.probes.filter(p => {
                const dist = Math.sqrt(Math.pow(p.x - zcx, 2) + Math.pow(p.y - zcy, 2));
                return dist < 3;
            });
            const tooClose = near.some(p => {
                const dist = Math.sqrt(Math.pow(p.x - zcx, 2) + Math.pow(p.y - zcy, 2));
                return dist < 0.5;
            });
            if (near.length > 0) {
                evapCovered++;
                if (tooClose) {
                    risks.push({ level: 'warning', text: `蒸发器附近有探头距离过近（<0.5m），直吹可能导致读数偏低，建议移至0.5-2m范围` });
                }
            }
        });
        if (evapZones.length > 0) {
            if (evapCovered === evapZones.length) {
                risks.push({ level: 'ok', text: `蒸发器/回风口监测已覆盖` });
            } else {
                risks.push({ level: 'warning', text: `蒸发器/回风口未监测，建议在回风处布设探头评估制冷效果` });
            }
        }

        if (state.stack !== 'empty') {
            let deepCovered = 0;
            deepZones.forEach(z => {
                const covered = state.probes.some(p =>
                    p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2 && p.type === 'deep'
                );
                if (covered) deepCovered++;
            });
            if (deepZones.length > 0) {
                if (deepCovered > 0) {
                    risks.push({ level: 'ok', text: `货堆深处已布设核心温度监测` });
                } else {
                    risks.push({ level: 'warning', text: `货堆深处未监测，货物中心温度可能与空气温度存在差异` });
                }
            }
        }

        let blockedRisk = false;
        state.probes.forEach(p => {
            if (state.stack === 'bulk' && p.type !== 'deep' && p.height < state.height * 0.7) {
                blockedRisk = true;
            }
        });
        if (blockedRisk) {
            risks.push({ level: 'warning', text: `散货堆放时部分探头位置较低，可能被货物遮挡，建议提高悬挂高度` });
        }

        const totalArea = state.length * state.width;
        const coveredArea = state.probes.length * 9;
        if (coveredArea < totalArea * 0.6 && state.probes.length < 3) {
            risks.push({ level: 'warning', text: `探头数量偏少，空间覆盖不足，建议增加监测点` });
        } else {
            risks.push({ level: 'ok', text: `共布设 ${state.probes.length} 个探头，覆盖基本合理` });
        }

        return risks;
    }

    function updateRiskPanel() {
        const panel = document.getElementById('riskPanel');
        const risks = checkRisks();
        if (risks.length === 0) {
            panel.innerHTML = '<p class="hint">生成布点方案后显示风险检测结果</p>';
            return;
        }
        panel.innerHTML = risks.map(r => `
            <div class="risk-item ${r.level}">
                <span class="risk-icon">${r.level === 'ok' ? '✓' : r.level === 'warning' ? '⚠' : '✕'}</span>
                <span>${r.text}</span>
            </div>
        `).join('');
    }

    function updateContainerInfo() {
        const el = document.getElementById('containerInfo');
        const vol = (state.length * state.width * state.height).toFixed(1);
        el.textContent = `${TYPE_LABELS[state.containerType]} | ${state.length}×${state.width}×${state.height}m | 容积 ${vol}m³ | ${TEMP_LABELS[state.tempRange]} | ${STACK_LABELS[state.stack]}`;
    }

    function draw(targetCtx, targetCanvas, hideSelection) {
        const c = targetCtx || ctx;
        const metrics = getCanvasMetrics(targetCanvas);
        c.clearRect(0, 0, metrics.cw, metrics.ch);

        drawGrid(c, metrics);
        drawZones(c, metrics);
        drawContainer(c, metrics);
        drawDoors(c, metrics);
        drawEvaporator(c, metrics);
        drawCargoOutline(c, metrics);
        drawProbes(c, metrics, hideSelection);
        drawScale(c, metrics);
    }

    function drawGrid(c, m) {
        c.strokeStyle = '#eef2f7';
        c.lineWidth = 1;
        const stepM = state.length > 10 ? 2 : state.length > 3 ? 1 : 0.5;
        for (let x = 0; x <= state.length; x += stepM) {
            const p = metersToCanvas(x, 0, m);
            c.beginPath();
            c.moveTo(p.x, m.offsetY);
            c.lineTo(p.x, m.offsetY + m.drawH);
            c.stroke();
        }
        for (let y = 0; y <= state.width; y += stepM) {
            const p = metersToCanvas(0, y, m);
            c.beginPath();
            c.moveTo(m.offsetX, p.y);
            c.lineTo(m.offsetX + m.drawW, p.y);
            c.stroke();
        }
    }

    function drawZones(c, m) {
        const zones = [...getDoorZones(), ...getEvapZones(), ...getDeepZones(), ...getBlindZones()];
        const uncoveredDoorZones = [];
        getDoorZones().forEach(z => {
            const covered = state.probes.some(p =>
                p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2
            );
            if (!covered) uncoveredDoorZones.push(z);
        });

        if (uncoveredDoorZones.length > 0) {
            c.fillStyle = 'rgba(255, 205, 210, 0.3)';
            uncoveredDoorZones.forEach(z => {
                const p1 = metersToCanvas(z.x1, z.y1, m);
                const p2 = metersToCanvas(z.x2, z.y2, m);
                c.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            });
            c.save();
            c.fillStyle = 'rgba(239, 83, 80, 0.15)';
            for (let i = 0; i < uncoveredDoorZones.length; i++) {
                const z = uncoveredDoorZones[i];
                const p1 = metersToCanvas(z.x1, z.y1, m);
                const p2 = metersToCanvas(z.x2, z.y2, m);
                for (let gy = p1.y; gy < p2.y; gy += 10) {
                    for (let gx = p1.x; gx < p2.x; gx += 10) {
                        if (((gx + gy) % 20) < 10) c.fillRect(gx, gy, 5, 5);
                    }
                }
            }
            c.restore();
        }

        zones.forEach(z => {
            let color, alpha;
            switch (z.type) {
                case 'door': color = '239, 83, 80'; alpha = 0.12; break;
                case 'evap': color = '171, 71, 188'; alpha = 0.12; break;
                case 'deep': color = '255, 152, 0'; alpha = 0.12; break;
                case 'blind': color = '120, 144, 156'; alpha = 0.08; break;
            }
            const p1 = metersToCanvas(z.x1, z.y1, m);
            const p2 = metersToCanvas(z.x2, z.y2, m);
            c.fillStyle = `rgba(${color}, ${alpha})`;
            c.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            c.strokeStyle = `rgba(${color}, 0.4)`;
            c.lineWidth = 1;
            c.setLineDash([4, 4]);
            c.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            c.setLineDash([]);

            c.fillStyle = `rgba(${color}, 0.85)`;
            c.font = '10px "Microsoft YaHei"';
            c.fillText(z.label, p1.x + 4, p1.y + 12);
        });
    }

    function drawContainer(c, m) {
        c.strokeStyle = '#37474f';
        c.lineWidth = 3;
        c.strokeRect(m.offsetX, m.offsetY, m.drawW, m.drawH);

        c.fillStyle = '#37474f';
        c.font = 'bold 11px "Microsoft YaHei"';
        c.fillText(`长 ${state.length}m`, m.offsetX + m.drawW / 2 - 20, m.offsetY - 12);
        c.save();
        c.translate(m.offsetX - 18, m.offsetY + m.drawH / 2);
        c.rotate(-Math.PI / 2);
        c.fillText(`宽 ${state.width}m`, -20, 0);
        c.restore();

        c.font = '11px "Microsoft YaHei"';
        c.fillStyle = '#78909c';
        const tl = metersToCanvas(0, 0, m);
        c.fillText('(0,0)', tl.x - 28, tl.y - 4);
        const br = metersToCanvas(state.length, state.width, m);
        c.fillText(`(${state.length},${state.width})`, br.x + 4, br.y + 14);
    }

    function drawDoors(c, m) {
        c.fillStyle = '#ef5350';
        c.strokeStyle = '#c62828';
        c.lineWidth = 2;
        const doorWidthPx = Math.min(80, m.drawW * 0.3);
        const doorDepthPx = 8;

        if (state.doorPos === 'rear' || state.doorPos === 'both') {
            const x = m.offsetX + (m.drawW - doorWidthPx) / 2;
            const y = m.offsetY + m.drawH - doorDepthPx;
            c.fillRect(x, y, doorWidthPx, doorDepthPx);
            c.strokeRect(x, y, doorWidthPx, doorDepthPx);
            c.fillStyle = '#c62828';
            c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('🚪 后门', x + doorWidthPx / 2 - 22, y - 4);
        }
        if (state.doorPos === 'both') {
            c.fillStyle = '#ef5350';
            const x = m.offsetX + (m.drawW - doorWidthPx) / 2;
            c.fillRect(x, m.offsetY, doorWidthPx, doorDepthPx);
            c.strokeRect(x, m.offsetY, doorWidthPx, doorDepthPx);
            c.fillStyle = '#c62828';
            c.fillText('🚪 前门', x + doorWidthPx / 2 - 22, m.offsetY + doorDepthPx + 12);
        }
        if (state.doorPos === 'side') {
            c.fillStyle = '#ef5350';
            const y = m.offsetY + (m.drawH - doorWidthPx) / 2;
            const x = m.offsetX + m.drawW - doorDepthPx;
            c.fillRect(x, y, doorDepthPx, doorWidthPx);
            c.strokeRect(x, y, doorDepthPx, doorWidthPx);
            c.save();
            c.translate(x + doorDepthPx + 4, y + doorWidthPx / 2);
            c.rotate(Math.PI / 2);
            c.fillStyle = '#c62828';
            c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('🚪 侧门', -22, 4);
            c.restore();
        }
    }

    function drawEvaporator(c, m) {
        if (state.evapPos === 'front') {
            const w = Math.min(60, m.drawW * 0.15);
            c.fillStyle = 'rgba(171, 71, 188, 0.2)';
            c.fillRect(m.offsetX, m.offsetY, w, m.drawH);
            c.fillStyle = '#7b1fa2';
            c.fillRect(m.offsetX, m.offsetY, w, 14);
            c.fillStyle = 'white';
            c.font = 'bold 9px "Microsoft YaHei"';
            c.fillText('❄ 蒸发器', m.offsetX + 6, m.offsetY + 10);
            for (let i = 0; i < 5; i++) {
                c.strokeStyle = 'rgba(171, 71, 188, 0.3)';
                c.lineWidth = 1;
                const ay = m.offsetY + 30 + i * 20;
                c.beginPath();
                c.moveTo(m.offsetX + w, ay);
                c.quadraticCurveTo(m.offsetX + w + 20, ay - 5, m.offsetX + w + 40, ay);
                c.stroke();
            }
        } else if (state.evapPos === 'ceiling') {
            const ew = m.drawW * 0.3;
            const eh = 20;
            const ex = m.offsetX + (m.drawW - ew) / 2;
            const ey = m.offsetY + 4;
            c.fillStyle = 'rgba(171, 71, 188, 0.2)';
            c.fillRect(ex - 10, ey, ew + 20, eh + 30);
            c.fillStyle = '#7b1fa2';
            c.fillRect(ex, ey, ew, eh);
            c.fillStyle = 'white';
            c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('❄ 顶置机组', ex + ew / 2 - 30, ey + 13);
        } else if (state.evapPos === 'side') {
            const eh = Math.min(60, m.drawH * 0.3);
            c.fillStyle = 'rgba(171, 71, 188, 0.2)';
            c.fillRect(m.offsetX, m.offsetY, 30, eh);
            c.fillStyle = '#7b1fa2';
            c.fillRect(m.offsetX, m.offsetY, 14, eh);
            c.save();
            c.translate(m.offsetX + 4, m.offsetY + eh / 2);
            c.rotate(-Math.PI / 2);
            c.fillStyle = 'white';
            c.font = 'bold 9px "Microsoft YaHei"';
            c.fillText('❄ 侧机组', -25, 3);
            c.restore();
        }
    }

    function drawCargoOutline(c, m) {
        if (state.stack === 'empty') return;
        c.strokeStyle = '#a1887f';
        c.lineWidth = 1.5;
        c.setLineDash([6, 3]);
        const margin = 12;
        if (state.stack === 'pallet') {
            const palletW = Math.max(18, m.scale * 1.2);
            const palletH = Math.max(18, m.scale * 1.2);
            const cols = Math.max(1, Math.floor(m.drawW / (palletW * 1.3)));
            const rows = Math.max(1, Math.floor(m.drawH / (palletH * 1.3)));
            const gap = 6;
            const totalW = cols * palletW + (cols - 1) * gap;
            const totalH = rows * palletH + (rows - 1) * gap;
            const sx = m.offsetX + (m.drawW - totalW) / 2;
            const sy = m.offsetY + (m.drawH - totalH) / 2;
            for (let r = 0; r < rows; r++) {
                for (let col = 0; col < cols; col++) {
                    c.strokeRect(
                        sx + col * (palletW + gap),
                        sy + r * (palletH + gap),
                        palletW,
                        palletH
                    );
                }
            }
        } else if (state.stack === 'shelf') {
            const sx = m.offsetX + margin * 2;
            const sy = m.offsetY + margin * 2;
            const sw = m.drawW - margin * 4;
            const sh = m.drawH - margin * 4;
            const cols = 3;
            for (let i = 1; i < cols; i++) {
                c.beginPath();
                c.moveTo(sx + (sw / cols) * i, sy);
                c.lineTo(sx + (sw / cols) * i, sy + sh);
                c.stroke();
            }
            c.strokeRect(sx, sy, sw, sh);
        } else {
            c.strokeRect(
                m.offsetX + margin,
                m.offsetY + margin,
                m.drawW - margin * 2,
                m.drawH - margin * 2
            );
        }
        c.setLineDash([]);
        c.fillStyle = '#a1887f';
        c.font = '10px "Microsoft YaHei"';
        c.fillText(STACK_LABELS[state.stack], m.offsetX + margin, m.offsetY + m.drawH - margin - 4);
    }

    function drawProbes(c, m, hideSelection) {
        state.probes.forEach(p => {
            const pos = metersToCanvas(p.x, p.y, m);
            const color = PROBE_TYPE_COLORS[p.type] || '#42a5f5';
            const selected = !hideSelection && state.selectedProbeId === p.id;
            const radius = selected ? 14 : 12;

            if (selected) {
                c.beginPath();
                c.arc(pos.x, pos.y, radius + 6, 0, Math.PI * 2);
                c.fillStyle = 'rgba(30, 136, 229, 0.15)';
                c.fill();
            }

            c.beginPath();
            c.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
            c.fillStyle = color;
            c.fill();
            c.strokeStyle = 'white';
            c.lineWidth = 2.5;
            c.stroke();

            c.fillStyle = 'white';
            c.font = 'bold 10px "Microsoft YaHei"';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            const idx = state.probes.indexOf(p) + 1;
            c.fillText(String(idx), pos.x, pos.y);
            c.textAlign = 'left';
            c.textBaseline = 'alphabetic';

            c.fillStyle = '#37474f';
            c.font = '10px "Microsoft YaHei"';
            const label = p.name;
            const lw = c.measureText(label).width;
            c.fillText(label, pos.x - lw / 2, pos.y + radius + 14);
        });
    }

    function drawScale(c, m) {
        const sw = Math.min(120, m.drawW * 0.2);
        const units = [0.5, 1, 2, 5, 10];
        let unit = units[0];
        for (const u of units) {
            if (u * m.scale <= sw) unit = u;
        }
        const px = unit * m.scale;
        const x = m.offsetX + 10;
        const y = m.offsetY + m.drawH + 30;
        c.strokeStyle = '#37474f';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + px, y);
        c.stroke();
        c.beginPath();
        c.moveTo(x, y - 5);
        c.lineTo(x, y + 5);
        c.moveTo(x + px, y - 5);
        c.lineTo(x + px, y + 5);
        c.stroke();
        c.fillStyle = '#37474f';
        c.font = '11px "Microsoft YaHei"';
        c.fillText(`${unit}m`, x + px + 6, y + 4);
    }

    function exportDiagram() {
        if (state.probes.length === 0) {
            alert('请先生成或添加探头后再导出');
            return;
        }

        const headerH = 80;
        const planW = 1160;
        const planH = 600;
        const tableH = Math.max(180, state.probes.length * 36 + 100);
        const expW = 1200;
        const expH = headerH + planH + tableH + 20;

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = expW;
        exportCanvas.height = expH;
        const ectx = exportCanvas.getContext('2d');

        ectx.fillStyle = '#ffffff';
        ectx.fillRect(0, 0, expW, expH);

        ectx.fillStyle = '#1565c0';
        ectx.fillRect(0, 0, expW, headerH);
        ectx.fillStyle = 'white';
        ectx.font = 'bold 28px "Microsoft YaHei"';
        ectx.fillText('冷链温度监测探头布点说明图', 30, 42);
        const vol = (state.length * state.width * state.height).toFixed(1);
        ectx.font = '14px "Microsoft YaHei"';
        ectx.fillStyle = 'rgba(255,255,255,0.92)';
        ectx.fillText(
            `${TYPE_LABELS[state.containerType]}  |  尺寸: ${state.length}×${state.width}×${state.height}m  |  容积: ${vol}m³  |  ${TEMP_LABELS[state.tempRange]}  |  堆放方式: ${STACK_LABELS[state.stack]}`,
            30, 68
        );
        ectx.fillText(`生成时间: ${new Date().toLocaleString('zh-CN')}`, expW - 300, 68);

        const planCanvas = document.createElement('canvas');
        planCanvas.width = planW;
        planCanvas.height = planH;
        draw(planCanvas.getContext('2d'), planCanvas, true);

        const planX = (expW - planW) / 2;
        const planY = headerH;
        ectx.drawImage(planCanvas, planX, planY);

        const tableTop = headerH + planH + 20;

        ectx.fillStyle = '#f5f7fa';
        ectx.fillRect(20, tableTop, expW - 40, tableH - 20);
        ectx.strokeStyle = '#cfd8dc';
        ectx.lineWidth = 1;
        ectx.strokeRect(20, tableTop, expW - 40, tableH - 20);

        ectx.fillStyle = '#1565c0';
        ectx.fillRect(20, tableTop, expW - 40, 40);
        ectx.fillStyle = 'white';
        ectx.font = 'bold 14px "Microsoft YaHei"';
        const headers = ['序号', '点位名称', '类型', '平面坐标(m)', '放置高度(m)', '固定方式', '注意事项'];
        const colX = [60, 130, 300, 440, 600, 720, 860];
        headers.forEach((h, i) => ectx.fillText(h, colX[i], tableTop + 26));

        state.probes.forEach((p, i) => {
            const rowY = tableTop + 58 + i * 34;
            if (i % 2 === 0) {
                ectx.fillStyle = '#fafbfc';
                ectx.fillRect(20, rowY - 18, expW - 40, 34);
            }
            ectx.fillStyle = PROBE_TYPE_COLORS[p.type] || '#42a5f5';
            ectx.beginPath();
            ectx.arc(42, rowY - 6, 10, 0, Math.PI * 2);
            ectx.fill();
            ectx.strokeStyle = 'white';
            ectx.lineWidth = 2;
            ectx.stroke();
            ectx.fillStyle = 'white';
            ectx.font = 'bold 10px "Microsoft YaHei"';
            ectx.textAlign = 'center';
            ectx.fillText(String(i + 1), 42, rowY - 3);
            ectx.textAlign = 'left';

            ectx.fillStyle = '#37474f';
            ectx.font = '12px "Microsoft YaHei"';
            ectx.fillText(p.name, colX[1], rowY);
            ectx.fillText(PROBE_TYPE_LABELS[p.type], colX[2], rowY);
            ectx.fillText(`(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`, colX[3], rowY);
            ectx.fillText(p.height.toFixed(2), colX[4], rowY);
            ectx.fillText(FIX_LABELS[p.fix], colX[5], rowY);
            const note = p.note || '';
            ectx.fillText(note.length > 32 ? note.slice(0, 32) + '…' : note, colX[6], rowY);
        });

        const legendY = tableTop + tableH - 32;
        ectx.fillStyle = '#546e7a';
        ectx.font = 'bold 13px "Microsoft YaHei"';
        ectx.fillText('图例说明:', 40, legendY);
        const legends = [
            { color: PROBE_TYPE_COLORS.door, label: '门区监测点' },
            { color: PROBE_TYPE_COLORS.evap, label: '回风/蒸发器监测点' },
            { color: PROBE_TYPE_COLORS.deep, label: '货堆深处监测点' },
            { color: PROBE_TYPE_COLORS.blind, label: '盲区观察点' },
            { color: PROBE_TYPE_COLORS.general, label: '常规监测点' }
        ];
        let lx = 130;
        legends.forEach(l => {
            ectx.fillStyle = l.color;
            ectx.beginPath();
            ectx.arc(lx, legendY - 4, 8, 0, Math.PI * 2);
            ectx.fill();
            ectx.strokeStyle = 'white';
            ectx.lineWidth = 1.5;
            ectx.stroke();
            ectx.fillStyle = '#546e7a';
            ectx.font = '12px "Microsoft YaHei"';
            ectx.fillText(l.label, lx + 14, legendY);
            lx += 150;
        });

        const link = document.createElement('a');
        link.download = `冷链探头布点图_${TYPE_LABELS[state.containerType]}_${new Date().toISOString().slice(0, 10)}.png`;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    init();
})();
