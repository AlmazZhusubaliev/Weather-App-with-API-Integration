const API_KEY = "6ecc34e13c2a30149df4d8f97ddb35b6";
const BASE_URL = "https://api.openweathermap.org/data/2.5";

let savedCities = JSON.parse(localStorage.getItem("aba_cities")) || [
  { name: "Бишкек", starred: true },
  { name: "Алматы", starred: false },
  { name: "Ташкент", starred: false }
];

let activeCityName = "Бишкек";

document.addEventListener("DOMContentLoaded", () => {
  loadCityWeather(activeCityName);
  renderComparisonList();
  setupEventListeners();
});

function setupEventListeners() {
  const searchForm = document.getElementById("search-form");
  const cityInput = document.getElementById("city-input");

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = cityInput.value.trim();
    if (query) {
      loadCityWeather(query);
      cityInput.value = "";
    }
  });

  document.getElementById("fav-btn-desktop").addEventListener("click", () => toggleFavorite(activeCityName));
  document.getElementById("fav-btn-mobile").addEventListener("click", () => toggleFavorite(activeCityName));

  const modal = document.getElementById("compare-modal");
  document.getElementById("add-compare-top").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("add-compare-bottom").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("close-modal").addEventListener("click", () => modal.classList.remove("open"));

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  document.getElementById("modal-city-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("modal-city-input");
    const newCity = input.value.trim();
    if (!newCity) return;

    const check = await fetchWeatherData(newCity);
    if (check) {
      const exists = savedCities.some(c => c.name.toLowerCase() === check.name.toLowerCase());
      if (!exists) {
        savedCities.push({ name: check.name, starred: false });
        saveCitiesToStorage();
        renderComparisonList();
      }
      input.value = "";
      modal.classList.remove("open");
    } else {
      alert("Город не найден. Проверьте правильность названия.");
    }
  });
}

