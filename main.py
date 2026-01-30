from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
import requests
from typing import Optional
from datetime import datetime, timedelta
import os
import logging  
from dotenv import load_dotenv  # <-- Add this import

load_dotenv()  # <-- Load environment variables

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Atmosphere Weather App")

# CORS middleware for API calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Use absolute paths for static and components directories
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
COMPONENTS_DIR = os.path.join(BASE_DIR, "components")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/components", StaticFiles(directory=COMPONENTS_DIR), name="components")

# Templates
templates = Jinja2Templates(directory="templates")

# OpenWeatherMap API Configuration
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "YOUR_OPENWEATHERMAP_API_KEY_HERE")
OPENWEATHER_BASE_URL = "https://api.openweathermap.org/data/2.5"
OPENWEATHER_GEO_URL = "https://api.openweathermap.org/geo/1.0"


# Simple in-memory cache (for production, use Redis)
weather_cache = {}
CACHE_DURATION = timedelta(minutes=10)  

# ============== HEALTH CHECK ==============

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    api_key_loaded = bool(OPENWEATHER_API_KEY)
    api_key_masked = OPENWEATHER_API_KEY[:8] + "..." if OPENWEATHER_API_KEY else None
    
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "api_key_loaded": api_key_loaded,
        "api_key_preview": api_key_masked,
        "api_configured": api_key_loaded and OPENWEATHER_API_KEY != "YOUR_OPENWEATHERMAP_API_KEY_HERE"
    }


# ============== ROUTES ==============

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    """Serve the main weather app page"""
    return templates.TemplateResponse("index.html", {"request": request})


# ============== API ENDPOINTS ==============

@app.get("/api/weather/search")
async def search_cities(q: str, limit: int = 5):
    """
    Search for cities by name
    Returns geocoding results from OpenWeatherMap
    """
    logger.info(f"🔍 Searching for cities: {q}")
    try:
        url = f"{OPENWEATHER_GEO_URL}/direct"
        params = {
            "q": q,
            "limit": limit,
            "appid": OPENWEATHER_API_KEY
        }
        
        logger.info(f"📡 Calling: {url} with params: {params}")
        response = requests.get(url, params=params, timeout=10)
        logger.info(f"📥 Response status: {response.status_code}")
        
        response.raise_for_status()
        
        cities = response.json()
        logger.info(f"✅ Found {len(cities)} cities")
        
        # Format the response to match our frontend expectations
        formatted_cities = []
        for city in cities:
            formatted_cities.append({
                "name": city.get("name"),
                "lat": city.get("lat"),
                "lon": city.get("lon"),
                "country": city.get("country"),
                "state": city.get("state", "")
            })
        
        return JSONResponse(content={"results": formatted_cities})
    
    except requests.exceptions.RequestException as e:
        logger.error(f"❌ Search error: {str(e)}")
        logger.error(f"Response content: {e.response.text if hasattr(e, 'response') and e.response else 'No response'}")
        raise HTTPException(status_code=500, detail=f"Error searching cities: {str(e)}")


async def get_current_weather_data(lat: float, lon: float):
    """
    Get current weather data for given coordinates
    Returns the weather data dict
    """
    logger.info(f"🌤️ Getting weather for: lat={lat}, lon={lon}")
    try:
        # Create cache key
        cache_key = f"{lat:.2f},{lon:.2f}"
        
        # Check cache
        if cache_key in weather_cache:
            cached_data, cached_time = weather_cache[cache_key]
            if datetime.now() - cached_time < CACHE_DURATION:
                logger.info(f"💾 Returning cached data for {cache_key}")
                return cached_data
        
        # Fetch from OpenWeatherMap
        url = f"{OPENWEATHER_BASE_URL}/weather"
        params = {
            "lat": lat,
            "lon": lon,
            "appid": OPENWEATHER_API_KEY,
            "units": "metric"  # Use metric by default
        }
        
        logger.info(f"📡 Calling: {url}")
        response = requests.get(url, params=params, timeout=10)
        logger.info(f"📥 Response status: {response.status_code}")
        
        response.raise_for_status()
        
        data = response.json()
        logger.info(f"✅ Weather data received successfully")
        
        # Format response
        weather_data = {
            "temperature": round(data["main"]["temp"]),
            "feels_like": round(data["main"]["feels_like"]),
            "temp_min": round(data["main"]["temp_min"]),
            "temp_max": round(data["main"]["temp_max"]),
            "humidity": data["main"]["humidity"],
            "pressure": data["main"]["pressure"],
            "wind_speed": round(data["wind"]["speed"] * 3.6),  # Convert m/s to km/h
            "visibility": data.get("visibility", 10000),
            "weather_code": map_openweather_to_code(data["weather"][0]["id"]),
            "description": data["weather"][0]["description"],
            "icon": data["weather"][0]["icon"],
            "timestamp": datetime.now().isoformat()
        }
        
        # Cache the result
        weather_cache[cache_key] = (weather_data, datetime.now())
        
        return weather_data
    
    except requests.exceptions.RequestException as e:
        logger.error(f"❌ Weather fetch error: {str(e)}")
        logger.error(f"Response content: {e.response.text if hasattr(e, 'response') and e.response else 'No response'}")
        raise HTTPException(status_code=500, detail=f"Error fetching weather: {str(e)}")


