<template>
  <div class="container">
    <h1>AI Translate Tool</h1>
    <div class="input-section">
      <label>Input Data (JSON or JS Object):</label>
      <div class="editor-container">
        <codemirror
          v-model="inputJson"
          placeholder="Paste your data here, e.g.:
{
  zh: { 'hello': '你好' },
  en: { 'hello': 'Hello' }
}"
          :style="{ height: '600px' }"
          :autofocus="true"
          :indent-with-tab="true"
          :tab-size="2"
          :extensions="extensions"
        />
      </div>
    </div>

    <div class="controls">
      <button @click="startTranslation" :disabled="loading">
        {{ loading ? 'Translating...' : 'Start Translation' }}
      </button>
      <button @click="downloadJs" :disabled="!resultJson" class="secondary">
        Export to JS
      </button>
      <span v-if="loading && currentTranslationLang" class="status-text">
        {{ currentTranslationLang }}
      </span>
    </div>

    <div v-if="error" class="error">
      {{ error }}
    </div>

    <div class="output-section" v-if="resultJson">
      <label>Result:</label>
      <div class="editor-container">
        <codemirror
          v-model="resultJsonString"
          :style="{ height: '600px' }"
          :extensions="extensions"
          :disabled="true" 
          :editable="false"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { Codemirror } from 'vue-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';

const inputJson = ref('');
const resultJson = ref(null);
const loading = ref(false);
const error = ref(null);
const currentTranslationLang = ref('');

const extensions = [javascript(), oneDark];

const TARGET_LANGS = ['es', 'fr', 'pt', 'ja', 'ko', 'ar'];

const LANG_NAMES = {
  'es': '西班牙语',
  'fr': '法语',
  'pt': '葡萄牙语',
  'ja': '日语',
  'ko': '韩语',
  'ar': '阿拉伯语'
};

const resultJsonString = computed(() => {
  if (!resultJson.value) return '';
  // Return as JS object string for readability in the editor
  // but formatted nicely
  return JSON.stringify(resultJson.value, null, 2);
});

async function startTranslation() {
  error.value = null;
  resultJson.value = null;

  const inputContent = inputJson.value.trim();

  if (!inputContent) {
    error.value = "Please enter content.";
    return;
  }

  let parsedInput;
  try {
    // Try parsing as strict JSON first
    parsedInput = JSON.parse(inputContent);
  } catch (e) {
    try {
      // If JSON fails, try parsing as a JavaScript Object (eval-like)
      // We wrap it in parentheses to ensure it's treated as an expression, 
      // but only if it starts with {
      let codeToRun = inputContent;
      
      // If it looks like "data: { ... }", wrap it in braces to make it an object
      if (/^\s*data\s*:\s*\{/.test(codeToRun) && !codeToRun.trim().startsWith('{')) {
          codeToRun = `{ ${codeToRun} }`;
      }
      
      // Use new Function to safely evaluate the expression
      // We return the expression
      const func = new Function(`return ${codeToRun}`);
      parsedInput = func();
    } catch (jsError) {
      console.error(jsError);
      error.value = "Invalid format. Please ensure valid JSON or JavaScript Object syntax.";
      return;
    }
  }

  // Check structure
  let dataToTranslate = parsedInput;
  
  // Support { data: { en: ... } } or just { en: ... }
  if (parsedInput.data && parsedInput.data.en) {
      dataToTranslate = parsedInput.data;
  }

  if (!dataToTranslate.en) {
    error.value = 'Input must contain an "en" property as source (e.g., { en: {...}, zh: {...} }).';
    return;
  }

  loading.value = true;
  currentTranslationLang.value = '';

  // Initialize result with original data
  // We need a deep copy to avoid modifying the input if it's reused
  resultJson.value = JSON.parse(JSON.stringify(dataToTranslate));

  try {
    for (const targetLang of TARGET_LANGS) {
      const langName = LANG_NAMES[targetLang] || targetLang;
      currentTranslationLang.value = `正在翻译 ${langName}，请稍等，切勿刷新界面...`;
      
      const response = await fetch('http://172.30.110.107:9527/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          data: dataToTranslate,
          targets: [targetLang]
        }),
      });

    if (!response.ok) {
      throw new Error(`Server error (${targetLang}): ${response.statusText}`);
    }

    const data = await response.json();
    
    // Merge result for this language into the main result
    // The API returns the full object with the new language key
    if (data[targetLang]) {
      resultJson.value[targetLang] = data[targetLang];
    }
  }
  
  // All translations done
  currentTranslationLang.value = '翻译完成！';
  loading.value = false;
  setTimeout(() => {
    currentTranslationLang.value = '';
  }, 3000);

  } catch (err) {
    error.value = err.message;
    loading.value = false;
  }
}

function downloadJs() {
  if (!resultJson.value) return;

  const jsonStr = JSON.stringify(resultJson.value, null, 2);
  const jsContent = `export default ${jsonStr};`;
  
  const blob = new Blob([jsContent], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = 'translated-data.js';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
</script>

<style scoped>
.container {
  max-width: 1000px; /* Wider for code editor */
  margin: 0 auto;
  padding: 20px;
}

.input-section, .output-section {
  margin-bottom: 20px;
}

.editor-container {
  border: 1px solid #ccc;
  border-radius: 4px;
  overflow: hidden; /* For rounded corners with codemirror */
}

.controls {
  margin-bottom: 20px;
  display: flex;
  gap: 10px;
  align-items: center;
}

.status-text {
  font-weight: bold;
  color: #333;
  margin-left: 10px;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { opacity: 0.6; }
  50% { opacity: 1; }
  100% { opacity: 0.6; }
}

button {
  padding: 10px 20px;
  background-color: #4CAF50;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 16px;
}

button:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

button.secondary {
  background-color: #008CBA;
}

.error {
  color: red;
  margin-bottom: 10px;
  padding: 10px;
  background-color: #ffeeee;
  border: 1px solid red;
  border-radius: 4px;
}

label {
  display: block;
  margin-bottom: 8px;
  font-weight: bold;
}
</style>
