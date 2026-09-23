# FastAPI application and endpoints
#This is the entry point for your backend.
# When you start your server, this is the script that runs.
# It houses your FastAPI setup, your CORS configuration, and the API endpoints (like the /test route, or eventually, a /recommendations route).
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

origins = [
    "http://127.0.0.1:8000",
    "http://localhost:5173"
]
# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # Allow requests from any origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)


@app.get("/")
async def root():
    return {"message": "Hello World"}
