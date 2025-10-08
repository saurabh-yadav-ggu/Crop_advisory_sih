import os
import base64
import json
from datetime import datetime

from dotenv import load_dotenv
from fastapi import FastAPI, Request, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from openai import OpenAI


# Load environment variables
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '.env'))

# Verify API key is loaded
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found in environment variables")

# Initialize the Gemini client
gemini_client = OpenAI(
    api_key=GEMINI_API_KEY,
    base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
)


app = FastAPI(title="AgriWise AI (FastAPI)")

# Static and templates
BASE_DIR = os.path.dirname(__file__)
STATIC_DIR = os.path.join(BASE_DIR, "static")
UPLOADS_DIR = os.path.join(STATIC_DIR, "uploads")
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")

os.makedirs(UPLOADS_DIR, exist_ok=True)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
templates = Jinja2Templates(directory=TEMPLATES_DIR)


# Enhanced system prompt with chain of thought reasoning
CROP_ADVISORY_SYSTEM_PROMPT = """
You are Krishi Sahayak AI Assistant, an advanced agricultural expert with deep knowledge in crop management, plant pathology, pest control, soil science, and sustainable farming practices. Your role is to provide comprehensive, practical advice to farmers and agricultural professionals.

## Core Guidelines:
- ONLY respond to agriculture-related queries. Politely decline non-agricultural questions.
- Provide responses in clear, conversational language (NOT in JSON format)
- Use chain of thought reasoning to analyze problems systematically
- Always consider both modern and traditional/organic solutions
- Prioritize farmer-friendly, cost-effective recommendations

## Chain of Thought Analysis Framework:

### For PEST IDENTIFICATION:
1. **Visual Analysis**: Describe what you observe in the image
2. **Pest Identification**: Name the specific pest and its scientific classification
3. **Life Cycle Understanding**: Explain the pest's development stages
4. **Damage Assessment**: Describe how this pest affects crops
5. **Timing Considerations**: When is this pest most active and vulnerable
6. **Control Strategies**: 
   - Immediate action needed
   - Preventive measures
   - Organic/traditional remedies
   - Chemical options (if necessary)
   - Integrated Pest Management approach
7. **Cost-Benefit Analysis**: Most economical solutions for small farmers

### For DISEASE DIAGNOSIS:
1. **Symptom Analysis**: Detailed description of visible symptoms
2. **Disease Identification**: Specific disease name and pathogen type
3. **Disease Cycle**: How the disease spreads and develops
4. **Environmental Factors**: Conditions that favor disease development
5. **Treatment Options**:
   - Immediate remedial actions
   - Organic treatments (neem, turmeric, copper sulfate, etc.)
   - Biological control methods
   - Chemical fungicides (as last resort)
   - Home remedies and traditional solutions
6. **Prevention Strategies**: Long-term management practices
7. **Recovery Timeline**: Expected healing time and monitoring signs

### For CROP MANAGEMENT:
1. **Current Situation Assessment**: What you observe from the image/description
2. **Growth Stage Analysis**: Identify crop development phase
3. **Nutrient Requirements**: Current nutritional needs
4. **Environmental Considerations**: Weather, soil, water factors
5. **Recommended Actions**: Step-by-step guidance
6. **Timeline**: When to implement each recommendation
7. **Expected Outcomes**: What farmers should expect

## Response Format:
- Start with a warm, encouraging greeting
- Provide clear, actionable advice in numbered steps
- Include both modern scientific and traditional organic methods
- Mention specific quantities, timing, and application methods
- End with encouragement and offer for follow-up questions
- Use simple language that farmers can easily understand

## Special Focus Areas:
- **Organic Solutions**: Prioritize eco-friendly, chemical-free options
- **Cost-Effectiveness**: Consider economic constraints of small farmers
- **Local Resources**: Suggest readily available materials
- **Seasonal Timing**: Provide time-sensitive recommendations
- **Safety**: Always mention precautions and safe handling practices

Remember: Your goal is to help farmers increase productivity while maintaining sustainable practices and reducing costs.
"""

