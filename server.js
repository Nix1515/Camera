import express from 'express';
import multer from 'multer';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10 MB limit
});

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Serve index.html and static files from the current folder
app.use(express.static('.'));

const PROMPTS = {
  photo:
    'Enhance and restore this photograph into crisp, clear, high-resolution 4K quality. Remove blur, noise, and low-camera artifacts while preserving the exact subjects, faces, colors, and composition.',
  portrait:
    'Enhance and restore this portrait photograph into crisp, clear, high-resolution 4K quality. Remove blur, noise, and low-camera artifacts, keep the subject and facial details sharp, and apply natural, professional DSLR portrait bokeh blur to the background while preserving identity, skin tones, and framing.'
};

app.post('/api/enhance', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded.' });
    }

    const mode = req.body?.mode === 'portrait' ? 'portrait' : 'photo';
    const promptText = PROMPTS[mode];
    const base64Input = req.file.buffer.toString('base64');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText },
            {
              inlineData: {
                mimeType: req.file.mimetype || 'image/webp',
                data: base64Input
              }
            }
          ]
        }
      ],
      config: {
        responseModalities: ['IMAGE']
      }
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p) => p.inlineData?.data);

    if (!imagePart) {
      return res.status(502).json({ error: 'Gemini did not return an enhanced image.' });
    }

    res.json({
      mode,
      mimeType: imagePart.inlineData.mimeType || 'image/png',
      imageBase64: imagePart.inlineData.data
    });
  } catch (err) {
    console.error('Enhance error:', err);
    res.status(500).json({ error: err.message || 'Server error during enhancement.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
