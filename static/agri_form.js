document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('agriForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const fieldSize = (fd.get('field_size') || '').toString().trim();
    const location = (fd.get('location') || '').toString().trim();
    const soilType = (fd.get('soil_type') || '').toString().trim();
    const water = (fd.get('water_sources') || '').toString().trim();
    const season = (fd.get('season') || '').toString().trim();
    const farming = (fd.get('farming_type') || '').toString().trim();
    const irrigation = (fd.get('irrigation') || '').toString().trim();

    // Build a focused system prompt from the provided data
    const systemPrompt = [
      'You are Krishi Sahayak AI Assistant. Personalize all advice using the following farm details provided by the user.',
      'Farm Profile:',
      `- Field size (acres): ${fieldSize || 'not specified'}`,
      `- Location: ${location || 'not specified'}`,
      `- Soil type: ${soilType || 'not specified'}`,
      `- Primary water source: ${water || 'not specified'}`,
      `- Season: ${season || 'not specified'}`,
      `- Farming type: ${farming || 'not specified'}`,
      `- Irrigation frequency: ${irrigation || 'not specified'}`,
      '',
      'When answering questions in chat:',
      '- Tailor nutrient, irrigation, and pest/disease recommendations to this profile.',
      '- Prefer cost-effective and farmer-safe practices, offering organic options where possible.',
      '- Provide quantities, timings, and step-by-step actions clearly in conversational language.',
    ].join('\n');

    const url = new URL(window.location.origin + '/chat');
    url.searchParams.set('system_prompt', systemPrompt);
    // If a language cookie is present, it will be picked up by the chat endpoint automatically.
    window.location.href = url.toString();
  });
});
