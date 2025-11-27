let avatarAPI = null;
let recognition, isRecognizing = false, snapshotDataUrl = null, currentUtterance = null;
const apiKey = "";
const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent";
const systemPrompt = "Sei un avatar 3D che interpreta un operaio edile. Sei amichevole, competente e diretto.";

const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const textInput = document.getElementById('text-input');
const recordButton = document.getElementById('record-button');
const statusMessage = document.getElementById('status-message');
const webcamButton = document.getElementById('webcam-button');
const uploadButton = document.getElementById('upload-button');
const imageUploadInput = document.getElementById('image-upload-input');
const webcamModal = document.getElementById('webcam-modal');
const webcamFeed = document.getElementById('webcam-feed');
const snapshotCanvas = document.getElementById('snapshot-canvas');
const snapButton = document.getElementById('snap-button');
const sendSnapButton = document.getElementById('send-snap-button');
const cancelSnapButton = document.getElementById('cancel-snap-button');

let chatHistory = [];

function showStatus(message, type = 'info') { statusMessage.textContent = message; statusMessage.className = `status-message ${type}`; statusMessage.classList.remove('hidden'); }
function hideStatus() { statusMessage.classList.add('hidden'); }

function addMessageToChat(sender, text = null, imageUrl = null) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    if (text) bubble.textContent = text;
    if (imageUrl) { const img = document.createElement('img'); img.src = imageUrl; img.className = 'message-image'; bubble.appendChild(img); }
    messageDiv.appendChild(bubble);
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function stopSpeech() { if (currentUtterance) { window.speechSynthesis.cancel(); currentUtterance = null; avatarAPI.setSpeaking(false); } }
function speakResponse(text) {
    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    const voices = window.speechSynthesis.getVoices();
    const italianVoice = voices.find(v => v.lang.startsWith('it'));
    if (italianVoice) utterance.voice = italianVoice;
    utterance.onstart = () => avatarAPI.setSpeaking(true);
    utterance.onend = () => avatarAPI.setSpeaking(false);
    currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
}

function initSpeechSynthesis() { window.speechSynthesis.getVoices(); if (window.speechSynthesis.onvoiceschanged !== undefined) window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices(); }

function initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { showStatus("Riconoscimento vocale non supportato.", "error"); recordButton.disabled = true; return; }
    recognition = new SpeechRecognition();
    recognition.lang = 'it-IT'; recognition.interimResults = false; recognition.maxAlternatives = 1;

    recognition.onstart = () => { isRecognizing = true; recordButton.classList.add('recording'); showStatus("Sto ascoltando...", "info"); stopSpeech(); };
    recognition.onresult = (event) => { textInput.value = event.results[0][0].transcript; handleSend(null); };
    recognition.onerror = (event) => { if (event.error !== 'no-speech') showStatus(`Errore microfono: ${event.error}`, "error"); };
    recognition.onend = () => { isRecognizing = false; recordButton.classList.remove('recording'); hideStatus(); };
    recordButton.addEventListener('click', () => { if (isRecognizing) recognition.stop(); else recognition.start(); });
}

// Logica invio messaggi e immagini
async function handleSend(e, imageB64 = null) {
    if (e) e.preventDefault();
    const userQuery = textInput.value.trim();
    if (!userQuery && !imageB64) return;
    stopSpeech();
    addMessageToChat('user', userQuery, imageB64);
    textInput.value = '';
    await callGeminiAPI(userQuery, imageB64);
}

function base64ToParts(base64Data, mimeType) { return { inlineData: { data: base64Data.split(',')[1], mimeType } }; }

async function fetchWithRetry(url, options, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {
        try { const response = await fetch(url, options); if (!response.ok) { const err = await response.json(); throw new Error(err.error?.message || response.statusText); } return response; }
        catch (error) { if (i === retries - 1) throw error; await new Promise(res => setTimeout(res, delay * Math.pow(2, i))); }
    }
}

