// Weather App Logic - Updated for Backend Integration
const API_BASE = '';  // Empty since we're on same domain
const API_BACKEND = '/api/weather';

// State
let currentLocation = {
    lat: 40.7128,
    lon: -74.0060,
    name: 'New York',
    country: 'USA'
};

// DOM Elements
const citySearch = document.getElementById('city-search');
const searchResults = document.getElementById('search-results');
const locateBtn = document.getElementById('locate-btn');
const themeToggle = document.getElementById('theme-toggle');
const currentWeatherSection = document.getElementById('current-weather');
const forecastSection = document.getElementById('forecast-section');

// Weather Codes to Icons/Descriptions
const weatherCodes = {
    0: { desc: 'Clear sky', icon: 'sun', gradient: 'bg-gradient-weather' },
    1: { desc: 'Mainly clear', icon: 'sun', gradient: 'bg-gradient-weather' },
    2: { desc: 'Partly cloudy', icon: 'cloud', gradient: 'bg-gradient-cool' },
    3: { desc: 'Overcast', icon: 'cloud', gradient: 'bg-gradient-cool' },
    45: { desc: 'Foggy', icon: 'align-justify', gradient: 'bg-gradient-cool' },
    48: { desc: 'Depositing rime fog', icon: 'align-justify', gradient: 'bg-gradient-cool' },
    51: { desc: 'Light drizzle', icon: 'cloud-drizzle', gradient: 'bg-gradient-cool' },
    53: { desc: 'Moderate drizzle', icon: 'cloud-drizzle', gradient: 'bg-gradient-cool' },
    55: { desc: 'Dense drizzle', icon: 'cloud-drizzle', gradient: 'bg-gradient-cool' },
    61: { desc: 'Slight rain', icon: 'cloud-rain', gradient: 'bg-gradient-cool' },
    63: { desc: 'Moderate rain', icon: 'cloud-rain', gradient: 'bg-gradient-cool' },
    65: { desc: 'Heavy rain', icon: 'cloud-rain', gradient: 'bg-gradient-cool' },
    71: { desc: 'Slight snow', icon: 'cloud-snow', gradient: 'bg-gradient-cool' },
    73: { desc: 'Moderate snow', icon: 'cloud-snow', gradient: 'bg-gradient-cool' },
    75: { desc: 'Heavy snow', icon: 'cloud-snow', gradient: 'bg-gradient-cool' },
    95: { desc: 'Thunderstorm', icon: 'cloud-lightning', gradient: 'bg-gradient-cool' },
    96: { desc: 'Thunderstorm with hail', icon: 'cloud-lightning', gradient: 'bg-gradient-cool' },
    99: { desc: 'Heavy thunderstorm', icon: 'cloud-lightning', gradient: 'bg-gradient-cool' }
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    fetchWeather();
    setupEventListeners();
    checkAPIHealth();
});

// Theme Management
function loadTheme() {
    if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
}

function toggleTheme() {
    if (document.documentElement.classList.contains('dark')) {
        document.documentElement.classList.remove('dark');
        localStorage.theme = 'light';
    } else {
        document.documentElement.classList.add('dark');
        localStorage.theme = 'dark';
    }
}

// Event Listeners
function setupEventListeners() {
    themeToggle.addEventListener('click', toggleTheme);
    
    let searchTimeout;
    citySearch.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();
        
        if (query.length < 2) {
            searchResults.classList.add('hidden');
            return;
        }
        
        searchTimeout = setTimeout(() => searchCity(query), 300);
    });

    citySearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = e.target.value.trim();
            if (query) searchCity(query);
        }
    });

    locateBtn.addEventListener('click', getCurrentLocation);

    // Close search results when clicking outside
    document.addEventListener('click', (e) => {
        if (!citySearch.contains(e.target) && !searchResults.contains(e.target)) {
            searchResults.classList.add('hidden');
        }
    });
}

// Check API Health
async function checkAPIHealth() {
    try {
        const response = await fetch('/api/health');
        const data = await response.json();
        
        if (!data.api_configured) {
            console.warn('⚠️ OpenWeatherMap API key not configured in backend!');
            showNotification('Please configure your OpenWeatherMap API key in main.py', 'warning');
        }
    } catch (error) {
        console.error('Health check failed:', error);
    }
}

// Notification system
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `fixed top-20 right-4 p-4 rounded-lg shadow-lg ${
        type === 'error' ? 'bg-red-500' : 
        type === 'warning' ? 'bg-yellow-500' : 
        'bg-blue-500'
    } text-white z-50 animate-fade-in`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

// Geolocation
function getCurrentLocation() {
    if (navigator.geolocation) {
        locateBtn.classList.add('animate-pulse');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                currentLocation.lat = position.coords.latitude;
                currentLocation.lon = position.coords.longitude;
                currentLocation.name = 'Current Location';
                currentLocation.country = '';
                fetchWeather();
                locateBtn.classList.remove('animate-pulse');
            },
            (error) => {
                console.error('Geolocation error:', error);
                showNotification('Unable to retrieve your location', 'error');
                locateBtn.classList.remove('animate-pulse');
            }
        );
    } else {
        showNotification('Geolocation is not supported by your browser', 'error');
    }
}

