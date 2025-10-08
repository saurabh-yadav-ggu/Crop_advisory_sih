document.addEventListener('DOMContentLoaded', () => {
  const soilForm = document.getElementById('soilProfileForm');
  const soilResult = document.getElementById('soilProfileResult');
  const fertForm = document.getElementById('fertForm');
  const fertResult = document.getElementById('fertResult');

  function serialize(form) {
    const data = {};
    new FormData(form).forEach((v, k) => {
      if (v !== '') data[k] = v;
    });
    return data;
  }

  function showResult(el, payload) {
    try {
      el.textContent = JSON.stringify(payload, null, 2);
    } catch (e) {
      el.textContent = String(payload);
    }
  }

  async function postJSON(url, data) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      let msg = await res.text().catch(() => '');
      throw new Error(msg || `Request failed: ${res.status}`);
    }
    return res.json();
  }

  if (soilForm && soilResult) {
    soilForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      soilResult.textContent = 'Generating soil profile...';
      const payload = serialize(soilForm);
      try {
        // Ensure soil_type present (default loam if not filled)
        if (!payload.soil_type) payload.soil_type = 'loam';
        const data = await postJSON('/api/soil/profile', payload);
        showResult(soilResult, data);
      } catch (err) {
        showResult(soilResult, { error: err.message || 'Failed to generate profile' });
      }
    });
  }

  if (fertForm && fertResult) {
    fertForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      fertResult.textContent = 'Calculating recommendation...';
      const payload = serialize(fertForm);
      try {
        // API expects crop_type and soil_type
        if (!payload.crop_type) throw new Error('Crop Type is required');
        if (!payload.soil_type) payload.soil_type = 'loam';
        // Parse nutrient_deficiencies into array
        if (payload.nutrient_deficiencies) {
          payload.nutrient_deficiencies = payload.nutrient_deficiencies
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        }
        const data = await postJSON('/api/soil/recommend', payload);
        showResult(fertResult, data);
      } catch (err) {
        showResult(fertResult, { error: err.message || 'Failed to get recommendation' });
      }
    });
  }
});
