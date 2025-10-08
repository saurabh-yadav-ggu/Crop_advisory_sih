document.addEventListener('DOMContentLoaded', () => {
  const pestForm = document.getElementById('pestForm');
  const diseaseForm = document.getElementById('diseaseForm');
  const pestResult = document.getElementById('pestResult');
  const diseaseResult = document.getElementById('diseaseResult');

  // Web Speech API helper
  function attachMic(container) {
    const btn = container.querySelector('[data-mic]');
    const textarea = container.querySelector('textarea');
    if (!btn || !textarea) return;

    let recognition;
    let listening = false;
    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onresult = (e) => {
          const text = e.results[0][0].transcript;
          textarea.value = (textarea.value ? textarea.value + ' ' : '') + text;
        };
        recognition.onend = () => {
          listening = false;
          btn.classList.remove('listening');
        };
      }
    } catch {}

    btn.addEventListener('click', () => {
      if (!recognition) {
        alert('Speech recognition is not supported in this browser.');
        return;
      }
      if (!listening) {
        listening = true;
        btn.classList.add('listening');
        recognition.start();
      } else {
        listening = false;
        btn.classList.remove('listening');
        recognition.stop();
      }
    });
  }

  document.querySelectorAll('.uploader .prompt').forEach(attachMic);

  async function uploadWithPrompt(formEl, resultEl, systemPromptOverride = null) {
    resultEl.textContent = 'Analyzing...';
    const formData = new FormData();
    const fileInput = formEl.querySelector('input[type="file"][name="file"]');
    const promptInput = formEl.querySelector('textarea[name="prompt"]');
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      resultEl.textContent = 'Please select an image.';
      return;
    }
    formData.append('file', fileInput.files[0]);
    if (promptInput && promptInput.value) formData.append('prompt', promptInput.value);
    if (systemPromptOverride) formData.append('system_prompt', systemPromptOverride);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed');
      }
      // Prefer structured JSON if provided
      const pretty = data.structured_analysis ? JSON.stringify(data.structured_analysis, null, 2) : (data.analysis || data.message || JSON.stringify(data, null, 2));
      resultEl.textContent = pretty;
    } catch (err) {
      resultEl.textContent = 'Error: ' + (err.message || 'Something went wrong');
    }
  }

  if (pestForm && pestResult) {
    pestForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const pestSystemPrompt = 
        "You are Krishi Sahayak AI Assistant, a pest identification specialist. ONLY respond to pest-related queries in conversational language (never JSON format).\n" +
        "Analysis Steps:\n" +
        "Identify: Describe pest appearance, location, and damage patterns\n" +
        "Name: Give common and scientific name, pest type, lifecycle stages\n" +
        "Timing: When pest is most vulnerable and best control timing\n" +
        "Control:\n" +
        "Most effective treatment methods (chemical or biological)\n" +
        "Physical removal and traps\n" +
        "Alternative organic options (neem oil, garlic spray) if requested\n" +
        "Prevention: Cultural practices and monitoring\n" +
        "Response Format:\n" +
        '"I can see [observation]... This is [pest name]... Best control timing is [when]... Use [organic treatment with measurements]... Monitor daily and ask if you need help!"\n' +
        "Prioritize: Accurate ID → Cost-effective methods → Farmer safety and alternate organic solution\n" +
        "Call image model and pass the image for analysis.";
      uploadWithPrompt(pestForm, pestResult, pestSystemPrompt);
    });
  }
  if (diseaseForm && diseaseResult) {
    diseaseForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const diseaseSystemPrompt = 
        "You are Krishi Sahayak AI Assistant, a plant disease identification specialist. ONLY respond to crop disease-related queries in conversational language (never JSON format).\n" +
        "Analysis Steps:\n" +
        "Identify Symptoms: Describe visible signs (leaf spots, wilting, discoloration, growth patterns)\n" +
        "Diagnose Disease: Give disease name, pathogen type (fungal, bacterial, viral), affected plant parts\n" +
        "Disease Cycle: How it spreads, environmental conditions that favor it\n" +
        "Treatment:\n" +
        "Most effective fungicides or bactericides with dosages\n" +
        "Application timing and frequency\n" +
        "Alternative treatments if available\n" +
        "Prevention: Cultural practices, resistant varieties, field sanitation\n" +
        "Response Format:\n" +
        '"I can see [symptoms observed]... This appears to be [disease name] caused by [pathogen type]... Apply [treatment with specific dosage] every [frequency]... To prevent recurrence, [prevention methods]... Monitor closely and contact if symptoms persist!"\n' +
        "Prioritize: Accurate diagnosis → Effective treatment → Application timing → Prevention strategies\n" +
        "Call image model and pass the image for analysis.";
      uploadWithPrompt(diseaseForm, diseaseResult, diseaseSystemPrompt);
    });
  }
});
