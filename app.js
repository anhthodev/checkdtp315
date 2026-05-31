/* ================= DOM ================= */

const source =
    document.getElementById("source");

const target =
    document.getElementById("target");

const result =
    document.getElementById("result");

const resultOriginal =
    document.getElementById("resultOriginal");

const resultChecked =
    document.getElementById("resultChecked");

// Line-number gutters removed per user request

const layoutToggle =
    document.getElementById("layoutToggle");

const editorGrid =
    document.querySelector(".editor-grid");

const statusLight =
    document.getElementById("statusLight");

const statusText =
    document.getElementById("statusText");

const resultToggle =
    document.getElementById("resultToggle");

const comparisonGrid =
    document.querySelector(".comparison-grid");

let resultCollapsed = false;

function toggleResultView(){
    resultCollapsed = !resultCollapsed;
    comparisonGrid.classList.toggle("single-check", resultCollapsed);
    resultToggle.textContent = resultCollapsed ? "⬅" : "➡";
    resultToggle.title = resultCollapsed ? "Hiện cả hai bên" : "Ẩn bản gốc và mở rộng bản kiểm tra";
}

if(resultToggle){
    resultToggle.addEventListener("click", toggleResultView);
}

    // Editor line-number elements removed

/* ================= SAVE ================= */

source.value =
    localStorage.getItem("sourceText") || "";

target.value =
    localStorage.getItem("targetText") || "";
source.addEventListener("input", () => {
    const cleaned = stripControlChars(source.value);
    if(cleaned !== source.value){
        source.value = cleaned;
    }

    localStorage.setItem(
        "sourceText",
        source.value
    );

    runCompare();
});
target.addEventListener("input", () => {
    const cleaned = stripControlChars(target.value);
    if(cleaned !== target.value){
        target.value = cleaned;
    }

    localStorage.setItem(
        "targetText",
        target.value
    );

    runCompare();
});

// Removed scroll syncing for editor line numbers
/* ================= LAYOUT ================= */

// Editor line-number syncing removed


layoutToggle.onclick = () => {

    const isSingle =
        editorGrid.classList.toggle("single");

    layoutToggle.innerHTML =
        isSingle ? "📊" : "📐";
};

/* ================= UTIL ================= */

function escapeHtml(text){

    return (text || "")
        .replaceAll("&","&amp;")
        .replaceAll("<","&lt;")
        .replaceAll(">","&gt;");
}