@app.get("/api/weather/current")
async def get_current_weather(lat: float, lon: float):
    """
    Get current weather for given coordinates
    Uses caching to reduce API calls
    """
    data = await get_current_weather_data(lat, lon)
    return JSONResponse(content=data)


async def get_forecast_data(lat: float, lon: float):
    """
    Get forecast data for given coordinates
    Returns the forecast data dict
    """
    try:
        url = f"{OPENWEATHER_BASE_URL}/forecast"
        params = {
            "lat": lat,
            "lon": lon,
            "appid": OPENWEATHER_API_KEY,
            "units": "metric",
            "cnt": 40  # 5 days * 8 (3-hour intervals)
        }
        
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        
        data = response.json()
        
        # Process forecast data - get one entry per day (at noon)
        daily_forecast = []
        processed_dates = set()
        
        for item in data["list"]:
            date = datetime.fromtimestamp(item["dt"]).date()
            hour = datetime.fromtimestamp(item["dt"]).hour
            
            # Get forecast around noon (12:00) for each day
            if date not in processed_dates and 11 <= hour <= 14:
                daily_forecast.append({
                    "date": date.isoformat(),
                    "temp_max": round(item["main"]["temp_max"]),
                    "temp_min": round(item["main"]["temp_min"]),
                    "weather_code": map_openweather_to_code(item["weather"][0]["id"]),
                    "description": item["weather"][0]["description"],
                    "icon": item["weather"][0]["icon"]
                })
                processed_dates.add(date)
                
                if len(daily_forecast) >= 5:
                    break
        
        return {"forecast": daily_forecast}
    
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"Error fetching forecast: {str(e)}")


@app.get("/api/weather/forecast")
async def get_forecast(lat: float, lon: float):
    """
    Get 5-day weather forecast for given coordinates
    """
    data = await get_forecast_data(lat, lon)
    return JSONResponse(content=data)


@app.get("/api/weather/combined")
async def get_combined_weather(lat: float, lon: float):
    """
    Get both current weather and forecast in one call
    More efficient for the frontend
    """
    try:
        # Fetch current weather
        current_data = await get_current_weather_data(lat, lon)
        
        # Fetch forecast
        forecast_data = await get_forecast_data(lat, lon)
        
        combined = {
            "current": current_data,
            "forecast": forecast_data["forecast"]
        }
        
        return JSONResponse(content=combined)
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching combined weather: {str(e)}")


# ============== HELPER FUNCTIONS ==============

def map_openweather_to_code(weather_id: int) -> int:
    """
    Map OpenWeatherMap weather condition IDs to our internal weather codes
    Reference: https://openweathermap.org/weather-conditions
    """
    # Thunderstorm (200-232)
    if 200 <= weather_id < 300:
        return 95
    
    # Drizzle (300-321)
    elif 300 <= weather_id < 400:
        if weather_id < 310:
            return 51
        elif weather_id < 320:
            return 53
        else:
            return 55
    
    # Rain (500-531)
    elif 500 <= weather_id < 600:
        if weather_id == 500 or weather_id == 520:
            return 61
        elif weather_id in [501, 521, 531]:
            return 63
        else:
            return 65
    
    # Snow (600-622)
    elif 600 <= weather_id < 700:
        if weather_id in [600, 620]:
            return 71
        elif weather_id in [601, 621]:
            return 73
        else:
            return 75
    
    # Atmosphere (701-781)
    elif 700 <= weather_id < 800:
        return 45  # Fog
    
    # Clear (800)
    elif weather_id == 800:
        return 0
    
    # Clouds (801-804)
    elif 801 <= weather_id <= 804:
        if weather_id == 801:
            return 1  # Few clouds
        elif weather_id == 802:
            return 2  # Scattered clouds
        else:
            return 3  # Overcast
    
    else:
        return 0  # Default to clear


# ============== ERROR HANDLERS ==============

@app.exception_handler(404)
async def not_found_handler(request: Request, exc: HTTPException):
    """Custom 404 handler"""
    if request.url.path.startswith("/api/"):
        return JSONResponse(
            status_code=404,
            content={"detail": "API endpoint not found"}
        )
    return templates.TemplateResponse("index.html", {"request": request})


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)