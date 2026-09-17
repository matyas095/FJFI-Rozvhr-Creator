const { invoke } = window.__TAURI__.core;

// renderer.js

// DOM Elements
const fileInput = document.getElementById('file-input');
const displayImage = document.getElementById('display-image');
const gallery = document.getElementById('image-gallery');
const buttonList = document.getElementById('button-scroll-list');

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

// Data Objects
const rozvrhData = {}

for (let key in katedraColors) {
    if (katedraColors.hasOwnProperty(key)) {
        katedraColors[key].background = `${katedraColors[key].background}BF`;
    };
};

/**
 * Handles JSON data and injects a new image into the gallery
 * @param {Object} data - The parsed JSON data
 */
async function processData(data) {
    if (!data.obor || !data.rocnik) return;

    const id = `time_table-${data.rocnik}-${data.obor}`;
    const newImageUrl = `https://rozvrh.fjfi.cvut.cz/timetable/png/parts/Bc${data.rocnik}${data.obor}.png`;

    const existingImg = document.getElementById(id);

    try {
        const base64Data = await window.electronAPI.fetchImage(newImageUrl);

        if (existingImg) {
            existingImg.src = base64Data;
        } else {
            const div = document.createElement('div');
            div.className = "image-wrapper";
            const newImg = document.createElement('img');
            newImg.id = id;
            newImg.src = base64Data;
            newImg.alt = `Schedule for ${data.obor} ${data.rocnik}`;

            const p = document.createElement('p');
            p.className = "image-label"
            p.innerHTML = `Rozvrh pro ${data.rocnik} - ${data.obor}`;

            newImg.onerror = () => {
                newImg.alt = "Failed to load schedule image";
                newImg.style.border = "2px solid red";
            };

            div.appendChild(p);    // Add label first
            div.appendChild(newImg); // Add image second
            gallery.appendChild(div); // Finally, add wrapper to gallery
        }
    } catch (err) {
        console.error("Error fetching image:", err);
    };
};
/*
jsonInput.addEventListener('input', (e) => {
    try {
        const data = JSON.parse(e.target.value);
        processData(data);
    } catch(err) { /* Silent fail during typing  }
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            processData(data);
        } catch(err) {
            console.error("Invalid JSON file");
        };
    };
    reader.readAsText(file);
});
*/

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
    const rowHeight = 51;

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

document.getElementById('reservation-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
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
        <div class="rect-top">${data.name}</div>
        <div class="rect-bottom">
            <span>${data.teacher}</span>
            <span>${data.room}</span>
        </div>
    `;

    rozvrhData[idFormat] = data;
    console.log(rozvrhData[idFormat]);

    document.querySelector('.canvas-container').appendChild(rect);
    updateLayout();
});

const startTimeSelect = document.getElementById('timeStart');
const endTimeSelect = document.getElementById('timeEnd');

function populateTimes() {
    for (let i = 8; i <= 20; i++) {
        const timeStr = `${i.toString().padStart(2, '0')}:00`;
        startTimeSelect.add(new Option(timeStr, i));
        endTimeSelect.add(new Option(timeStr, i));
    };
};

startTimeSelect.addEventListener('change', validateTime);
endTimeSelect.addEventListener('change', validateTime);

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

displayImage.addEventListener('click', (event) => {
    const rect = event.target.getBoundingClientRect();

    const x = Math.round(event.clientX - rect.left - 3);
    const y = Math.round(event.clientY - rect.top - 3);

    console.log(`GIMP-aligned coordinates: X: ${x}, Y: ${y}`);
});

function updateJsonOutput(data) {
    document.getElementById('json-output').textContent = JSON.stringify(data, null, 2);
};

document.getElementById('download-json').addEventListener('click', () => {
    const data = document.getElementById('json-output').textContent;
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rozvrh_table.json';
    a.click();
});

async function saveDivAsPng(divId, filename = 'screenshot.png') {
    const node = document.getElementById(divId);
    const { toPng } =  require('html-to-image');

    try {
        const dataUrl = await toPng(node, {
            quality: 1.0,
            pixelRatio: 2,
            backgroundColor: '#ffffff'
        });

        // Create a temporary link to trigger the download
        const link = document.createElement('a');
        link.download = filename;
        link.href = dataUrl;
        link.click();

    } catch (error) {
        console.error('oops, something went wrong!', error);
    }
}

document.getElementById('download-rozvrh').addEventListener('click', () => {
    saveDivAsPng("TEMPLATE_PRO_ROZVRHe");
});