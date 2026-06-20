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

    const EVAP_LABELS = {
        front: '前端机组',
        ceiling: '顶置机组',
        side: '侧部机组'
    };

    const DOOR_LABELS = {
        rear: '后端开门',
        side: '侧面开门',
        both: '双端开门'
    };

    const PRESETS = {
        pharma_truck: {
            name: '医药冷链车',
            icon: '💊',
            containerType: 'truck',
            length: 7.6,
            width: 2.4,
            height: 2.4,
            tempRange: 'chilled',
            stack: 'pallet',
            evapPos: 'front',
            doorPos: 'rear',
            strategy: '医药冷链要求温度均匀性高，门区双探头、回风点重点监测，货芯至少1个埋入式探头',
            notes: [
                '药品GSP认证要求：冷藏车温度精度±0.5°C，全程记录',
                '门区需额外加强，开门频繁时温差可达5-10°C',
                '建议配置：门区2个 + 回风1个 + 货芯1个 + 中间1个'
            ]
        },
        fresh_box: {
            name: '生鲜配送箱',
            icon: '🥬',
            containerType: 'box',
            length: 1.2,
            width: 0.8,
            height: 0.6,
            tempRange: 'chilled',
            stack: 'bulk',
            evapPos: 'side',
            doorPos: 'side',
            strategy: '周转箱体积小但周转频繁，重点监测门区密封和冷源附近',
            notes: [
                '生鲜配送开门次数多，冷量损失大',
                '探头应避免直接接触冰袋/冰排',
                '建议配置：门区1个 + 箱内中心1个'
            ]
        },
        vaccine_cold: {
            name: '疫苗暂存冷库',
            icon: '💉',
            containerType: 'warehouse',
            length: 15,
            width: 8,
            height: 3.5,
            tempRange: 'chilled',
            stack: 'shelf',
            evapPos: 'ceiling',
            doorPos: 'side',
            strategy: '疫苗储存要求极高，需多点位网格化布点，覆盖每一排货架',
            notes: [
                '疫苗管理规范：温度记录间隔≤10分钟，精度±0.5°C',
                '每区至少2个探头互为备份，关键点位建议冗余',
                '建议按每30-40m³ 1个探头，重点区域加倍'
            ]
        },
        frozen_warehouse: {
            name: '冷冻品仓库',
            icon: '🥩',
            containerType: 'warehouse',
            length: 25,
            width: 15,
            height: 5,
            tempRange: 'frozen',
            stack: 'pallet',
            evapPos: 'ceiling',
            doorPos: 'side',
            strategy: '大面积冷库重点是温度均匀性，网格化均匀布点',
            notes: [
                '冷冻库：温度波动±2°C为合格，需防止局部化霜过热',
                '蒸发器下方温度最低，远离机组的角落温度最高',
                '建议按每30-50m³ 1个探头配置'
            ]
        },
        seafood_container: {
            name: '水产冷藏箱',
            icon: '🦐',
            containerType: 'container',
            length: 12,
            width: 2.4,
            height: 2.6,
            tempRange: 'frozen',
            stack: 'pallet',
            evapPos: 'front',
            doorPos: 'rear',
            strategy: '深冻集装箱全程-25°C以下，重点监测门区和货芯温度',
            notes: [
                '水产深冻：要求-20°C以下，部分金枪鱼需-60°C超低温',
                '长途运输中门封条老化是常见风险点',
                '建议配置：门区2个 + 回风1个 + 货芯2个 + 盲区1个'
            ]
        },
        blood_vehicle: {
            name: '血液运输厢',
            icon: '🩸',
            containerType: 'truck',
            length: 4.2,
            width: 2.0,
            height: 2.0,
            tempRange: 'chilled',
            stack: 'shelf',
            evapPos: 'front',
            doorPos: 'rear',
            strategy: '血液运输冷藏2-6°C，要求全方位冗余布点',
            notes: [
                '血液安全：红细胞4±2°C，血浆-20°C以下',
                '要求双系统冗余：温度异常自动报警+短信通知',
                '建议配置：门区1个 + 回风1个 + 各层架各1个 + 中心1个'
            ]
        }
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
        isAddingMode: false,
        showCoverage: true,
        showRiskZones: true,
        showLabels: true,
        currentPreset: null
    };

    let probeIdCounter = 1;
    const canvas = document.getElementById('planCanvas');
    const ctx = canvas.getContext('2d');

    function init() {
        bindPresets();
        bindTypeButtons();
        bindFormInputs();
        bindToggleSwitches();
        bindButtons();
        bindCanvasEvents();
        bindModalEvents();
        bindKeyboardEvents();
        draw();
        updateContainerInfo();
        updateProbeList();
        updateRiskPanel();
    }

    function bindPresets() {
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                applyPreset(btn.dataset.preset);
            });
        });
    }

    function applyPreset(key) {
        const preset = PRESETS[key];
        if (!preset) return;
        state.currentPreset = key;
        state.containerType = preset.containerType;
        state.length = preset.length;
        state.width = preset.width;
        state.height = preset.height;
        state.tempRange = preset.tempRange;
        state.stack = preset.stack;
        state.evapPos = preset.evapPos;
        state.doorPos = preset.doorPos;

        document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === preset.containerType));
        document.querySelectorAll('.preset-btn').forEach(b => b.classList.toggle('active', b.dataset.preset === key));
        document.getElementById('length').value = preset.length;
        document.getElementById('width').value = preset.width;
        document.getElementById('height').value = preset.height;
        document.getElementById('tempRange').value = preset.tempRange;
        document.querySelector(`input[name="stack"][value="${preset.stack}"]`).checked = true;
        document.querySelector(`input[name="evap"][value="${preset.evapPos}"]`).checked = true;
        document.querySelector(`input[name="door"][value="${preset.doorPos}"]`).checked = true;

        const tipEl = document.getElementById('presetTip');
        tipEl.innerHTML = `<strong>${preset.icon} ${preset.name}</strong><br>布点策略：${preset.strategy}<br><br>💡 ${preset.notes.join('<br>💡 ')}`;
        tipEl.classList.add('show');

        setTimeout(generateProbes, 300);
        updateContainerInfo();
        draw();
    }

    function bindTypeButtons() {
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.containerType = btn.dataset.type;
                clearPresetActive();
                applyTypeDefaults();
                updateContainerInfo();
                updateRiskPanel();
                draw();
            });
        });
    }

    function clearPresetActive() {
        state.currentPreset = null;
        document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('presetTip').classList.remove('show');
    }

    function applyTypeDefaults() {
        const defaults = {
            truck: { length: 6, width: 2.4, height: 2.5, evap: 'front', door: 'rear' },
            container: { length: 12, width: 2.4, height: 2.6, evap: 'front', door: 'rear' },
            box: { length: 1.2, width: 0.8, height: 0.6, evap: 'side', door: 'side' },
            warehouse: { length: 20, width: 10, height: 4, evap: 'ceiling', door: 'side' }
        };
        const d = defaults[state.containerType];
        state.length = d.length; state.width = d.width; state.height = d.height;
        state.evapPos = d.evap; state.doorPos = d.door;
        document.getElementById('length').value = d.length;
        document.getElementById('width').value = d.width;
        document.getElementById('height').value = d.height;
        document.querySelector(`input[name="evap"][value="${d.evap}"]`).checked = true;
        document.querySelector(`input[name="door"][value="${d.door}"]`).checked = true;
    }

    function bindFormInputs() {
        const onParamChange = () => { clearPresetActive(); updateContainerInfo(); updateRiskPanel(); draw(); };
        document.getElementById('length').addEventListener('input', e => { state.length = parseFloat(e.target.value) || 0; onParamChange(); });
        document.getElementById('width').addEventListener('input', e => { state.width = parseFloat(e.target.value) || 0; onParamChange(); });
        document.getElementById('height').addEventListener('input', e => { state.height = parseFloat(e.target.value) || 0; onParamChange(); });
        document.getElementById('tempRange').addEventListener('change', e => { state.tempRange = e.target.value; clearPresetActive(); updateContainerInfo(); updateRiskPanel(); });
        document.querySelectorAll('input[name="stack"]').forEach(r => r.addEventListener('change', e => { if (e.target.checked) { state.stack = e.target.value; onParamChange(); } }));
        document.querySelectorAll('input[name="evap"]').forEach(r => r.addEventListener('change', e => { if (e.target.checked) { state.evapPos = e.target.value; onParamChange(); } }));
        document.querySelectorAll('input[name="door"]').forEach(r => r.addEventListener('change', e => { if (e.target.checked) { state.doorPos = e.target.value; onParamChange(); } }));
    }

    function bindToggleSwitches() {
        document.getElementById('toggleCoverage').addEventListener('change', e => { state.showCoverage = e.target.checked; draw(); });
        document.getElementById('toggleRiskZones').addEventListener('change', e => { state.showRiskZones = e.target.checked; draw(); });
        document.getElementById('toggleLabels').addEventListener('change', e => { state.showLabels = e.target.checked; draw(); });
    }

    function bindButtons() {
        document.getElementById('generateBtn').addEventListener('click', generateProbes);
        document.getElementById('addProbeBtn').addEventListener('click', () => {
            state.isAddingMode = !state.isAddingMode;
            canvas.classList.toggle('can-add', state.isAddingMode);
            document.getElementById('addProbeBtn').textContent = state.isAddingMode ? '❌ 点击画布放置' : '➕ 新增探头';
        });
        document.getElementById('clearBtn').addEventListener('click', () => {
            if (state.probes.length && confirm('确定要清空所有探头吗？')) {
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
            if (state.editingProbeId !== null) { deleteProbe(state.editingProbeId); closeModal(); }
        });
        document.getElementById('probeModal').addEventListener('click', e => { if (e.target.id === 'probeModal') closeModal(); });
    }

    function bindKeyboardEvents() {
        document.addEventListener('keydown', e => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedProbeId !== null) {
                const tag = document.activeElement.tagName;
                if (tag !== 'INPUT' && tag !== 'TEXTAREA') deleteProbe(state.selectedProbeId);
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
        const scale = Math.min((cw - padding * 2) / state.length, (ch - padding * 2) / state.width);
        return {
            padding, cw, ch, scale,
            drawW: state.length * scale,
            drawH: state.width * scale,
            offsetX: (cw - state.length * scale) / 2,
            offsetY: (ch - state.width * scale) / 2
        };
    }

    function metersToCanvas(mx, my, metrics) {
        const m = metrics || getCanvasMetrics();
        return { x: m.offsetX + mx * m.scale, y: m.offsetY + my * m.scale };
    }

    function canvasToMeters(cx, cy) {
        const m = getCanvasMetrics();
        const rect = canvas.getBoundingClientRect();
        const px = (cx - rect.left) * (canvas.width / rect.width);
        const py = (cy - rect.top) * (canvas.height / rect.height);
        return {
            x: Math.max(0, Math.min(state.length, (px - m.offsetX) / m.scale)),
            y: Math.max(0, Math.min(state.width, (py - m.offsetY) / m.scale))
        };
    }

    function getDoorZones() {
        const zones = [];
        const depth = Math.min(1.5, state.length * 0.2);
        if (state.doorPos === 'rear' || state.doorPos === 'both') zones.push({ x1: state.length - depth, y1: 0, x2: state.length, y2: state.width, type: 'door', label: '后门区' });
        if (state.doorPos === 'side') zones.push({ x1: 0, y1: state.width - depth, x2: state.length, y2: state.width, type: 'door', label: '侧门区' });
        if (state.doorPos === 'both') zones.push({ x1: 0, y1: 0, x2: depth, y2: state.width, type: 'door', label: '前门区' });
        return zones;
    }

    function getEvapZones() {
        const zones = [];
        const s = Math.min(2, state.length * 0.15, state.width * 0.3);
        if (state.evapPos === 'front') zones.push({ x1: 0, y1: 0, x2: s, y2: state.width, type: 'evap', label: '蒸发器/机组' });
        else if (state.evapPos === 'ceiling') zones.push({ x1: state.length * 0.35, y1: 0, x2: state.length * 0.65, y2: s * 0.6, type: 'evap', label: '顶部机组' });
        else if (state.evapPos === 'side') zones.push({ x1: 0, y1: 0, x2: s * 0.5, y2: s, type: 'evap', label: '侧部机组' });
        return zones;
    }

    function getDeepZones() {
        if (state.stack === 'empty') return [];
        const margin = Math.min(0.5, state.length * 0.15, state.width * 0.15);
        const zones = [];

        if (state.stack === 'pallet') {
            const pw = Math.max(0.6, Math.min(state.length - margin * 2, state.length * 0.35));
            const ph = Math.max(0.6, Math.min(state.width - margin * 2, state.width * 0.4));
            const cols = state.length > 8 ? 2 : 1;
            const rows = state.width > 4 ? 2 : 1;
            const gaps = Math.min(1, state.length * 0.05);
            const totalW = cols * pw + (cols - 1) * gaps;
            const totalH = rows * ph + (rows - 1) * gaps;
            const startX = Math.max(margin, state.length / 2 - totalW / 2);
            const startY = Math.max(margin, state.width / 2 - totalH / 2);
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const x1 = startX + c * (pw + gaps);
                    const y1 = startY + r * (ph + gaps);
                    const x2 = Math.min(state.length - margin, x1 + pw);
                    const y2 = Math.min(state.width - margin, y1 + ph);
                    if (x2 > x1 + 0.3 && y2 > y1 + 0.3) {
                        zones.push({
                            x1: x1, y1: y1, x2: x2, y2: y2,
                            type: 'deep',
                            label: cols * rows > 1 ? `货堆中心${r * cols + c + 1}` : '货堆中心'
                        });
                    }
                }
            }
        } else if (state.stack === 'shelf') {
            const availLen = state.length - margin * 2;
            const availWid = state.width - margin * 2;
            if (availLen > 2 && availWid > 0.8) {
                const sections = Math.max(1, Math.min(3, Math.floor(availLen / 1.5)));
                const gap = 0.2;
                const sw = (availLen - gap * (sections - 1)) / sections;
                for (let i = 0; i < sections; i++) {
                    zones.push({
                        x1: margin + i * (sw + gap),
                        y1: margin,
                        x2: margin + i * (sw + gap) + sw,
                        y2: margin + availWid,
                        type: 'deep',
                        label: sections > 1 ? `货架区${i + 1}` : '货架区'
                    });
                }
            }
        }

        if (zones.length === 0) {
            const cx = state.length / 2;
            const cy = state.width / 2;
            const hw = Math.min(state.length * 0.2, state.width * 0.2, 0.5);
            const hh = hw;
            zones.push({
                x1: Math.max(0.1, cx - hw),
                y1: Math.max(0.1, cy - hh),
                x2: Math.min(state.length - 0.1, cx + hw),
                y2: Math.min(state.width - 0.1, cy + hh),
                type: 'deep',
                label: '货堆中心'
            });
        }
        return zones;
    }

    function getBlindZones() {
        const s = Math.min(1, state.length * 0.1);
        return [
            { x1: 0, y1: 0, x2: s, y2: s, type: 'blind', label: '左上角' },
            { x1: state.length - s, y1: 0, x2: state.length, y2: s, type: 'blind', label: '右上角' },
            { x1: 0, y1: state.width - s, x2: s, y2: state.width, type: 'blind', label: '左下角' },
            { x1: state.length - s, y1: state.width - s, x2: state.length, y2: state.width, type: 'blind', label: '右下角' }
        ];
    }

    function getAllRiskZones() { return [...getDoorZones(), ...getEvapZones(), ...getDeepZones(), ...getBlindZones()]; }

    function generateProbes() {
        state.probes = [];
        probeIdCounter = 1;
        const volume = state.length * state.width * state.height;
        const doorZones = getDoorZones();
        const evapZones = getEvapZones();
        const deepZones = getDeepZones();
        const blindZones = getBlindZones();

        doorZones.forEach((z, i) => {
            if (state.length > 4 || state.containerType === 'warehouse') {
                addProbeAuto({ x: z.x1 + (z.x2 - z.x1) * 0.3, y: (z.y1 + z.y2) / 2, type: 'door', name: `门区探头${i * 2 + 1}`, height: Math.min(1.8, state.height * 0.7), fix: state.containerType === 'box' ? 'sticky' : 'magnetic', note: '门口左侧/上方，监测开门时温度侵入' });
                addProbeAuto({ x: z.x1 + (z.x2 - z.x1) * 0.7, y: (z.y1 + z.y2) / 2, type: 'door', name: `门区探头${i * 2 + 2}`, height: Math.min(1.8, state.height * 0.7), fix: state.containerType === 'box' ? 'sticky' : 'magnetic', note: '门口右侧/下方，监测开门时温度侵入' });
            } else {
                addProbeAuto({ x: (z.x1 + z.x2) / 2, y: (z.y1 + z.y2) / 2, type: 'door', name: `门区探头${i + 1}`, height: Math.min(1.8, state.height * 0.7), fix: state.containerType === 'box' ? 'sticky' : 'magnetic', note: '靠近门口，温度波动较大' });
            }
        });

        evapZones.forEach((z, i) => {
            const px = state.evapPos === 'front' ? z.x2 + 0.5 : state.evapPos === 'ceiling' ? (z.x1 + z.x2) / 2 : z.x2 + 0.3;
            const py = state.evapPos === 'ceiling' ? z.y2 + 0.3 : state.evapPos === 'side' ? (z.y1 + z.y2) / 2 : (z.y1 + z.y2) / 2;
            addProbeAuto({ x: Math.max(0.3, Math.min(state.length - 0.3, px)), y: Math.max(0.3, Math.min(state.width - 0.3, py)), type: 'evap', name: `回风探头${i + 1}`, height: Math.min(2.0, state.height * 0.8), fix: 'bracket', note: '监测回风温度，评估制冷效果' });
        });

        deepZones.forEach((z, i) => addProbeAuto({ x: (z.x1 + z.x2) / 2, y: (z.y1 + z.y2) / 2, type: 'deep', name: `货芯探头${i + 1}`, height: state.height * 0.5, fix: 'embedded', note: '埋入货物中心，监测货物真实温度' }));

        if (state.containerType === 'warehouse' || state.containerType === 'container') {
            blindZones.forEach((z, i) => { if (i < 2) addProbeAuto({ x: (z.x1 + z.x2) / 2, y: (z.y1 + z.y2) / 2, type: 'blind', name: `盲区监测${i + 1}`, height: state.height * 0.6, fix: 'magnetic', note: '角落盲区，空气流通差' }); });
        }

        const extraCount = Math.max(0, Math.floor(volume / 30) - state.probes.length + 1);
        if (extraCount > 0 && state.containerType !== 'box') {
            const grid = Math.ceil(Math.sqrt(extraCount + 4));
            for (let i = 0; i < extraCount; i++) {
                const gx = (i % grid) + 1;
                const gy = Math.floor(i / grid) + 1;
                addProbeAuto({ x: (state.length * gx) / (grid + 1), y: (state.width * gy) / (grid + 1), type: 'general', name: `常规探头${i + 1}`, height: state.height * 0.6, fix: 'suspend', note: '补充监测点' });
            }
        }

        if (state.probes.length === 0) addProbeAuto({ x: state.length / 2, y: state.width / 2, type: 'general', name: '监测探头1', height: state.height * 0.6, fix: 'suspend', note: '空间中心点' });

        state.selectedProbeId = null;
        updateProbeList();
        updateRiskPanel();
        draw();
    }

    function addProbeAuto(p) {
        state.probes.push({
            id: probeIdCounter++,
            x: Math.max(0.2, Math.min(state.length - 0.2, p.x)),
            y: Math.max(0.2, Math.min(state.width - 0.2, p.y)),
            type: p.type, name: p.name, height: p.height, fix: p.fix, note: p.note
        });
    }

    function onCanvasMouseDown(e) {
        const pos = canvasToMeters(e.clientX, e.clientY);
        if (state.isAddingMode) {
            const np = { id: probeIdCounter++, x: pos.x, y: pos.y, type: 'general', name: `探头${probeIdCounter - 1}`, height: state.height * 0.6, fix: 'suspend', note: '' };
            state.probes.push(np);
            state.selectedProbeId = np.id;
            state.isAddingMode = false;
            canvas.classList.remove('can-add');
            document.getElementById('addProbeBtn').textContent = '➕ 新增探头';
            updateProbeList();
            updateRiskPanel();
            draw();
            openModal(np.id);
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

    function onCanvasMouseUp() { state.isDragging = false; }

    function onCanvasDblClick(e) {
        const pos = canvasToMeters(e.clientX, e.clientY);
        const hit = findProbeAt(pos.x, pos.y);
        if (hit) openModal(hit.id);
    }

    function findProbeAt(mx, my) {
        const m = getCanvasMetrics();
        const r = 18 / m.scale;
        for (let i = state.probes.length - 1; i >= 0; i--) {
            const p = state.probes[i];
            if (Math.sqrt((mx - p.x) ** 2 + (my - p.y) ** 2) <= r) return p;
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
            el.innerHTML = '<p class="hint">暂无探头，请选择方案模板或点击"生成布点方案"</p>';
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
        el.querySelectorAll('.probe-del').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); deleteProbe(parseInt(btn.dataset.id)); }));
    }

    function checkRisks() {
        const risks = [];
        if (state.probes.length === 0) {
            risks.push({ level: 'error', text: '尚未布设任何探头' });
            return risks;
        }
        const dz = getDoorZones(), ez = getEvapZones(), zz = getDeepZones(), bz = getBlindZones();

        let dc = 0;
        dz.forEach(z => { if (state.probes.some(p => p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2)) dc++; });
        if (dz.length) {
            if (dc === dz.length) risks.push({ level: 'ok', text: `门区已全部覆盖 (${dc}/${dz.length})` });
            else if (dc > 0) risks.push({ level: 'warning', text: `门区部分覆盖 (${dc}/${dz.length})，靠门开合温差大` });
            else risks.push({ level: 'error', text: '门区未覆盖！靠门频繁开合必须布点' });
        }

        let ec = 0, tc = false;
        ez.forEach(z => {
            const cx = (z.x1 + z.x2) / 2, cy = (z.y1 + z.y2) / 2;
            const near = state.probes.filter(p => Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2) < 3);
            if (near.length) { ec++; if (near.some(p => Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2) < 0.5)) tc = true; }
        });
        if (ez.length) {
            if (ec === ez.length) risks.push({ level: 'ok', text: '蒸发器/回风口监测已覆盖' });
            else risks.push({ level: 'warning', text: '蒸发器/回风口未监测' });
            if (tc) risks.push({ level: 'warning', text: '有探头离蒸发器过近（<0.5m），建议移至0.5-2m' });
        }

        if (state.stack !== 'empty') {
            let zc = 0;
            zz.forEach(z => { if (state.probes.some(p => p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2 && p.type === 'deep')) zc++; });
            if (zz.length) {
                if (zc === zz.length) risks.push({ level: 'ok', text: `货堆深处全部已覆盖 (${zc}/${zz.length})` });
                else if (zc > 0) risks.push({ level: 'warning', text: `货堆深处部分覆盖 (${zc}/${zz.length})，建议各货堆中心均设埋入式探头` });
                else risks.push({ level: 'warning', text: `货堆深处未监测 (0/${zz.length})，建议增加埋入式探头` });
            }
        }

        let bc = 0;
        bz.forEach(z => { if (state.probes.some(p => p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2)) bc++; });
        if (state.containerType === 'warehouse' || state.containerType === 'container') {
            risks.push({ level: bc >= 2 ? 'ok' : 'warning', text: `角落盲区覆盖 (${bc}/4)${bc < 2 ? '，空气死角易积热' : ''}` });
        }

        if (state.stack === 'bulk' && state.probes.some(p => p.type !== 'deep' && p.height < state.height * 0.7)) {
            risks.push({ level: 'warning', text: '散货堆放时部分探头位置较低，可能被遮挡' });
        }

        const area = state.length * state.width;
        if (state.probes.length * 9 < area * 0.6 && state.probes.length < 3 && state.containerType !== 'box') {
            risks.push({ level: 'warning', text: '探头数量偏少' });
        } else {
            risks.push({ level: 'ok', text: `共布设 ${state.probes.length} 个探头` });
        }

        return risks;
    }

    function updateRiskPanel() {
        const panel = document.getElementById('riskPanel');
        const risks = checkRisks();
        if (!risks.length) {
            panel.innerHTML = '<p class="hint">生成布点方案后显示风险检测结果</p>';
            return;
        }
        panel.innerHTML = risks.map(r => `<div class="risk-item ${r.level}"><span class="risk-icon">${r.level === 'ok' ? '✓' : r.level === 'warning' ? '⚠' : '✕'}</span><span>${r.text}</span></div>`).join('');
    }

    function updateContainerInfo() {
        const el = document.getElementById('containerInfo');
        el.textContent = `${TYPE_LABELS[state.containerType]} | ${state.length}×${state.width}×${state.height}m | 容积 ${(state.length * state.width * state.height).toFixed(1)}m³ | ${TEMP_LABELS[state.tempRange]} | ${STACK_LABELS[state.stack]}`;
    }

    function draw(targetCtx, targetCanvas, opts) {
        opts = opts || {};
        const c = targetCtx || ctx;
        const m = getCanvasMetrics(targetCanvas);
        c.clearRect(0, 0, m.cw, m.ch);
        drawGrid(c, m);
        if ((state.showCoverage || opts.forceShowAll) && !opts.hideCoverage) drawCoverageHeatmap(c, m);
        if ((state.showRiskZones || opts.forceShowAll) && !opts.hideRiskZones) drawZones(c, m);
        drawContainer(c, m);
        drawDoors(c, m);
        drawEvaporator(c, m);
        drawCargoOutline(c, m);
        drawProbes(c, m, opts.hideSelection, opts.forceShowAll);
        drawScale(c, m);
    }

    function drawCoverageHeatmap(c, m) {
        if (!state.probes.length) return;
        const res = 0.3;
        const r = Math.max(1.5, state.length * 0.12);
        const rw = { door: 1.5, evap: 1.2, deep: 1.0, blind: 1.0, general: 1.0 };
        for (let x = 0; x < state.length; x += res) {
            for (let y = 0; y < state.width; y += res) {
                let cov = 0;
                state.probes.forEach(p => {
                    const d = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
                    if (d < r) cov += (1 - d / r) * (rw[p.type] || 1);
                });
                if (cov > 0.1) {
                    const a = Math.min(0.35, cov * 0.2);
                    const pos = metersToCanvas(x, y, m);
                    const red = Math.floor(255 * (1 - cov / 2));
                    const green = Math.floor(180 * Math.min(1, cov) + 75);
                    const blue = Math.floor(255 * (1 - cov / 2));
                    c.fillStyle = `rgba(${red},${green},${blue},${a})`;
                    c.fillRect(pos.x, pos.y, res * m.scale + 1, res * m.scale + 1);
                }
            }
        }
    }

    function drawGrid(c, m) {
        c.strokeStyle = '#eef2f7';
        c.lineWidth = 1;
        const step = state.length > 10 ? 2 : state.length > 3 ? 1 : 0.5;
        for (let x = 0; x <= state.length; x += step) {
            const p = metersToCanvas(x, 0, m);
            c.beginPath(); c.moveTo(p.x, m.offsetY); c.lineTo(p.x, m.offsetY + m.drawH); c.stroke();
        }
        for (let y = 0; y <= state.width; y += step) {
            const p = metersToCanvas(0, y, m);
            c.beginPath(); c.moveTo(m.offsetX, p.y); c.lineTo(m.offsetX + m.drawW, p.y); c.stroke();
        }
    }

    function drawZones(c, m) {
        const zones = getAllRiskZones();
        const undz = [];
        getDoorZones().forEach(z => { if (!state.probes.some(p => p.x >= z.x1 && p.x <= z.x2 && p.y >= z.y1 && p.y <= z.y2)) undz.push(z); });
        undz.forEach(z => {
            const p1 = metersToCanvas(z.x1, z.y1, m), p2 = metersToCanvas(z.x2, z.y2, m);
            c.save();
            c.fillStyle = 'rgba(255, 205, 210, 0.35)';
            c.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            for (let gy = p1.y; gy < p2.y; gy += 8) {
                for (let gx = p1.x; gx < p2.x; gx += 8) {
                    if ((((gx / 8 + gy / 8) | 0) % 2 < 1)) { c.fillStyle = 'rgba(239, 83, 80, 0.3)'; c.fillRect(gx, gy, 4, 4); }
                }
            }
            c.restore();
        });
        zones.forEach(z => {
            let col, al;
            switch (z.type) { case 'door': col = '239, 83, 80'; al = 0.1; break; case 'evap': col = '171, 71, 188'; al = 0.1; break; case 'deep': col = '255, 152, 0'; al = 0.1; break; case 'blind': col = '120, 144, 156'; al = 0.06; break; }
            const p1 = metersToCanvas(z.x1, z.y1, m), p2 = metersToCanvas(z.x2, z.y2, m);
            c.fillStyle = `rgba(${col}, ${al})`;
            c.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            c.strokeStyle = `rgba(${col}, 0.45)`;
            c.lineWidth = 1; c.setLineDash([4, 4]);
            c.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
            c.setLineDash([]);
            c.fillStyle = `rgba(${col}, 0.9)`;
            c.font = '10px "Microsoft YaHei"';
            c.fillText(z.label, p1.x + 4, p1.y + 12);
        });
    }

    function drawContainer(c, m) {
        c.strokeStyle = '#37474f'; c.lineWidth = 3;
        c.strokeRect(m.offsetX, m.offsetY, m.drawW, m.drawH);
        c.fillStyle = '#37474f'; c.font = 'bold 11px "Microsoft YaHei"';
        c.fillText(`长 ${state.length}m`, m.offsetX + m.drawW / 2 - 20, m.offsetY - 12);
        c.save(); c.translate(m.offsetX - 18, m.offsetY + m.drawH / 2); c.rotate(-Math.PI / 2);
        c.fillText(`宽 ${state.width}m`, -20, 0); c.restore();
        c.font = '11px "Microsoft YaHei"'; c.fillStyle = '#78909c';
        const tl = metersToCanvas(0, 0, m); c.fillText('(0,0)', tl.x - 28, tl.y - 4);
        const br = metersToCanvas(state.length, state.width, m);
        c.fillText(`(${state.length},${state.width})`, br.x + 4, br.y + 14);
    }

    function drawDoors(c, m) {
        c.fillStyle = '#ef5350'; c.strokeStyle = '#c62828'; c.lineWidth = 2;
        const dw = Math.min(80, m.drawW * 0.3), dd = 8;
        if (state.doorPos === 'rear' || state.doorPos === 'both') {
            const x = m.offsetX + (m.drawW - dw) / 2, y = m.offsetY + m.drawH - dd;
            c.fillRect(x, y, dw, dd); c.strokeRect(x, y, dw, dd);
            c.fillStyle = '#c62828'; c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('🚪 后门', x + dw / 2 - 22, y - 4);
        }
        if (state.doorPos === 'both') {
            c.fillStyle = '#ef5350';
            const x = m.offsetX + (m.drawW - dw) / 2;
            c.fillRect(x, m.offsetY, dw, dd); c.strokeRect(x, m.offsetY, dw, dd);
            c.fillStyle = '#c62828'; c.fillText('🚪 前门', x + dw / 2 - 22, m.offsetY + dd + 12);
        }
        if (state.doorPos === 'side') {
            c.fillStyle = '#ef5350';
            const y = m.offsetY + (m.drawH - dw) / 2, x = m.offsetX + m.drawW - dd;
            c.fillRect(x, y, dd, dw); c.strokeRect(x, y, dd, dw);
            c.save(); c.translate(x + dd + 4, y + dw / 2); c.rotate(Math.PI / 2);
            c.fillStyle = '#c62828'; c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('🚪 侧门', -22, 4); c.restore();
        }
    }

    function drawEvaporator(c, m) {
        if (state.evapPos === 'front') {
            const w = Math.min(60, m.drawW * 0.15);
            c.fillStyle = 'rgba(171, 71, 188, 0.2)';
            c.fillRect(m.offsetX, m.offsetY, w, m.drawH);
            c.fillStyle = '#7b1fa2'; c.fillRect(m.offsetX, m.offsetY, w, 14);
            c.fillStyle = 'white'; c.font = 'bold 9px "Microsoft YaHei"';
            c.fillText('❄ 蒸发器', m.offsetX + 6, m.offsetY + 10);
            for (let i = 0; i < 5; i++) {
                c.strokeStyle = 'rgba(171, 71, 188, 0.3)'; c.lineWidth = 1;
                const ay = m.offsetY + 30 + i * 20;
                c.beginPath(); c.moveTo(m.offsetX + w, ay);
                c.quadraticCurveTo(m.offsetX + w + 20, ay - 5, m.offsetX + w + 40, ay); c.stroke();
            }
        } else if (state.evapPos === 'ceiling') {
            const ew = m.drawW * 0.3, eh = 20;
            const ex = m.offsetX + (m.drawW - ew) / 2, ey = m.offsetY + 4;
            c.fillStyle = 'rgba(171, 71, 188, 0.2)';
            c.fillRect(ex - 10, ey, ew + 20, eh + 30);
            c.fillStyle = '#7b1fa2'; c.fillRect(ex, ey, ew, eh);
            c.fillStyle = 'white'; c.font = 'bold 10px "Microsoft YaHei"';
            c.fillText('❄ 顶置机组', ex + ew / 2 - 30, ey + 13);
        } else if (state.evapPos === 'side') {
            const eh = Math.min(60, m.drawH * 0.3);
            c.fillStyle = 'rgba(171, 71, 188, 0.2)'; c.fillRect(m.offsetX, m.offsetY, 30, eh);
            c.fillStyle = '#7b1fa2'; c.fillRect(m.offsetX, m.offsetY, 14, eh);
            c.save(); c.translate(m.offsetX + 4, m.offsetY + eh / 2); c.rotate(-Math.PI / 2);
            c.fillStyle = 'white'; c.font = 'bold 9px "Microsoft YaHei"';
            c.fillText('❄ 侧机组', -25, 3); c.restore();
        }
    }

    function drawCargoOutline(c, m) {
        if (state.stack === 'empty') return;
        c.strokeStyle = '#a1887f'; c.lineWidth = 1.5; c.setLineDash([6, 3]);
        const margin = 12;
        if (state.stack === 'pallet') {
            const pw = Math.max(18, m.scale * 1.2), ph = Math.max(18, m.scale * 1.2);
            const cols = Math.max(1, Math.floor(m.drawW / (pw * 1.3)));
            const rows = Math.max(1, Math.floor(m.drawH / (ph * 1.3)));
            const gap = 6;
            const tw = cols * pw + (cols - 1) * gap;
            const th = rows * ph + (rows - 1) * gap;
            const sx = m.offsetX + (m.drawW - tw) / 2;
            const sy = m.offsetY + (m.drawH - th) / 2;
            for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) c.strokeRect(sx + col * (pw + gap), sy + r * (ph + gap), pw, ph);
        } else if (state.stack === 'shelf') {
            const sx = m.offsetX + margin * 2, sy = m.offsetY + margin * 2;
            const sw = m.drawW - margin * 4, sh = m.drawH - margin * 4;
            for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(sx + (sw / 3) * i, sy); c.lineTo(sx + (sw / 3) * i, sy + sh); c.stroke(); }
            c.strokeRect(sx, sy, sw, sh);
        } else c.strokeRect(m.offsetX + margin, m.offsetY + margin, m.drawW - margin * 2, m.drawH - margin * 2);
        c.setLineDash([]);
        c.fillStyle = '#a1887f'; c.font = '10px "Microsoft YaHei"';
        c.fillText(STACK_LABELS[state.stack], m.offsetX + margin, m.offsetY + m.drawH - margin - 4);
    }

    function drawProbes(c, m, hideSel, forceLbl) {
        state.probes.forEach(p => {
            const pos = metersToCanvas(p.x, p.y, m);
            const color = PROBE_TYPE_COLORS[p.type] || '#42a5f5';
            const sel = !hideSel && state.selectedProbeId === p.id;
            const r = sel ? 14 : 12;
            if (sel) {
                c.beginPath(); c.arc(pos.x, pos.y, r + 6, 0, Math.PI * 2);
                c.fillStyle = 'rgba(30, 136, 229, 0.15)'; c.fill();
            }
            if (state.showCoverage || forceLbl) {
                c.beginPath(); c.arc(pos.x, pos.y, Math.max(1.5, state.length * 0.12) * m.scale, 0, Math.PI * 2);
                c.fillStyle = `rgba(${hexToRgb(color)}, 0.06)`; c.fill();
                c.strokeStyle = `rgba(${hexToRgb(color)}, 0.2)`; c.lineWidth = 1; c.setLineDash([3, 3]); c.stroke(); c.setLineDash([]);
            }
            c.beginPath(); c.arc(pos.x, pos.y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill();
            c.strokeStyle = 'white'; c.lineWidth = 2.5; c.stroke();
            c.fillStyle = 'white'; c.font = 'bold 10px "Microsoft YaHei"';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            const idx = state.probes.indexOf(p) + 1; c.fillText(String(idx), pos.x, pos.y);
            c.textAlign = 'left'; c.textBaseline = 'alphabetic';
            if (state.showLabels || forceLbl) {
                c.fillStyle = '#37474f'; c.font = '10px "Microsoft YaHei"';
                const lw = c.measureText(p.name).width;
                c.fillText(p.name, pos.x - lw / 2, pos.y + r + 14);
            }
        });
    }

    function drawScale(c, m) {
        const sw = Math.min(120, m.drawW * 0.2);
        const units = [0.5, 1, 2, 5, 10];
        let unit = units[0];
        units.forEach(u => { if (u * m.scale <= sw) unit = u; });
        const px = unit * m.scale;
        const x = m.offsetX + 10, y = m.offsetY + m.drawH + 30;
        c.strokeStyle = '#37474f'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + px, y); c.stroke();
        c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y + 5); c.moveTo(x + px, y - 5); c.lineTo(x + px, y + 5); c.stroke();
        c.fillStyle = '#37474f'; c.font = '11px "Microsoft YaHei"';
        c.fillText(`${unit}m`, x + px + 6, y + 4);
    }

    function hexToRgb(hex) {
        const h = hex.replace('#', '');
        return `${parseInt(h.substring(0, 2), 16)}, ${parseInt(h.substring(2, 4), 16)}, ${parseInt(h.substring(4, 6), 16)}`;
    }

    function getRecommendations() {
        const recs = [];
        const risks = checkRisks();
        const warn = risks.filter(r => r.level !== 'ok');
        if (warn.length === 0) recs.push('✓ 当前布点方案风险检测全部通过');
        else recs.push('⚠ 建议根据风险提示调整探头位置或数量');
        if (state.tempRange === 'chilled') recs.push('● 冷藏区建议记录间隔≤10分钟，报警阈值±1°C');
        if (state.tempRange === 'frozen') recs.push('● 冷冻区注意化霜周期，化霜期间温度可能短暂升高');
        if (state.tempRange === 'deep') recs.push('● 深冷冻区建议使用专用低温探头');
        if (state.containerType === 'truck' || state.containerType === 'container') recs.push('● 运输过程建议卫星定位+温度实时上传');
        if (state.containerType === 'warehouse') recs.push('● 冷库建议双回路冗余供电，异常双重报警');
        recs.push('● 所有探头建议每6个月校准一次');
        return recs;
    }

    function exportDiagram() {
        if (state.probes.length === 0) { alert('请先生成布点方案'); return; }
        const headerH = 100, planW = 1160, planH = 600, paramH = 130, riskH = 200;
        const tableH = Math.max(140, state.probes.length * 34 + 70), recH = 160, footerH = 50;
        const expW = 1200;
        const expH = headerH + planH + paramH + riskH + tableH + recH + footerH + 60;
        const ec = document.createElement('canvas');
        ec.width = expW; ec.height = expH;
        const e = ec.getContext('2d');

        e.fillStyle = '#fff'; e.fillRect(0, 0, expW, expH);
        e.fillStyle = '#1565c0'; e.fillRect(0, 0, expW, headerH);
        e.fillStyle = '#fff'; e.font = 'bold 28px "Microsoft YaHei"'; e.fillText('冷链温度监测探头布点说明图', 30, 45);
        const vol = (state.length * state.width * state.height).toFixed(1);
        e.font = '13px "Microsoft YaHei"'; e.fillStyle = 'rgba(255,255,255,0.9)';
        let infoText = `${TYPE_LABELS[state.containerType]}  尺寸：${state.length}×${state.width}×${state.height}m  容积：${vol}m³  ${TEMP_LABELS[state.tempRange]}  ${STACK_LABELS[state.stack]}  ${EVAP_LABELS[state.evapPos]}  ${DOOR_LABELS[state.doorPos]}`;
        e.fillText(infoText, 30, 75);
        e.fillText(`生成时间：${new Date().toLocaleString('zh-CN')}`, expW - 280, 75);
        if (state.currentPreset && PRESETS[state.currentPreset]) {
            e.fillStyle = 'rgba(255,255,255,0.85)';
            e.font = '12px "Microsoft YaHei"';
            e.fillText(`方案模板：${PRESETS[state.currentPreset].icon} ${PRESETS[state.currentPreset].name} — ${PRESETS[state.currentPreset].strategy}`, 30, 95);
        }

        const pc = document.createElement('canvas');
        pc.width = planW; pc.height = planH;
        draw(pc.getContext('2d'), pc, { hideSelection: true, forceShowAll: true });
        e.drawImage(pc, (expW - planW) / 2, headerH + 10);

        let py = headerH + planH + 20;

        e.fillStyle = '#f5f7fa'; e.fillRect(20, py, expW - 40, paramH - 10);
        e.strokeStyle = '#cfd8dc'; e.strokeRect(20, py, expW - 40, paramH - 10);
        e.fillStyle = '#1565c0'; e.fillRect(20, py, expW - 40, 32);
        e.fillStyle = '#fff'; e.font = 'bold 14px "Microsoft YaHei"'; e.fillText('📋 方案参数信息', 35, py + 22);
        const params = [
            `容器类型：${TYPE_LABELS[state.containerType]}`,
            `内部尺寸：${state.length}m（长）× ${state.width}m（宽）× ${state.height}m（高）`,
            `有效容积：${vol} m³`,
            `温区要求：${TEMP_LABELS[state.tempRange]}`,
            `货物堆放：${STACK_LABELS[state.stack]}`,
            `制冷机组：${EVAP_LABELS[state.evapPos]}`,
            `开门方式：${DOOR_LABELS[state.doorPos]}`,
            `探头总数：${state.probes.length} 个`
        ];
        e.fillStyle = '#37474f'; e.font = '12px "Microsoft YaHei"';
        params.forEach((t, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            e.fillText(t, 40 + col * 380, py + 55 + row * 22);
        });
        py += paramH;

        e.fillStyle = '#f5f7fa'; e.fillRect(20, py, expW - 40, riskH - 10);
        e.strokeStyle = '#cfd8dc'; e.strokeRect(20, py, expW - 40, riskH - 10);
        e.fillStyle = '#1565c0'; e.fillRect(20, py, expW - 40, 32);
        e.fillStyle = '#fff'; e.font = 'bold 14px "Microsoft YaHei"'; e.fillText('⚠️ 风险评估摘要', 35, py + 22);
        const risks = checkRisks();
        e.font = '12px "Microsoft YaHei"';
        risks.forEach((r, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const bx = 35 + col * 570, by = py + 50 + row * 24;
            e.fillStyle = r.level === 'ok' ? '#66bb6a' : r.level === 'warning' ? '#ffa726' : '#ef5350';
            e.beginPath(); e.arc(bx + 8, by + 8, 7, 0, Math.PI * 2); e.fill();
            e.fillStyle = '#fff'; e.font = 'bold 10px "Microsoft YaHei"';
            e.textAlign = 'center'; e.textBaseline = 'middle';
            e.fillText(r.level === 'ok' ? '✓' : r.level === 'warning' ? '!' : '✕', bx + 8, by + 8);
            e.textAlign = 'left'; e.textBaseline = 'alphabetic';
            e.fillStyle = '#37474f'; e.font = '12px "Microsoft YaHei"';
            const txt = r.text.length > 48 ? r.text.slice(0, 48) + '…' : r.text;
            e.fillText(txt, bx + 24, by + 12);
        });
        py += riskH;

        e.fillStyle = '#f5f7fa'; e.fillRect(20, py, expW - 40, tableH - 10);
        e.strokeStyle = '#cfd8dc'; e.strokeRect(20, py, expW - 40, tableH - 10);
        e.fillStyle = '#1565c0'; e.fillRect(20, py, expW - 40, 32);
        e.fillStyle = '#fff'; e.font = 'bold 14px "Microsoft YaHei"';
        const ths = ['序号', '点位名称', '类型', '平面坐标(m)', '放置高度(m)', '固定方式', '注意事项'];
        const tx = [55, 130, 300, 440, 600, 720, 860];
        ths.forEach((h, i) => e.fillText(h, tx[i], py + 22));
        state.probes.forEach((p, i) => {
            const ry = py + 55 + i * 34;
            if (i % 2) { e.fillStyle = '#fafbfc'; e.fillRect(20, ry - 20, expW - 40, 34); }
            const col = PROBE_TYPE_COLORS[p.type] || '#42a5f5';
            e.fillStyle = col; e.beginPath(); e.arc(40, ry - 6, 10, 0, Math.PI * 2); e.fill();
            e.strokeStyle = '#fff'; e.lineWidth = 2; e.stroke();
            e.fillStyle = '#fff'; e.font = 'bold 10px "Microsoft YaHei"';
            e.textAlign = 'center'; e.fillText(String(i + 1), 40, ry - 3);
            e.textAlign = 'left';
            e.fillStyle = '#37474f'; e.font = '12px "Microsoft YaHei"';
            e.fillText(p.name, tx[1], ry);
            e.fillText(PROBE_TYPE_LABELS[p.type], tx[2], ry);
            e.fillText(`(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`, tx[3], ry);
            e.fillText(p.height.toFixed(2), tx[4], ry);
            e.fillText(FIX_LABELS[p.fix], tx[5], ry);
            const note = p.note || '';
            e.fillText(note.length > 32 ? note.slice(0, 32) + '…' : note, tx[6], ry);
        });
        py += tableH;

        e.fillStyle = '#f5f7fa'; e.fillRect(20, py, expW - 40, recH - 10);
        e.strokeStyle = '#cfd8dc'; e.strokeRect(20, py, expW - 40, recH - 10);
        e.fillStyle = '#1565c0'; e.fillRect(20, py, expW - 40, 32);
        e.fillStyle = '#fff'; e.font = 'bold 14px "Microsoft YaHei"'; e.fillText('📌 布点建议与注意事项', 35, py + 22);
        const recs = getRecommendations();
        e.fillStyle = '#37474f'; e.font = '12px "Microsoft YaHei"';
        recs.forEach((r, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            e.fillText(r, 40 + col * 570, py + 55 + row * 22);
        });
        py += recH;

        e.fillStyle = '#eceff1';
        e.fillRect(0, expH - 40, expW, 40);
        e.fillStyle = '#78909c';
        e.font = '11px "Microsoft YaHei"';
        e.fillText('冷链探头布点规划工具  |  本图用于客户确认、投标方案、现场培训等场景  |  请根据现场实际情况微调', 30, expH - 16);

        const link = document.createElement('a');
        link.download = `冷链探头布点图_${TYPE_LABELS[state.containerType]}_${new Date().toISOString().slice(0, 10)}.png`;
        link.href = ec.toDataURL('image/png');
        link.click();
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    init();
})();
