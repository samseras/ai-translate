const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const port = 9527;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

const SOURCE_LANG = 'en';

// Helper: Wrapper for translate API to support dynamic import
async function translateText(text, options) {
    try {
        const { translate } = await import('google-translate-api-x');
        return await translate(text, options);
    } catch (e) {
        console.error("Translation API error:", e);
        throw e;
    }
}

// Helper: Recursively translate an object
async function translateObject(obj, targetLang) {
  if (typeof obj === 'string') {
    try {
      if (!obj.trim()) return obj;

      // Protect variables like {name} -> [V0]
      const placeholders = [];
      const protectedText = obj.replace(/\{[^}]+\}/g, (match) => {
        placeholders.push(match);
        return `[V${placeholders.length - 1}]`;
      });

      // translate
      const res = await translateText(protectedText, {
        from: SOURCE_LANG,
        to: targetLang,
      });
      let translatedText = res.text;

      // Restore variables
      placeholders.forEach((original, index) => {
        if (translatedText.includes(`[V${index}]`)) {
          translatedText = translatedText.replace(`[V${index}]`, original);
          return;
        }
        const looseRegex = new RegExp(`\\[\\s*v\\s*${index}\\s*\\]`, 'gi');
        if (looseRegex.test(translatedText)) {
          translatedText = translatedText.replace(looseRegex, original);
        }
      });

      return translatedText;
    } catch (e) {
      console.error(`Error translating text: "${obj}". Using original text.`, e);
      return obj;
    }
  } else if (Array.isArray(obj)) {
    const newArray = [];
    for (const item of obj) {
      newArray.push(await translateObject(item, targetLang));
    }
    return newArray;
  } else if (typeof obj === 'object' && obj !== null) {
    const newObj = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        // Skip specific keys that shouldn't be translated
        if (
          key === 'path' ||
          key === 'videoUrl' ||
          key === 'image' ||
          key === 'poster' ||
          key === 'btnUrl' ||
          key === 'pagePath' ||
          key === 'id' ||
          key === 'pageImageUrl'
        ) {
          newObj[key] = obj[key];
        } else {
          newObj[key] = await translateObject(obj[key], targetLang);
        }
      }
    }
    return newObj;
  }
  return obj;
}

app.post('/translate', async (req, res) => {
  try {
    const { data, targets } = req.body;
    
    if (!data || !data.en) {
        return res.status(400).json({ error: 'Input data must contain "en" key.' });
    }

    const sourceData = data.en;
    const result = { ...data }; // Start with original data (zh, en)

    for (const targetLang of targets) {
        console.log(`Translating to ${targetLang}...`);
        try {
            const translated = await translateObject(sourceData, targetLang);
            result[targetLang] = translated;
        } catch (err) {
            console.error(`Failed to translate to ${targetLang}`, err);
            // We might want to return partial results or error?
            // For now, let's just skip or return empty object for failed lang
            result[targetLang] = {}; 
        }
    }

    res.json(result);

  } catch (error) {
    console.error('Translation error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.listen(port, () => {
  console.log(`Translation server running at http://localhost:${port}`);
});
