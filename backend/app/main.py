# app/main.py
import os
import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv()
app = FastAPI(title="BLR Pulse API")

# Allow our frontend to communicate with this backend
origins = ["http://localhost:5173"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RouteInfo(BaseModel):
    distance_text: str
    duration_text: str
    duration_in_traffic_text: str
    overview_polyline: str

@app.get("/api/v1/route", response_model=RouteInfo)
async def get_route_info(
    start_coords: str = Query(..., description="Start coordinates as 'lat,lng'"),
    end_coords: str = Query(..., description="End coordinates as 'lat,lng'")
):
    api_key = os.getenv("GOOGLE_MAPS_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="API key not configured on server")

    url = "https://maps.googleapis.com/maps/api/directions/json"
    params = {
        "origin": start_coords,
        "destination": end_coords,
        "key": api_key,
        "departure_time": "now",
    }

    async with httpx.AsyncClient() as client:
        response = await client.get(url, params=params)

    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail="Error fetching data from Google Maps")
    
    data = response.json()

    if not data["routes"]:
        raise HTTPException(status_code=404, detail="No route found between the specified points.")

    leg = data["routes"][0]["legs"][0]
    route_info = {
        "distance_text": leg["distance"]["text"],
        "duration_text": leg["duration"]["text"],
        "duration_in_traffic_text": leg.get("duration_in_traffic", {}).get("text", "N/A"),
        "overview_polyline": data["routes"][0]["overview_polyline"]["points"],
    }
    
    return route_info