function stripControlChars(text){
    return (text || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

/* ================= NORMALIZE ================= */

function normalizeText(text){

    return stripControlChars(
        (text || "")
            .normalize("NFC")
            .replace(/\r\n/g,"\n")
            .replace(/\r/g,"\n")
    );
}

function normalizeForCompare(text){

    const raw = normalizeText(text);

    const normalizedChars = [];
    const indexMap = [];
    const whitespaceRegex = /[\s\u00A0\u1680\u180E\u2000-\u200A\u202F\u205F\u3000]/;
    const invisibleRegex = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B\u200C\u200D\u2060\uFEFF]/g;
    const urlRegex = /https?:\/\/[^\s<>\)\(\[\]]+/ig;

    function toAsciiChars(char){
        const code = char.charCodeAt(0);

        if(code === 0x3000){
            return [" "];
        }

        if(code >= 0xFF01 && code <= 0xFF5E){
            return [String.fromCharCode(code - 0xFEE0)];
        }

        if(char === "…"){
            return [".",".","."];
        }

        if(char === "‥"){
            return [".","."];
        }

        if(char === "。" || char === "｡"){
            return ["."];
        }

        if(char === "、" || char === "､"){
            return [","];
        }

        if(char === "ー" || char === "ｰ" || char === "−" || char === "–" || char === "—" || char === "〜"){
            return ["-"];
        }

        if(char === "・" || char === "･"){
            return [","];
        }

        if(char === "｢" || char === "｣" || char === "「" || char === "」" || char === "『" || char === "』"){
            return ["\""];
        }

        if(char === "¥" || char === "￥"){
            return ["¥"];
        }

        return [char];
    }

    const cleaned = raw.replace(invisibleRegex, "");

    // Pre-scan URLs so we can treat them as atomic (preserve exact characters)
    const urlRanges = [];
    for(const m of cleaned.matchAll(urlRegex)){
        urlRanges.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }

    let urlPtr = 0;

    for(let i = 0; i < cleaned.length; i++){

        // If next URL starts here, push the raw URL characters unchanged
        if(urlPtr < urlRanges.length && i === urlRanges[urlPtr].start){
            const txt = urlRanges[urlPtr].text;
            for(let k = 0; k < txt.length; k++){
                normalizedChars.push(txt[k]);
                indexMap.push(i + k);
            }
            i = urlRanges[urlPtr].end - 1;
            urlPtr++;
            continue;
        }

        const char = cleaned[i];

        if(whitespaceRegex.test(char)){
            continue;
        }

        const asciiChars = toAsciiChars(char);

        for(const normalizedChar of asciiChars){
            normalizedChars.push(normalizedChar);
            indexMap.push(i);
        }
    }

    return {
        raw: cleaned,
        normalized: normalizedChars.join(""),
        map: indexMap
    };
}

function safeRender(text){

    return escapeHtml(text || "")

        .replace(/\r\n/g,"\n")
        .replace(/\r/g,"")
        .replace(/\n/g,"<br>")
        .replace(/\t/g,"    ");
}

// Line-number generation removed (editor/result gutters deleted)

/* ================= SWAP ================= */

function isSwapPair(a1,a2,b1,b2){

    return (
        a1 === b2 &&
        a2 === b1
    );
}

/* ================= DIFF ================= */

function diff(a,b){
    const m = a.length;
    const n = b.length;
    const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

    for(let i = m - 1; i >= 0; i--){
        for(let j = n - 1; j >= 0; j--){
            if(a[i] === b[j]){
                dp[i][j] = dp[i + 1][j + 1] + 1;
            }
            else{
                dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }
    }

    const result = [];
    let i = 0;
    let j = 0;

    while(i < m && j < n){
        if(a[i] === b[j]){
            result.push({type:"same", char:a[i]});
            i++;
            j++;
            continue;
        }

        if(dp[i + 1][j] >= dp[i][j + 1]){
            result.push({type:"missing", char:a[i]});
            i++;
        }
        else{
            result.push({type:"extra", char:b[j]});
            j++;
        }
    }

    while(i < m){
        result.push({type:"missing", char:a[i]});
        i++;
    }

    while(j < n){
        result.push({type:"extra", char:b[j]});
        j++;
    }

    const merged = [];
    for(let k = 0; k < result.length; k++){
        const op = result[k];
        const next = result[k + 1];
        if(
            op.type === "missing" &&
            next?.type === "extra"
        ){
            merged.push({
                type: "replace",
                from: op.char,
                to: next.char
            });
            k++;
            continue;
        }

        merged.push(op);
    }

    return merged;
}

/* ================= COMPARE ================= */

function runCompare(){

    const originalData =
        normalizeForCompare(source.value);

    const testData =
        normalizeForCompare(target.value);

    const diffs =
        diff(originalData.normalized, testData.normalized);

    let hasError = false;
    let originalIndex = 0;
    let testIndex = 0;
    let originalRawPos = 0;
    let testRawPos = 0;

    resultOriginal.innerHTML = "";
    resultChecked.innerHTML = "";

    // Result gutters removed — no line-number population

    const appendChar = (container, char, className) => {
        if(char === "\n"){
            container.appendChild(document.createElement("br"));
            return;
        }

        if(className){
            const span = document.createElement("span");
            span.className = className;
            span.textContent = char;
            container.appendChild(span);
            return;
        }

        container.appendChild(document.createTextNode(char));
    };

    const appendMissingSpace = (container) => {
        const span = document.createElement("span");
        span.className = "missing-char";
        container.appendChild(span);
    };

    const flushRawLeft = (targetRawIndex) => {
        while(originalRawPos < targetRawIndex){
            appendChar(resultOriginal, originalData.raw[originalRawPos]);
            originalRawPos++;
        }
    };

    const flushRawRight = (targetRawIndex) => {
        while(testRawPos < targetRawIndex){
            appendChar(resultChecked, testData.raw[testRawPos]);
            testRawPos++;
        }
    };

    if(originalData.normalized === testData.normalized){
        for(const char of originalData.raw){
            appendChar(resultOriginal, char);
        }
        for(const char of testData.raw){
            appendChar(resultChecked, char);
        }
    }
    else{
        diffs.forEach(d => {

            if(d.type === "same"){

                flushRawLeft(originalData.map[originalIndex]);
                flushRawRight(testData.map[testIndex]);

                appendChar(
                    resultOriginal,
                    originalData.raw[originalData.map[originalIndex]]
                );

                appendChar(
                    resultChecked,
                    testData.raw[testData.map[testIndex]]
                );

                originalRawPos = originalData.map[originalIndex] + 1;
                testRawPos = testData.map[testIndex] + 1;

                originalIndex++;
                testIndex++;
            }

        if(d.type === "extra"){

            hasError = true;

            flushRawRight(testData.map[testIndex]);
            flushRawLeft(
                originalData.map[originalIndex] ?? originalData.raw.length
            );

            appendChar(
                resultChecked,
                testData.raw[testData.map[testIndex]],
                "error-char"
            );

            testRawPos = testData.map[testIndex] + 1;
            testIndex++;
        }

        if(d.type === "missing"){

            hasError = true;

            flushRawLeft(originalData.map[originalIndex]);
            flushRawRight(
                testData.map[testIndex] ?? testData.raw.length
            );

            appendChar(
                resultOriginal,
                originalData.raw[originalData.map[originalIndex]]
            );

            const missingChar = originalData.raw[originalData.map[originalIndex]];

            if(
                missingChar === " " ||
                missingChar === "　" ||
                missingChar === "\t"
            ){
                appendMissingSpace(resultChecked);
            }
            else{
                appendChar(
                    resultChecked,
                    missingChar,
                    "missing-char-text"
                );
            }

            originalRawPos = originalData.map[originalIndex] + 1;
            originalIndex++;
        }

        if(d.type === "replace"){

            hasError = true;

            flushRawLeft(originalData.map[originalIndex]);
            flushRawRight(testData.map[testIndex]);

            appendChar(
                resultOriginal,
                originalData.raw[originalData.map[originalIndex]]
            );

            appendChar(
                resultChecked,
                testData.raw[testData.map[testIndex]],
                "error-char"
            );

            originalRawPos = originalData.map[originalIndex] + 1;
            testRawPos = testData.map[testIndex] + 1;

            originalIndex++;
            testIndex++;
        }
    });
    }

    flushRawLeft(originalData.raw.length);
    flushRawRight(testData.raw.length);

    if(hasError){

        statusLight.classList.remove("ok");
        statusLight.classList.add("error");

        statusText.innerHTML =
            "Phát hiện lỗi";
    }
    else{

        statusLight.classList.remove("error");
        statusLight.classList.add("ok");

        statusText.innerHTML =
            "Không có lỗi";
    }
}

/* ================= THEME ================= */

const themeToggle =
    document.getElementById("themeToggle");

const themeToggleSticky =
    document.getElementById("themeToggleSticky");

const savedTheme =
    localStorage.getItem("theme") || "dark";

document.body.classList.toggle(
    "dark",
    savedTheme === "dark"
);

updateThemeIcon();

function toggleTheme(){

    document.body.classList.toggle("dark");

    const isDark =
        document.body.classList.contains("dark");

    localStorage.setItem(
        "theme",
        isDark ? "dark" : "light"
    );

    updateThemeIcon();
}

function updateThemeIcon(){

    const isDark =
        document.body.classList.contains("dark");

    const icon =
        isDark ? "☀️" : "🌙";

    themeToggle.innerHTML = icon;

    if(themeToggleSticky){

        themeToggleSticky.innerHTML = icon;
    }
}

themeToggle.onclick = toggleTheme;

if(themeToggleSticky){

    themeToggleSticky.onclick =
        toggleTheme;
}

/* ================= HELP MODAL ================= */

const helpToggle =
    document.getElementById("helpToggle");

const helpModal =
    document.getElementById("helpModal");

const closeHelp =
    document.getElementById("closeHelp");

function openHelp(){

    helpModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
}

function closeHelpModal(){

    helpModal.classList.add("hidden");
    document.body.style.overflow = "auto";
}

helpToggle.onclick = openHelp;

closeHelp.onclick = closeHelpModal;

helpModal.onclick = (e) => {

    if(e.target === helpModal){

        closeHelpModal();
    }
};

/* ================= INIT ================= */
updateLineNumbers(
    source,
    sourceLines
);

updateLineNumbers(
    target,
    targetLines
);

sourceLines.style.transform = "translateY(0)";
targetLines.style.transform = "translateY(0)";

runCompare();