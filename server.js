// =================================================================
// ==              SERVER DỊCH THUẬT VÀ GIỌNG NÓI (GOOGLE-ONLY)      ==
// =================================================================
// Phiên bản này được đơn giản hóa để chỉ sử dụng các dịch vụ của Google:
// 1. Dịch thuật: Google Gemini với prompt thông minh.
// 2. Giọng nói (Tất cả): Google Cloud Text-to-Speech với SSML.
// =================================================================

// --- PHẦN 1: CÀI ĐẶT VÀ KHỞI TẠO ---

require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const { TextToSpeechClient } = require('@google-cloud/text-to-speech');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

const ttsClient = new TextToSpeechClient();


// --- PHẦN 2: CÁC ENDPOINT ---

// Endpoint [POST] /translate (ĐÃ ĐIỀN LẠI ĐẦY ĐỦ PROMPT)
app.post('/translate', async (req, res) => {
    const { text, source, target } = req.body;

    if (source === target) {
        return res.json({ translation: text });
    }

    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    if (!GEMINI_API_KEY) { return res.status(500).json({ error: 'API Key của Gemini chưa được thiết lập.' }); }
    if (!text || !source || !target) { return res.status(400).json({ error: 'Thiếu dữ liệu đầu vào.' }); }

    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`;
    
    // --- PHẦN PROMPT ĐẦY ĐỦ ĐÃ ĐƯỢC THÊM LẠI ---
    let prompt;

    // Nếu có liên quan đến tiếng Huế, sử dụng prompt chuyên biệt
    if (source === 'Tiếng Thừa Thiên Huế' || target === 'Tiếng Thừa Thiên Huế') {
        console.log("Sử dụng prompt chuyên biệt cho tiếng Huế.");
        prompt = `
### VAI TRÒ ###
Bạn là một chuyên gia về phương ngữ Huế. Nhiệm vụ của bạn là dịch chính xác giữa tiếng Huế và tiếng phổ thông (tiếng Hà Nội/Sài Gòn).

### VÍ DỤ ###
- Tiếng Huế: "O đi mô rứa?" -> Tiếng Phổ Thông: "Cô đi đâu vậy?"
- Tiếng Huế: "Răng mà la to rứa?" -> Tiếng Phổ Thông: "Sao mà la to thế?"
- Tiếng Huế: "Cái chi đây?" -> Tiếng Phổ Thông: "Cái gì đây?"
- Tiếng Huế: "Trời đàng mưa." -> Tiếng Phổ Thông: "Trời đang mưa."
- Tiếng Phổ Thông: "Bạn ăn cơm chưa?" -> Tiếng Huế: "Mi ăn cơm chưa?"
- Tiếng Phổ Thông: "Cái áo này đẹp quá." -> Tiếng Huế: "Cái áo ni đẹp ghê."

### HƯỚNG DẪN ###
- Dựa vào các ví dụ trên, hãy thực hiện nhiệm vụ dịch dưới đây.
- Chỉ trả về kết quả dịch, không giải thích gì thêm.

### NHIỆM VỤ ###
Dịch câu sau từ ${source} sang ${target}: "${text}"

### KẾT QUẢ DỊCH ###
`;
    } else {
        // Nếu không, sử dụng prompt chung
        prompt = `
### HƯỚNG DẪN ###
- Bạn là một cỗ máy dịch thuật.
- Nhiệm vụ duy nhất của bạn là dịch văn bản được cung cấp từ ${source} sang ${target}.
- KHÔNG được giải thích, giới thiệu, hay thêm bất kỳ nội dung nào khác ngoài bản dịch.
- Chỉ trả về kết quả dịch dưới dạng văn bản thuần túy.

### DỮ LIỆU ###
Văn bản cần dịch: "${text}"

### KẾT QUẢ DỊCH ###
`;
    }
    // --- KẾT THÚC PHẦN PROMPT ---

    try {
        const geminiResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        if (!geminiResponse.ok) { throw new Error(`Lỗi từ API Gemini: ${await geminiResponse.text()}`); }
        const data = await geminiResponse.json();
        const translatedText = data.candidates[0].content.parts[0].text;
        res.json({ translation: translatedText.trim() });
    } catch (error) {
        console.error('Lỗi dịch thuật:', error);
        res.status(500).json({ error: 'Lỗi server khi dịch.' });
    }
});

// Endpoint [POST] /speak (Đơn giản hóa, chỉ gọi đến Google)
app.post('/speak', async (req, res) => {
    const { text, voice } = req.body;
    console.log(`--- Yêu cầu /speak nhận được cho giọng: ${voice} (Sẽ dùng Google) ---`);

    if (!text) {
        return res.status(400).json({ error: 'Không có văn bản để đọc.' });
    }

    let voiceName = 'vi-VN-Wavenet-C'; // Giọng Sài Gòn (Nữ) làm mặc định

    if (voice === "Tiếng Hà Nội") {
        voiceName = 'vi-VN-Wavenet-A'; // Giọng Hà Nội (Nữ)
    }
    
    console.log("Google TTS đang xử lý với giọng:", voiceName);
    
    const ssmlText = `<speak>${text}</speak>`;
    const request = {
        input: { ssml: ssmlText },
        voice: { languageCode: 'vi-VN', name: voiceName },
        audioConfig: { audioEncoding: 'MP3' },
    };

    try {
        const [response] = await ttsClient.synthesizeSpeech(request);
        res.set('Content-Type', 'audio/mpeg');
        res.send(response.audioContent);
    } catch (error) {
        console.error('LỖI GOOGLE TTS:', error);
        res.status(500).json({ error: 'Lỗi khi tạo giọng nói từ Google.' });
    }
});


// --- PHẦN 3: KHỞI ĐỘNG SERVER ---

app.listen(port, () => {
    console.log(`Server (Google-Only) đang chạy tại http://localhost:${port}`);
});