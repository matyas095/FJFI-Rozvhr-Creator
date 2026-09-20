import { toPng } from 'html-to-image';
import { toSvg } from 'html-to-image';
import { save } from '@tauri-apps/plugin-dialog';
import { writeTextFile } from '@tauri-apps/plugin-fs';

// ===== SAFETY CHECK
const invoke = (...args) => window.__TAURI__.core.invoke(...args);
/*
async function waitForTauri() {
    while (!window.__TAURI__?.core?.invoke) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
}

await waitForTauri();
*/
// ====================================================

// Consts
const katedraColors = {
    "any": {
        background: "#cccccc",
        border: "#aeaeae"
    },

    "KM": {
        background: "#b9e98b",
        border: "#92d94c"
    },
    "KF": {
        background: "#fbbebe",
        border: "#f49999"
    },
    "KSI": {
        background: "#e0be88",
        border: "#cc9948"
    },
    "KCH": {
        background: "#baa8bd",
        border: "#937898"
    },
    "KVHJ": {
        background: "#d5d5d5",
        border: "#bbbbbb"
    },
    "KLFF": {
        background: "#f8a555",
        border: "#f3963c"
    },
    "KIPL": {
        background: "#de5555",
        border: "#d53c3c"
    },
    "KDAIZ": {
        background: "#7898c3",
        border: "#6387b7"
    },
    "KJR": {
        background: "#f3e355",
        border: "#eddb3c"
    }
};