// City Search - Now calls backend
async function searchCity(query) {
    try {
        const response = await fetch(`${API_BACKEND}/search?q=${encodeURIComponent(query)}&limit=5`);
        const data = await response.json();
        
        if (data.results && data.results.length > 0) {
            displaySearchResults(data.results);
        } else {
            searchResults.innerHTML = '<div class="p-4 text-slate-500 text-center">No results found</div>';
            searchResults.classList.remove('hidden');
        }
    } catch (error) {
        console.error('Search error:', error);
        showNotification('Error searching cities', 'error');
    }
}

function displaySearchResults(results) {
    searchResults.innerHTML = results.map(city => `
        <div class="search-result-item p-4 cursor-pointer border-b border-slate-100 dark:border-slate-700 last:border-0 flex items-center justify-between" 
             onclick="selectCity(${city.lat}, ${city.lon}, '${city.name}', '${city.country || ''}')">
            <div>
                <div class="font-medium text-slate-900 dark:text-white">${city.name}</div>
                <div class="text-sm text-slate-500">${city.state ? city.state + ', ' : ''}${city.country || ''}</div>
            </div>
            <i data-feather="chevron-right" class="w-4 h-4 text-slate-400"></i>
        </div>
    `).join('');
    
    searchResults.classList.remove('hidden');
    feather.replace();
}

function selectCity(lat, lon, name, country) {
    currentLocation = { lat, lon, name, country };
    citySearch.value = '';
    searchResults.classList.add('hidden');
    fetchWeather();
}

// Fetch Weather Data - Now calls backend
async function fetchWeather() {
    try {
        // Show loading state
        currentWeatherSection.style.opacity = '0.5';
        forecastSection.style.opacity = '0.5';
        
        // Fetch both current weather and forecast from backend
        const [currentResponse, forecastResponse] = await Promise.all([
            fetch(`${API_BACKEND}/current?lat=${currentLocation.lat}&lon=${currentLocation.lon}`),
            fetch(`${API_BACKEND}/forecast?lat=${currentLocation.lat}&lon=${currentLocation.lon}`)
        ]);
        
        if (!currentResponse.ok || !forecastResponse.ok) {
            throw new Error('Failed to fetch weather data');
        }
        
        const currentData = await currentResponse.json();
        const forecastData = await forecastResponse.json();
        
        updateCurrentWeather(currentData);
        updateForecast(forecastData.forecast);
        
        // Update location display
        document.getElementById('location-name').textContent = 
            `${currentLocation.name}${currentLocation.country ? ', ' + currentLocation.country : ''}`;
        
        // Fade in
        currentWeatherSection.style.opacity = '1';
        forecastSection.style.opacity = '1';
        
    } catch (error) {
        console.error('Weather fetch error:', error);
        showNotification('Failed to fetch weather data', 'error');
        currentWeatherSection.style.opacity = '1';
        forecastSection.style.opacity = '1';
    }
}

function updateCurrentWeather(current) {
    const weatherInfo = weatherCodes[current.weather_code] || weatherCodes[0];
    
    // Update temperature
    document.getElementById('current-temp').textContent = current.temperature;
    document.getElementById('weather-desc').textContent = current.description;
    
    // Update high/low temps
    document.getElementById('temp-max').textContent = current.temp_max;
    document.getElementById('temp-min').textContent = current.temp_min;
    
    // Update icon
    const iconContainer = document.getElementById('weather-icon');
    iconContainer.innerHTML = `<i data-feather="${weatherInfo.icon}" class="w-full h-full text-secondary-400 weather-icon-${weatherInfo.icon}"></i>`;
    feather.replace();
    
    // Update details
    document.getElementById('detail-wind').setAttribute('value', current.wind_speed);
    document.getElementById('detail-humidity').setAttribute('value', current.humidity);
    document.getElementById('detail-pressure').setAttribute('value', current.pressure);
    document.getElementById('detail-visibility').setAttribute('value', (current.visibility / 1000).toFixed(1));
    
    // Update time
    const now = new Date();
    document.getElementById('update-time').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function updateForecast(forecast) {
    const container = document.getElementById('forecast-container');
    container.innerHTML = '';
    
    // Display forecast data
    forecast.forEach((day, index) => {
        const date = new Date(day.date);
        const dayName = index === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' });
        const weatherInfo = weatherCodes[day.weather_code] || weatherCodes[0];
        
        const card = document.createElement('forecast-card');
        card.setAttribute('day', dayName);
        card.setAttribute('icon', weatherInfo.icon);
        card.setAttribute('high', day.temp_max);
        card.setAttribute('low', day.temp_min);
        card.setAttribute('desc', day.description);
        
        container.appendChild(card);
    });
}

// Add CSS for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes fade-in {
        from {
            opacity: 0;
            transform: translateY(-10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    .animate-fade-in {
        animation: fade-in 0.3s ease-out;
    }
`;
document.head.appendChild(style);