---
title: "Pogoda — Łódź i Polska"
description: "Aktualna pogoda i prognoza dla Łodzi i wybranych miast w Polsce. Dane z otwartego serwisu meteorologicznego."
format: html
---

<div class="weather-box">
  <h2>Aktualna pogoda</h2>
  <p class="weather-note">Dane pobierane na żywo z <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>. Odśwież stronę, aby zaktualizować.</p>
  <div id="weather-grid" class="weather-grid">Ładowanie danych pogodowych…</div>
</div>

<script>
(function () {
  const cities = [
    { name: "Łódź", lat: 51.7592, lon: 19.4560 },
    { name: "Warszawa", lat: 52.2297, lon: 21.0122 },
    { name: "Kraków", lat: 50.0647, lon: 19.9450 },
    { name: "Gdańsk", lat: 54.3520, lon: 18.6466 },
    { name: "Wrocław", lat: 51.1079, lon: 17.0385 }
  ];

  const codeMap = {
    0: "Bezchmurnie", 1: "Głównie bezchmurnie", 2: "Częściowe zachmurzenie", 3: "Zachmurzenie całkowite",
    45: "Mgła", 48: "Mgła z osadem", 51: "Mżawka słaba", 53: "Mżawka umiarkowana", 55: "Mżawka gęsta",
    61: "Deszcz słaby", 63: "Deszcz umiarkowany", 65: "Deszcz silny", 71: "Śnieg słaby", 73: "Śnieg umiarkowany",
    75: "Śnieg silny", 80: "Przelotne opady", 81: "Przelotne opady umiarkowane", 82: "Przelotne opady silne",
    95: "Burza", 96: "Burza z gradem", 99: "Burza z silnym gradem"
  };

  function card(c, data) {
    const cur = data.current;
    const desc = codeMap[cur.weather_code] || "—";
    const t = Math.round(cur.temperature_2m);
    const feels = Math.round(cur.apparent_temperature);
    const wind = Math.round(cur.wind_speed_10m);
    const hum = cur.relative_humidity_2m;
    return `<article class="weather-card">
      <h3>${c.name}</h3>
      <div class="weather-temp">${t}°C</div>
      <div class="weather-desc">${desc}</div>
      <ul class="weather-meta">
        <li>Odczuwalna: ${feels}°C</li>
        <li>Wiatr: ${wind} km/h</li>
        <li>Wilgotność: ${hum}%</li>
      </ul>
    </article>`;
  }

  const grid = document.getElementById("weather-grid");
  Promise.all(cities.map(c =>
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&timezone=Europe/Warsaw`)
      .then(r => r.json()).then(d => card(c, d))
  )).then(cards => {
    grid.innerHTML = cards.join("");
  }).catch(() => {
    grid.innerHTML = "<p>Nie udało się pobrać danych pogodowych. Spróbuj ponownie za chwilę.</p>";
  });
})();
</script>

<p class="weather-note">Pełne prognozy i ostrzeżenia IMGW znajdziesz na <a href="https://meteo.imgw.pl" target="_blank" rel="noopener">meteo.imgw.pl</a> oraz <a href="https://www.meteo.pl" target="_blank" rel="noopener">meteo.pl</a>.</p>
