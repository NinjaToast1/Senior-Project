# FastAPI application and endpoints
#This is the entry point for your backend.
# When you start your server, this is the script that runs.
# It houses your FastAPI setup, your CORS configuration, and the API endpoints (like the /test route, or eventually, a /recommendations route).
from fastapi import FastAPI

app = FastAPI()


@app.get("/")
async def root():
    return {"message": "Hello World"}