async function fetchWeatherData(city) {
  try {
    const res = await fetch(`${BASE_URL}/weather?q=${encodeURIComponent(city)}&units=metric&lang=ru&appid=${API_KEY}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error("Ошибка загрузки погоды:", err);
    return null;
  }
}

async function fetchForecastData(city) {
  try {
    const res = await fetch(`${BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=metric&lang=ru&appid=${API_KEY}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error("Ошибка загрузки прогноза:", err);
    return null;
  }
}

async function loadCityWeather(city) {
  const weather = await fetchWeatherData(city);
  if (!weather) {
    alert("Не удалось найти город: " + city);
    return;
  }

  const forecast = await fetchForecastData(weather.name);
  activeCityName = weather.name;

  updateMainWeatherUI(weather, forecast);
  updateOutfitAdvice(weather, forecast);
  if (forecast) {
    updateHourlyUI(forecast);
    updateFiveDayUI(forecast);
  }
  updateFavButtonsState();
  renderComparisonList();
}

function updateMainWeatherUI(w, forecast) {
  const temp = Math.round(w.main.temp);
  const feels = Math.round(w.main.feels_like);
  const tempMax = Math.round(w.main.temp_max);
  const tempMin = Math.round(w.main.temp_min);
  const desc = capitalize(w.weather[0].description);
  const windSpeed = Math.round(w.wind.speed);
  const windDir = getWindDirection(w.wind.deg);
  const precipChance = forecast && forecast.list[0] ? Math.round((forecast.list[0].pop || 0) * 100) : 5;

  document.getElementById("city-title").textContent = w.name;
  document.getElementById("hero-city-upper").textContent = `СЕЙЧАС В ${w.name.toUpperCase()}`;

  const localTimeObj = getCityLocalTime(w.timezone);
  const countryName = getCountryName(w.sys.country);
  document.getElementById("city-date").textContent = `${countryName} • ${localTimeObj.dateFormatted}`;
  document.getElementById("city-time").textContent = `${localTimeObj.timeFormatted} • ${localTimeObj.utcFormatted}`;

  document.getElementById("current-temp").textContent = formatTemp(temp);
  document.getElementById("current-desc").textContent = desc;
  document.getElementById("current-feels").textContent = `Ощущается как ${formatTemp(feels)} • ${formatTemp(tempMax)} / ${formatTemp(tempMin)}`;
  document.getElementById("current-wind").textContent = `${windSpeed} м/с, ${windDir}`;
  document.getElementById("current-humidity").textContent = `${w.main.humidity}%`;
  document.getElementById("current-precip").textContent = `${precipChance}%`;

  document.getElementById("hero-badge").textContent = temp >= 18 && precipChance < 40
    ? "Хороший день для прогулки"
    : precipChance >= 40 ? "Возможны осадки" : "Одевайтесь потеплее";

  document.getElementById("hero-icon").innerHTML = getWeatherSVG(w.weather[0].main, 96);
}

function updateHourlyUI(forecast) {
  const nextItems = forecast.list.slice(0, 5);
  let html = "";

  nextItems.forEach((item, index) => {
    const timeLabel = index === 0 ? "Сейчас" : item.dt_txt.slice(11, 16);
    const temp = formatTemp(Math.round(item.main.temp));
    const iconSvg = getWeatherSVG(item.weather[0].main, 24);

    html += `
      <div class="hour-item ${index === 0 ? "active" : ""}">
        <span>${timeLabel}</span>
        ${iconSvg}
        <strong>${temp}</strong>
      </div>
    `;
  });

  document.getElementById("hourly-list-desktop").innerHTML = html;
  document.getElementById("hourly-list-mobile").innerHTML = html;
}

function updateFiveDayUI(forecast) {
  const dailyMap = {};

  forecast.list.forEach(item => {
    const dateKey = item.dt_txt.split(" ")[0];
    if (!dailyMap[dateKey]) {
      dailyMap[dateKey] = {
        date: new Date(item.dt * 1000),
        temps: [],
        pops: [],
        main: item.weather[0].main
      };
    }
    dailyMap[dateKey].temps.push(item.main.temp);
    dailyMap[dateKey].pops.push(item.pop || 0);
    if (item.dt_txt.includes("12:00:00")) {
      dailyMap[dateKey].main = item.weather[0].main;
    }
  });

  const days = Object.values(dailyMap).slice(0, 5);
  const weekDays = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  const months = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

  if (days.length > 0) {
    const first = days[0].date;
    const last = days[days.length - 1].date;
    document.getElementById("forecast-range").textContent = `${first.getDate()}–${last.getDate()} ${months[last.getMonth()]}`;
  }

  let html = "";
  days.forEach((d, idx) => {
    const dayTitle = idx === 0 ? "Сегодня" : weekDays[d.date.getDay()];
    const dateSub = `${d.date.getDate()} ${months[d.date.getMonth()]}`;
    const maxT = Math.round(Math.max(...d.temps));
    const minT = Math.round(Math.min(...d.temps));
    const maxPop = Math.round(Math.max(...d.pops) * 100);
    const barWidth = Math.min(100, Math.max(25, (maxT + 10) * 2.2));
    const isCool = maxPop > 45 || maxT < 15;

    html += `
      <div class="forecast-row">
        <div class="f-day">
          <strong>${dayTitle}</strong>
          <span>${dateSub}</span>
        </div>
        <div class="f-mid">
          ${getWeatherSVG(d.main, 22)}
          <span class="f-precip">${maxPop}%</span>
          <div class="f-bar-wrap">
            <div class="f-bar-fill ${isCool ? "cool" : ""}" style="width: ${barWidth}%"></div>
          </div>
        </div>
        <div class="f-temps">
          <strong>${formatTemp(maxT)}</strong>
          <span>${formatTemp(minT)}</span>
        </div>
      </div>
    `;
  });

  document.getElementById("forecast-list").innerHTML = html;
}

function updateOutfitAdvice(w, forecast) {
  const temp = Math.round(w.main.temp);
  const isRain = w.weather[0].main.toLowerCase().includes("rain");
  const eveningTemp = forecast && forecast.list[2] ? Math.round(forecast.list[2].main.temp) : temp - 5;

  let headline = "Лёгкий слой — и вы готовы";
  let sub = "Для прогулки по городу";
  let items = ["✓ Футболка и лёгкие брюки", "✓ Удобные кроссовки", "👓 Солнцезащитные очки • SPF 30+"];

  if (temp <= 0) {
    headline = "Утепляйтесь по максимуму";
    sub = "На улице морозно";
    items = ["✓ Тёплый пуховик и термобельё", "✓ Шапка, шарф и перчатки", "🥾 Зимняя непромокаемая обувь"];
  } else if (temp <= 12) {
    headline = "Время для куртки или пальто";
    sub = "Свежая прохладная погода";
    items = ["✓ Демисезонная куртка или тренч", "✓ Свитер или плотное худи", "👟 Закрытые ботинки или кроссовки"];
  } else if (temp <= 20) {
    headline = "Комфортно в лёгкой кофте";
    sub = "Идеально для долгих прогулок";
    items = ["✓ Лонгслив, рубашка или ветровка", "✓ Джинсы или чиносы", "👟 Удобные кеды или кроссовки"];
  }

  if (isRain) {
    items.push("☂️ Обязательно возьмите зонт");
  }

  document.getElementById("outfit-headline").textContent = headline;
  document.getElementById("outfit-temp-title").textContent = `Комфортно при ${formatTemp(temp)}`;
  document.getElementById("outfit-temp-sub").textContent = sub;
  document.getElementById("outfit-list").innerHTML = items.map(i => `<li>${i}</li>`).join("");

  document.getElementById("evening-title").textContent = temp > 15 ? "На вечер возьмите рубашку" : "Вечером станет холоднее";
  document.getElementById("evening-sub").textContent = `После 20:00 температура опустится до ${formatTemp(eveningTemp)}`;
}

async function renderComparisonList() {
  const listEl = document.getElementById("compare-list");
  const starredCount = savedCities.filter(c => c.starred).length;
  document.getElementById("fav-count-label").textContent = `Ваши избранные • ${savedCities.length} города (в избранном: ${starredCount})`;

  let html = "";
  for (const cityObj of savedCities) {
    const data = await fetchWeatherData(cityObj.name);
    if (!data) continue;

    const temp = formatTemp(Math.round(data.main.temp));
    const wind = `${Math.round(data.wind.speed)} м/с`;
    const clouds = `${data.clouds.all}%`;
    const local = getCityLocalTime(data.timezone);
    const isActive = data.name.toLowerCase() === activeCityName.toLowerCase();

    html += `
      <div class="compare-item ${isActive ? "active-city" : ""}" onclick="loadCityWeather('${data.name}')">
        <div class="compare-city-left">
          <button class="compare-star ${cityObj.starred ? "starred" : ""}" onclick="event.stopPropagation(); toggleFavorite('${data.name}')" title="Избранное">★</button>
          <div class="compare-city-info">
            <strong>${data.name}</strong>
            <span>${local.timeFormatted} • ${local.utcFormatted}</span>
          </div>
        </div>
        <div class="compare-city-right">
          <div class="compare-temp-box">
            ${getWeatherSVG(data.weather[0].main, 22)}
            <span>${temp}</span>
          </div>
          <span class="compare-extra desktop-only">${wind}</span>
          <span class="compare-extra desktop-only">${clouds}</span>
        </div>
      </div>
    `;
  }

  listEl.innerHTML = html;
}

function toggleFavorite(cityName) {
  const index = savedCities.findIndex(c => c.name.toLowerCase() === cityName.toLowerCase());
  if (index !== -1) {
    savedCities[index].starred = !savedCities[index].starred;
  } else {
    savedCities.unshift({ name: cityName, starred: true });
  }
  saveCitiesToStorage();
  updateFavButtonsState();
  renderComparisonList();
}

function updateFavButtonsState() {
  const found = savedCities.find(c => c.name.toLowerCase() === activeCityName.toLowerCase());
  const isStarred = found ? found.starred : false;

  document.getElementById("fav-star-desktop").textContent = isStarred ? "★" : "☆";
  document.getElementById("fav-btn-mobile").textContent = isStarred ? "★" : "☆";
}

function saveCitiesToStorage() {
  localStorage.setItem("aba_cities", JSON.stringify(savedCities));
}

function formatTemp(t) {
  return t > 0 ? `+${t}°` : `${t}°`;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function getWindDirection(deg) {
  const dirs = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"];
  return dirs[Math.round(deg / 45) % 8];
}

function getCityLocalTime(timezoneOffsetSec) {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const cityDate = new Date(utcMs + timezoneOffsetSec * 1000);

  const hours = String(cityDate.getHours()).padStart(2, "0");
  const mins = String(cityDate.getMinutes()).padStart(2, "0");
  const offsetHours = Math.round(timezoneOffsetSec / 3600);
  const utcFormatted = `UTC${offsetHours >= 0 ? "+" + offsetHours : offsetHours}`;

  const days = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

  return {
    timeFormatted: `${hours}:${mins}`,
    utcFormatted,
    dateFormatted: `${days[cityDate.getDay()]}, ${cityDate.getDate()} ${months[cityDate.getMonth()]}`
  };
}

function getCountryName(code) {
  const map = { KG: "Кыргызстан", KZ: "Казахстан", UZ: "Узбекистан", RU: "Россия", TR: "Турция", AE: "ОАЭ", US: "США", DE: "Германия" };
  return map[code] || code;
}

function getWeatherSVG(main, size = 24) {
  const type = main.toLowerCase();
  if (type.includes("clear")) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#F2B93B" stroke="#F2B93B" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
  }
  if (type.includes("snow")) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#5B9EC4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.5A4.5 4.5 0 0 0 17.5 7h-1.8A7 7 0 1 0 4 13.9"/><path d="M8 16v5m-2-3 4 1m0-1-4 1m8-3v5m-2-3 4 1m0-1-4 1m-2-3v5m-2-3 4 1m0-1-4 1"/></svg>`;
  }
  if (type.includes("thunderstorm")) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#6F8996" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.5A4.5 4.5 0 0 0 17.5 7h-1.8A7 7 0 1 0 4 13.9"/><path d="m13 13-4 6h4l-1 4 5-7h-4l1-3"/></svg>`;
  }
  if (type.includes("rain") || type.includes("drizzle")) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#2D7A6E" stroke-width="2" stroke-linecap="round"><path d="M20 16.2A4.5 4.5 0 0 0 17.5 8h-1.8A7 7 0 1 0 4 14.9"/><path d="M16 14v6M8 14v6M12 16v6"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#4D7C75" stroke-width="2" stroke-linecap="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`;
}