document.addEventListener('DOMContentLoaded', () => {
    void handleCheckForUpdates();

    const fileInput = document.getElementById('file-input');
    const fileChosen = document.getElementById('file-chosen');
    const reservationForm = document.getElementById('reservation-form');

    const startTimeSelect = document.getElementById('timeStart');
    const endTimeSelect = document.getElementById('timeEnd');

    startTimeSelect.addEventListener('change', validateTime);
    endTimeSelect.addEventListener('change', validateTime);

    if(reservationForm) {
        reservationForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());

            createNewEntry(data);
        });
    };
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return fileChosen.textContent = "Nebyl vybrán žádný .json";
            fileChosen.textContent = file.name;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = JSON.parse(event.target.result);
                    isValidJSON(data);
                    const vals = Object.values(data);
                    for (const entry of vals) {
                        createNewEntry(entry);
                    }
                } catch(err) {
                    if (err instanceof TypeError) return alert(err.message);
                    console.error("Invalid JSON file");
                };
            };
            reader.readAsText(file);
        });
    };

    document.getElementById('reset-color-btn').addEventListener('click', () => {
        const colorInput = document.getElementById('text-color');
        colorInput.value = '#000000';
        colorInput.dispatchEvent(new Event('input'));
    });

    // Data Objects
    const rozvrhData = {}

    for (let key in katedraColors) {
        if (katedraColors.hasOwnProperty(key)) {
            katedraColors[key].background = `${katedraColors[key].background}BF`;
        };
    };

    /*
    jsonInput.addEventListener('input', (e) => {
        try {
            const data = JSON.parse(e.target.value);
            processData(data);
        } catch(err) { /* Silent fail during typing  }
    });
    */

    function isValidJSON(data) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError("Not an Object or null");

        const keys = Object.keys(data);

        if (keys.length === 0) throw new TypeError("Empty");

        const requiredFields = ['day', 'katedra', 'name', 'room', 'teacher', 'timeEnd', 'timeStart'];

        for (const key of keys) {
            const item = data[key];

            if (!item || typeof item !== 'object' || Array.isArray(item)) throw new TypeError("Element of JSON Entry - Not an Object or null");

            for (const field of requiredFields) {
                if (!(field in item) || item[field] === null || item[field] === undefined) throw new TypeError(`Field '${key}' in JSON Entry is missing!`)
            };
        };
    };

    const startingPos = [118, 59];
    const endingPos = [168, 109]; // UNITAR BOX

    /**
     * Maps day and time to pixel coordinates
     * @param {string} day - 'monday', 'tuesday', etc.
     * @param {number} startHour - 8, 9, 10...
     * @param durationHours
     * @returns {object} {x, y, w, h}
     */
    function getCoords(day, startHour, durationHours) {
        const dayMap = { 'monday': 0, 'tuesday': 1, 'wednesday': 2, 'thursday': 3, 'friday': 4 };

        const borderOffset = 0;

        const startX = 114 + borderOffset;
        const startY = 57 + borderOffset;

        const cellWidth = 50;
        const rowHeight = 50;

        return {
            x: startX + (startHour * cellWidth),
            y: startY + (dayMap[day] * rowHeight),
            w: durationHours * cellWidth,
            h: rowHeight
        };
    };

    const updateLayout = () => {
        const container = document.querySelector('.canvas-container');
        const rects = Array.from(container.querySelectorAll('.overlay-rect'));
        const stacks = [];

        rects.forEach(r => {
            const start = parseInt(r.dataset.start);
            const end = parseInt(r.dataset.end);
            const day = r.dataset.day;

            let placed = false;
            for (let stack of stacks) {
                const overlaps = stack.some(s =>
                    s.dataset.day === day && start < parseInt(s.dataset.end) && parseInt(s.dataset.start) < end
                );
                if (overlaps) {
                    stack.push(r);
                    placed = true;
                    break;
                }
            }
            if (!placed) stacks.push([r]);
        });

        stacks.forEach(group => {
            // Sort by duration so longest are at the top
            const sortedGroup = group
                .map(r => ({
                    element: r,
                    dur: parseInt(r.dataset.end) - parseInt(r.dataset.start)
                }))
                .sort((a, b) => b.dur - a.dur);

            const count = sortedGroup.length;

            sortedGroup.forEach((item, i) => {
                const r = item.element;
                const start = parseInt(r.dataset.start);
                const end = parseInt(r.dataset.end);
                const day = r.dataset.day;

                const { x, y, w, h } = getCoords(day, mapTimeToValue(start), end - start);

                const nHeight = h / count;
                const nBottom = Math.max(8, 16 / count);
                const split = `${100 - (nBottom / nHeight) * 100}%`;

                r.style.width = w + 'px';
                r.style.height = nHeight + 'px';
                r.style.left = x + 'px';
                r.style.top = (y + (i * nHeight)) + 'px';

                r.style.setProperty('--bottom-height', `${nBottom}px`);
                r.style.setProperty('--split-point', split);
            });
        });
        updateJsonOutput(rozvrhData);
    };

    function createNewEntry(data) {
        const idFormat = `${data.day}-${data["timeStart"]}-${data["timeEnd"]}_${data.name}`;

        if (document.querySelector(`#${idFormat}`)) {
            return alert(`Kolize: ${idFormat} již existuje.`);
        }

        const rect = document.createElement('div');
        rect.className = 'overlay-rect';
        rect.id = idFormat;
        rect.dataset.day = data.day;
        rect.dataset.start = data["timeStart"];
        rect.dataset.end = data["timeEnd"];

        rect.addEventListener('click', () => {
            rect.remove();
            delete rozvrhData[idFormat];
            updateLayout();
        });

        if (katedraColors.hasOwnProperty(data.katedra)) {
            rect.style.background = katedraColors[data.katedra].background;
            rect.style.setProperty('--top-color', katedraColors[data.katedra].border);
            rect.style.setProperty('--bottom-color', katedraColors[data.katedra].background);
        }

        rect.innerHTML = `
            <div class="rect-top" style="color: ${data.textColor};">${data.name}</div>
            <div class="rect-bottom">
                <span>${data.teacher}</span>
                <span>${data.room}</span>
            </div>
        `;

        rozvrhData[idFormat] = data;

        document.querySelector('.canvas-container').appendChild(rect);
        updateLayout();
    }

    function populateTimes() {
        for (let i = 8; i <= 20; i++) {
            const timeStr = `${i.toString().padStart(2, '0')}:00`;
            startTimeSelect.add(new Option(timeStr, i));
            endTimeSelect.add(new Option(timeStr, i));
        };
    };

    const errorDisplay = document.getElementById('time-error');
    const submitBtn = document.getElementById('submit-btn');

    function validateTime() {
        const start = parseInt(startTimeSelect.value);
        const end = parseInt(endTimeSelect.value);


        if (start > end || start === end) {
            errorDisplay.style.display = 'block';
            submitBtn.disabled = true;
        } else {
            errorDisplay.style.display = 'none';
            submitBtn.disabled = false;
        };
    };

    populateTimes();

    /**
     * Maps an hour (8-20) to a corresponding value (1-13)
     * @param {number} hour - The hour (e.g., 8 for 08:00)
     * @returns {number} - The mapped value
     */
    function mapTimeToValue(hour) {
        // 8:00 -> 1, 9:00 -> 2, ..., 20:00 -> 13
        return hour - 8;
    };

    function updateJsonOutput(data) {
        document.getElementById('json-output').textContent = JSON.stringify(data, null, 2);
    };

    document.getElementById('download-json').addEventListener('click', async() => {

        try {
            const data = document.getElementById('json-output').textContent;

            // 1. Otevře nativní systémové okno "Uložit jako"
            const filePath = await save({
                filters: [{
                    name: 'JSON',
                    extensions: ['json']
                }],
                defaultPath: 'rozvrh_table.json'
            });

            // Pokud uživatel nezrušil dialog a vybral cestu
            if (filePath) {
                // 2. Zápis souboru přes nativní Tauri rozhraní
                await writeTextFile(filePath, data);
                console.log("Soubor úspěšně uložen na:", filePath);
            }
        } catch (error) {
            console.error("Chyba při ukládání souboru:", error);
        }
    });

    async function saveDivAsSvg(divId, filename = "fjfi_rozvrh.svg") {
        const container = document.getElementById(divId);
        if (!container) return;

        try {
            const dataUrl = await toSvg(container, {
                quality: 1,
                backgroundColor: '#ffffff',
                pixelRatio: 2
            });

            const invoke = window.__TAURI__?.core?.invoke;
            if (invoke) {
                await invoke('save_vector_image', {
                    dataUrl: dataUrl,
                    filename: filename
                });
                console.log("Vector schedule saved successfully!");
            }
        } catch (error) {
            console.error("Failed to export vector image:", error);
        };
    };

    async function saveDivAsPng(divId, filename = 'fjfi_rozvrh.png') {
        const invoke = window.__TAURI__?.core?.invoke;
        const container = document.getElementById(divId);
        if (!container) return;

        const dataUrl = await toPng(container, {
            quality: 1,
            backgroundColor: '#ffffff',
            pixelRatio: 2
        });

        await invoke('save_base64_image', {
            dataUrl: dataUrl,
            filename: filename,
        });
    };

    document.getElementById('download-rozvrh').addEventListener('click', () => {
        void saveDivAsPng("TEMPLATE_PRO_ROZVRHe");
    });
    document.getElementById('download-rozvrh-svg').addEventListener('click', () => {
        void saveDivAsSvg("TEMPLATE_PRO_ROZVRHe");
    });

});

async function handleCheckForUpdates() {
    try {
        const message = await invoke('check_and_apply_update');
        console.log(message);
    } catch (error) {
        console.error("Update check failed:", error);
    }
}
