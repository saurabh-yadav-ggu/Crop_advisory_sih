document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('priceForm');
  const result = document.getElementById('priceResult');
  const tbody = document.querySelector('#priceTable tbody');
  const sumCrop = document.getElementById('sumCrop');
  const sumLocation = document.getElementById('sumLocation');
  const sumLatest = document.getElementById('sumLatest');
  const sumUnit = document.getElementById('sumUnit');

  function serialize(form) {
    const data = {};
    new FormData(form).forEach((v,k)=>{ if (v !== '') data[k]=v; });
    return data;
  }

  async function postJSON(url, data) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      tbody.innerHTML = '';
      sumCrop.textContent = '—';
      sumLocation.textContent = '—';
      sumLatest.textContent = '—';
      sumUnit.textContent = '—';
      result.classList.add('loading');
      try {
        const payload = serialize(form);
        const data = await postJSON('/api/market/prices', payload);
        sumCrop.textContent = data.crop_name || '—';
        sumLocation.textContent = data.location || '—';
        sumLatest.textContent = data.latest_price != null ? data.latest_price : '—';
        sumUnit.textContent = data.unit || '—';
        if (Array.isArray(data.series)) {
          for (const row of data.series) {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${row.date}</td><td>${row.price}</td>`;
            tbody.appendChild(tr);
          }
        }
      } catch (err) {
        alert(err.message || 'Failed to fetch prices');
      } finally {
        result.classList.remove('loading');
      }
    });
  }
});
