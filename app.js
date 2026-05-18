document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const browseBtn = document.getElementById('browse-btn');
    const imageList = document.getElementById('image-list');
    const batchDownloadBtn = document.getElementById('batch-download-btn');
    const customRatioInputs = document.getElementById('custom-ratio-inputs');
    const paddingColorPicker = document.getElementById('padding-color-picker');
    
    // Settings state
    const settings = {
        ratio: '1:1',
        customWidth: 1000,
        customHeight: 1000,
        mode: 'padding',
        padColor: '#ffffff',
        logo: 'none'
    };

    // State for processed files
    let processedImages = [];
    let isProcessing = false;

    // Listeners for Settings
    document.querySelectorAll('input[name="ratio"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            settings.ratio = e.target.value;
            if (settings.ratio === 'custom') {
                customRatioInputs.classList.remove('hidden');
            } else {
                customRatioInputs.classList.add('hidden');
            }
        });
    });

    document.querySelectorAll('input[name="mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            settings.mode = e.target.value;
            if (settings.mode === 'padding') {
                paddingColorPicker.classList.remove('hidden');
            } else {
                paddingColorPicker.classList.add('hidden');
            }
        });
    });

    document.getElementById('custom-width').addEventListener('change', (e) => settings.customWidth = parseInt(e.target.value) || 1000);
    document.getElementById('custom-height').addEventListener('change', (e) => settings.customHeight = parseInt(e.target.value) || 1000);
    document.getElementById('pad-color').addEventListener('input', (e) => settings.padColor = e.target.value);
    document.getElementById('logo-select').addEventListener('change', (e) => settings.logo = e.target.value);

    // Drag & Drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        handleFiles(e.dataTransfer.files);
    });

    browseBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        fileInput.value = ''; // reset
    });

    // Batch Download
    batchDownloadBtn.addEventListener('click', handleBatchDownload);

    function handleFiles(files) {
        const imageFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
        if (imageFiles.length === 0) return;

        imageFiles.forEach(file => {
            const id = 'img_' + Math.random().toString(36).substr(2, 9);
            const imageItem = {
                id,
                file,
                name: file.name,
                progress: 0,
                blob: null,
                url: URL.createObjectURL(file)
            };
            processedImages.push(imageItem);
            renderImageItem(imageItem);
            processImage(imageItem);
        });
        updateBatchButton();
    }

    function renderImageItem(item) {
        const div = document.createElement('div');
        div.className = 'image-item';
        div.id = item.id;
        
        div.innerHTML = `
            <img src="${item.url}" class="item-thumb" alt="thumb">
            <div class="item-details">
                <div class="item-name">${item.name}</div>
                <div class="progress-container">
                    <div class="progress-bar" id="progress-${item.id}"></div>
                </div>
            </div>
            <button class="download-btn" id="dl-${item.id}" disabled>Download</button>
        `;
        
        imageList.prepend(div);
        
        document.getElementById(`dl-${item.id}`).addEventListener('click', () => {
            if (item.blob) {
                downloadBlob(item.blob, 'resized_' + item.name);
            }
        });
    }

    function updateProgress(id, percentage) {
        const bar = document.getElementById(`progress-${id}`);
        if (bar) {
            bar.style.width = `${percentage}%`;
        }
        
        if (percentage === 100) {
            const btn = document.getElementById(`dl-${id}`);
            if (btn) btn.disabled = false;
        }
    }

    function updateBatchButton() {
        if (processedImages.length === 0) return;
        const allDone = processedImages.every(img => img.progress === 100);
        batchDownloadBtn.disabled = !allDone;
    }

    async function processImage(item) {
        try {
            // Load original image
            const img = await loadImage(item.url);
            
            // Determine target dimensions
            let targetRatio = 1; // Default 1:1
            if (settings.ratio === '5:4') targetRatio = 5 / 4;
            else if (settings.ratio === '16:9') targetRatio = 16 / 9;
            else if (settings.ratio === 'custom') targetRatio = settings.customWidth / settings.customHeight;

            // Target Size Calculation (keep original largest dimension logic)
            let targetWidth, targetHeight;
            if (settings.ratio === 'custom') {
                targetWidth = settings.customWidth;
                targetHeight = settings.customHeight;
            } else {
                const maxDim = Math.max(img.width, img.height);
                if (targetRatio >= 1) {
                    targetWidth = maxDim;
                    targetHeight = maxDim / targetRatio;
                } else {
                    targetHeight = maxDim;
                    targetWidth = maxDim * targetRatio;
                }
            }

            // Simulate progress (for UX)
            for(let i=0; i<=50; i+=10) {
                updateProgress(item.id, i);
                await new Promise(r => setTimeout(r, 50));
            }

            const canvas = document.getElementById('processing-canvas');
            canvas.width = targetWidth;
            canvas.height = targetHeight;
            const ctx = canvas.getContext('2d');

            if (settings.mode === 'padding') {
                ctx.fillStyle = settings.padColor;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                // Calculate scale to fit
                const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
                const dw = img.width * scale;
                const dh = img.height * scale;
                const dx = (canvas.width - dw) / 2;
                const dy = (canvas.height - dh) / 2;
                
                ctx.drawImage(img, dx, dy, dw, dh);
            } else { // Crop mode
                // Calculate scale to cover
                const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
                const sw = canvas.width / scale;
                const sh = canvas.height / scale;
                const sx = (img.width - sw) / 2;
                const sy = (img.height - sh) / 2;
                
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
            }

            // Draw Logo
            if (settings.logo !== 'none') {
                const logoFile = settings.logo === 'black' ? encodeURIComponent('인베조 로고_01.png') : encodeURIComponent('인베조 로고_02.png');
                try {
                    const logoImg = await loadImage(logoFile);
                    // Logo sizing: let's make it 15% of the canvas width
                    const logoW = canvas.width * 0.15;
                    const logoH = logoW * (logoImg.height / logoImg.width);
                    const padding = canvas.width * 0.05; // 5% padding
                    
                    ctx.drawImage(logoImg, padding, canvas.height - logoH - padding, logoW, logoH);
                } catch (e) {
                    console.error("Failed to load logo", e);
                }
            }

            for(let i=60; i<=90; i+=10) {
                updateProgress(item.id, i);
                await new Promise(r => setTimeout(r, 50));
            }

            // Convert to Blob
            item.blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
            item.progress = 100;
            
            updateProgress(item.id, 100);
            updateBatchButton();

        } catch (error) {
            console.error("Error processing image:", error);
        }
    }

    function loadImage(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
        });
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    async function handleBatchDownload() {
        if (!window.JSZip) {
            alert("JSZip library not loaded.");
            return;
        }

        const zip = new JSZip();
        processedImages.forEach(item => {
            if (item.blob) {
                zip.file('resized_' + item.name, item.blob);
            }
        });

        try {
            batchDownloadBtn.innerText = "Generating ZIP...";
            const content = await zip.generateAsync({type: "blob"});
            downloadBlob(content, "resized_images.zip");
            batchDownloadBtn.innerText = "Download All (ZIP)";
        } catch(e) {
            console.error(e);
            batchDownloadBtn.innerText = "Download All (ZIP)";
        }
    }
});