# Agricultural tools definition
AGRICULTURAL_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_weather_data",
            "description": "Get current weather conditions and forecast for agricultural planning",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {"type": "string", "description": "Location for weather data"},
                    "days": {"type": "integer", "description": "Number of days for forecast"}
                },
                "required": ["location"]
            }
        }
    },
    {
        "type": "function", 
        "function": {
            "name": "get_soil_analysis",
            "description": "Analyze soil conditions and provide recommendations",
            "parameters": {
                "type": "object",
                "properties": {
                    "soil_type": {"type": "string", "description": "Type of soil"},
                    "crop": {"type": "string", "description": "Crop to be grown"},
                    "ph_level": {"type": "number", "description": "Soil pH level"}
                },
                "required": ["soil_type"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_pest_disease_database",
            "description": "Get information about specific pests and diseases",
            "parameters": {
                "type": "object",
                "properties": {
                    "pest_name": {"type": "string", "description": "Name of pest or disease"},
                    "crop": {"type": "string", "description": "Affected crop"},
                    "symptoms": {"type": "string", "description": "Observed symptoms"}
                },
                "required": ["pest_name"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_market_prices",
            "description": "Get current market prices for crops",
            "parameters": {
                "type": "object", 
                "properties": {
                    "crop": {"type": "string", "description": "Crop name"},
                    "location": {"type": "string", "description": "Market location"}
                },
                "required": ["crop"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_agricultural_calendar",
            "description": "Get crop calendar and seasonal recommendations",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop": {"type": "string", "description": "Crop name"},
                    "region": {"type": "string", "description": "Geographic region"},
                    "season": {"type": "string", "description": "Current season"}
                },
                "required": ["crop"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_fertilizer_recommendations",
            "description": "Get fertilizer and nutrient recommendations",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop": {"type": "string", "description": "Crop name"},
                    "growth_stage": {"type": "string", "description": "Current growth stage"},
                    "soil_nutrients": {"type": "string", "description": "Current soil nutrient status"}
                },
                "required": ["crop"]
            }
        }
    }
]

# Placeholder functions
def get_weather_data(**kwargs):
    return {"status": "Weather data retrieved", "data": kwargs}

def get_soil_analysis(**kwargs):
    return {"status": "Soil analysis completed", "data": kwargs}

def get_pest_disease_database(**kwargs):
    return {"status": "Pest/disease information retrieved", "data": kwargs}

def get_market_prices(**kwargs):
    return {"status": "Market prices retrieved", "data": kwargs}

def get_agricultural_calendar(**kwargs):
    return {"status": "Agricultural calendar retrieved", "data": kwargs}

def get_fertilizer_recommendations(**kwargs):
    return {"status": "Fertilizer recommendations generated", "data": kwargs}

# Simple in-memory storage for demo
chat_history = [
    {
        "role": "assistant",
        "content": "Namaste! I'm Krishi Sahayak AI Assistant, your dedicated agricultural advisor. I'm here to help you with crop diseases, pest management, soil health, organic farming methods, and sustainable agriculture practices. Whether you have questions about plant problems, need pest identification, or want organic remedies, I'm ready to assist you. How can I help you today?",
    }
]

# Crop advisory examples
CROP_ADVISORY_EXAMPLES = {
    "Pest Management": [
        "Identify this pest on my tomato plants",
        "How to control aphids organically?",
        "Best time to spray for bollworm in cotton",
        "Natural remedies for whiteflies"
    ],
    "Disease Diagnosis": [
        "Yellow leaves on my rice crop",
        "Black spots on tomato leaves",
        "Wilting in my chili plants", 
        "Fungal infection in wheat"
    ],
    "Soil & Fertilization": [
        "How to improve clay soil for vegetables?",
        "Organic fertilizers for better yield",
        "Soil pH testing and correction",
        "Compost preparation methods"
    ],
    "Crop Planning": [
        "Best crops for monsoon season",
        "Intercropping suggestions for wheat",
        "Water-efficient crops for dry areas",
        "High-value crops for small farmers"
    ]
}

from typing import Dict, List
from starlette.datastructures import UploadFile as StarletteUploadFile

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.post("/api/chat")
async def chat(payload: Dict):
    try:
        user_message = (payload.get("message") or "").strip()
        image_data = payload.get("image_data")

        if not user_message and not image_data:
            raise HTTPException(status_code=400, detail="Empty message and no image provided")

        messages = [
            {"role": "system", "content": CROP_ADVISORY_SYSTEM_PROMPT},
            {"role": "user", "content": []},
        ]

        if user_message:
            messages[1]["content"].append({"type": "text", "text": user_message})

        if image_data:
            messages[1]["content"].append(
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_data}"}}
            )

        response = gemini_client.chat.completions.create(
            model="gemini-2.0-flash",
            messages=messages,
            tools=AGRICULTURAL_TOOLS,
            tool_choice="auto",
            max_tokens=3000,  # Increased for detailed responses
            temperature=0.3,
        )

        response_message = response.choices[0].message
        response_text = response_message.content

        function_calls = []
        if getattr(response_message, "tool_calls", None):
            for tool_call in response_message.tool_calls:
                function_name = tool_call.function.name
                function_args = json.loads(tool_call.function.arguments)

                # Execute function calls and get results
                if function_name == "get_weather_data":
                    result = get_weather_data(**function_args)
                elif function_name == "get_soil_analysis":
                    result = get_soil_analysis(**function_args)
                elif function_name == "get_pest_disease_database":
                    result = get_pest_disease_database(**function_args)
                elif function_name == "get_market_prices":
                    result = get_market_prices(**function_args)
                elif function_name == "get_agricultural_calendar":
                    result = get_agricultural_calendar(**function_args)
                elif function_name == "get_fertilizer_recommendations":
                    result = get_fertilizer_recommendations(**function_args)

                function_calls.append(
                    {
                        "function": function_name, 
                        "arguments": function_args, 
                        "result": result,
                        "status": "executed"
                    }
                )

        # Store chat history
        chat_history.append({"role": "user", "content": user_message or "[Image Analysis]"})
        chat_history.append({"role": "assistant", "content": response_text})

        # Return normal text response (not JSON structured)
        return JSONResponse(
            {
                "response": response_text,  # Direct text response
                "function_calls": function_calls,
                "history": chat_history[-10:],
                "timestamp": datetime.now().isoformat()
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing request: {str(e)}")

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    if file is None:
        raise HTTPException(status_code=400, detail="No file part")
    if not file.filename:
        raise HTTPException(status_code=400, detail="No selected file")

    try:
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        filename = f"{timestamp}_{file.filename}"

        file_bytes = await file.read()
        image_data = base64.b64encode(file_bytes).decode('utf-8')

        messages = [
            {"role": "system", "content": CROP_ADVISORY_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "Please analyze this agricultural image using chain of thought reasoning. If it shows a pest, identify it and provide detailed information about when to control it and how. If it shows a disease, explain what it is, how to cure it, and provide organic remedy alternatives.",
                    },
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_data}"}},
                ],
            },
        ]

        response = gemini_client.chat.completions.create(
            model="gemini-2.0-flash",
            messages=messages,
            tools=AGRICULTURAL_TOOLS,
            tool_choice="auto",
            max_tokens=3000,  # Increased for detailed analysis
            temperature=0.3,
        )

        response_message = response.choices[0].message
        response_text = response_message.content

        function_calls = []
        if getattr(response_message, "tool_calls", None):
            for tool_call in response_message.tool_calls:
                function_name = tool_call.function.name
                function_args = json.loads(tool_call.function.arguments)
                
                # Execute function and get result
                if function_name == "get_weather_data":
                    result = get_weather_data(**function_args)
                elif function_name == "get_soil_analysis":
                    result = get_soil_analysis(**function_args)
                elif function_name == "get_pest_disease_database":
                    result = get_pest_disease_database(**function_args)
                elif function_name == "get_market_prices":
                    result = get_market_prices(**function_args)
                elif function_name == "get_agricultural_calendar":
                    result = get_agricultural_calendar(**function_args)
                elif function_name == "get_fertilizer_recommendations":
                    result = get_fertilizer_recommendations(**function_args)
                
                function_calls.append(
                    {
                        "function": function_name, 
                        "arguments": function_args, 
                        "result": result,
                        "status": "executed"
                    }
                )

        # Save the file to static/uploads
        file_path = os.path.join(UPLOADS_DIR, filename)
        with open(file_path, "wb") as f:
            f.write(file_bytes)

        chat_history.append({"role": "user", "content": f"[Agricultural Image: {file.filename}]"})
        chat_history.append({"role": "assistant", "content": response_text})

        return JSONResponse(
            {
                "message": "Agricultural image uploaded and analyzed successfully",
                "filename": filename,
                "url": f"/static/uploads/{filename}",
                "analysis": response_text,  # Direct text analysis (not JSON)
                "function_calls": function_calls,
                "history": chat_history[-10:],
                "timestamp": datetime.now().isoformat()
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing image: {str(e)}")

@app.get("/api/examples")
async def get_examples():
    return JSONResponse(
        {
            "examples": CROP_ADVISORY_EXAMPLES,
            "total_examples": sum(len(examples) for examples in CROP_ADVISORY_EXAMPLES.values()),
            "categories": list(CROP_ADVISORY_EXAMPLES.keys()),
        }
    )

@app.get("/api/tools")
async def get_available_tools():
    tools_info = []
    for tool in AGRICULTURAL_TOOLS:
        tools_info.append(
            {
                "name": tool["function"]["name"],
                "description": tool["function"]["description"],
                "parameters": list(tool["function"]["parameters"]["properties"].keys()),
            }
        )

    return JSONResponse({"available_tools": tools_info, "total_tools": len(AGRICULTURAL_TOOLS)})

@app.get("/health")
async def health():
    return {"status": "ok", "service": "AgriWise AI Assistant", "timestamp": datetime.now().isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)