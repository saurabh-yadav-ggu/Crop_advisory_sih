document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('wxForm');
  const icon = document.getElementById('wxIcon');
  const temp = document.getElementById('wxTemp');
  const unitEl = document.getElementById('wxUnit');
  const cond = document.getElementById('wxCond');
  const feels = document.getElementById('wxFeels');
  const hum = document.getElementById('wxHum');
  const wind = document.getElementById('wxWind');
  const forecastWrap = document.getElementById('wxForecast');

  function iconClass(name){
    return `fa-solid ${name}`;
  }

  async function postJSON(url, data) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      forecastWrap.innerHTML = '';
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      try{
        const data = await postJSON('/api/weather', payload);
        const u = data.unit === 'imperial' ? '°F' : '°C';
        temp.textContent = data.current.temp;
        unitEl.textContent = u;
        cond.textContent = data.current.condition;
        feels.textContent = data.current.feels_like + ' ' + u;
        hum.textContent = data.current.humidity + '%';
        wind.textContent = data.current.wind_kph + ' km/h';
        icon.className = iconClass(data.current.icon);
        if (Array.isArray(data.forecast)){
          for (const d of data.forecast){
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
              <div class="ico"><i class="${iconClass(d.icon)}"></i></div>
              <div class="day">${d.day}</div>
              <div class="temp">High ${d.high} / Low ${d.low} ${u}</div>
              <div class="temp">Rain ${d.chance_rain}%</div>
            `;
            forecastWrap.appendChild(card);
          }
        }
      }catch(err){
        alert(err.message || 'Failed to fetch weather');
      }
    });
  }

  // Auto submit once on load for default location
  if (form) form.dispatchEvent(new Event('submit'));
});