async function callGeminiAPI(userQuery, imageB64 = null) {
    showStatus("Sto pensando...", "info");
    let userParts = [];
    if (userQuery) userParts.push({ text: userQuery });
    if (imageB64) { const mimeMatch = imageB64.match(/^data:(image\/\w+);base64,/); if (mimeMatch) userParts.push(base64ToParts(imageB64, mimeMatch[1])); }
    if (userParts.length === 0) { hideStatus(); return; }

    const contents = [...chatHistory, { role: "user", parts: userParts }];
    const payload = { contents, systemInstruction: systemPrompt, config: { maxOutputTokens: 256, temperature: 0.7 } };

    try {
        const response = await fetchWithRetry(`${apiUrl}?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const result = await response.json();
        let responseText = "Spiacente, non ho ricevuto una risposta valida.";
        if (result.candidates && result.candidates[0].content && result.candidates[0].content.parts) {
            responseText = result.candidates[0].content.parts[0].text;
            chatHistory.push({ role: "user", parts: userParts.filter(p => p.text) });
            chatHistory.push({ role: "model", parts: [{ text: responseText }] });
        } else if (result.error) responseText = `Errore API Gemini: ${result.error.message}`;
        addMessageToChat('avatar', responseText);
        speakResponse(responseText);
    } catch (error) {
        addMessageToChat('avatar', `Errore di connessione. (${error.message})`);
        avatarAPI.setSpeaking(false);
    } finally { hideStatus(); }
}

// Webcam
async function openWebcamModal() {
    snapshotDataUrl = null; sendSnapButton.classList.add('hidden'); snapButton.classList.remove('hidden');
    webcamFeed.classList.remove('hidden'); snapshotCanvas.classList.add('hidden'); webcamModal.classList.remove('hidden');
    try { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); webcamFeed.srcObject = stream; webcamFeed.play(); }
    catch { showStatus("Impossibile accedere alla webcam.", "error"); webcamModal.classList.add('hidden'); }
}

function stopWebcamStream() { if (webcamFeed.srcObject) webcamFeed.srcObject.getTracks().forEach(track => track.stop()); webcamFeed.srcObject = null; }
function closeWebcamModal() { stopWebcamStream(); webcamModal.classList.add('hidden'); }
function takeSnapshot() {
    snapshotCanvas.width = webcamFeed.videoWidth; snapshotCanvas.height = webcamFeed.videoHeight;
    const ctx = snapshotCanvas.getContext('2d'); ctx.translate(snapshotCanvas.width, 0); ctx.scale(-1, 1); ctx.drawImage(webcamFeed, 0, 0, snapshotCanvas.width, snapshotCanvas.height); ctx.setTransform(1, 0, 0, 1, 0, 0);
    snapshotDataUrl = snapshotCanvas.toDataURL('image/jpeg', 0.8);
    webcamFeed.classList.add('hidden'); snapshotCanvas.classList.remove('hidden'); stopWebcamStream(); snapButton.classList.add('hidden'); sendSnapButton.classList.remove('hidden');
}
function sendSnapshot() { if (snapshotDataUrl) handleSend(null, snapshotDataUrl); closeWebcamModal(); }
function triggerImageUpload() { imageUploadInput.click(); }
function handleImageUpload(e) { const file = e.target.files[0]; if (file) { const reader = new FileReader(); reader.onload = (ev) => handleSend(null, ev.target.result); reader.readAsDataURL(file); } e.target.value = null; }

// Inizializzazione principale
function main() {
    try { avatarAPI = initAvatar(document.getElementById('avatar-canvas')); } catch { showStatus("Errore caricamento avatar 3D.", "error"); }
    initSpeechSynthesis(); initSpeechRecognition();

    chatForm.addEventListener('submit', handleSend);
    webcamButton.addEventListener('click', openWebcamModal);
    uploadButton.addEventListener('click', triggerImageUpload);
    imageUploadInput.addEventListener('change', handleImageUpload);
    snapButton.addEventListener('click', takeSnapshot);
    sendSnapButton.addEventListener('click', sendSnapshot);
    cancelSnapButton.addEventListener('click', closeWebcamModal);

    document.addEventListener('mousemove', (e) => {
        if (!avatarAPI?.raw?.renderer || !avatarAPI.lookAtScreen) return;
        const rect = avatarAPI.raw.renderer.domElement.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        if (e.clientY < rect.bottom) avatarAPI.lookAtScreen(ndcX, ndcY);
    });
}

document.addEventListener('DOMContentLoaded', main);
