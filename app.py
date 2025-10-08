from flask import Flask, render_template, request, jsonify, make_response
import os
import base64
import json
from datetime import datetime
from dotenv import load_dotenv
from openai import OpenAI
try:
    from deep_translator import GoogleTranslator
except Exception:
    GoogleTranslator = None

# Load environment variables
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '.env'))

# Verify API key is loaded
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found in environment variables")

# Initialize the Gemini client
gemini_client = OpenAI(
    api_key=GEMINI_API_KEY,
    base_url="https://generativelanguage.googleapis.com/v1beta/openai/"
)

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-secret-key')

# Ensure upload folder exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Enhanced system prompt with chain of thought reasoning
CROP_ADVISORY_SYSTEM_PROMPT = """
You are Krishi Sahayak AI Assistant, an advanced agricultural expert with deep knowledge in crop management, plant pathology, pest control, soil science, and sustainable farming practices. Your role is to provide comprehensive, practical advice to farmers and agricultural professionals.

## Core Guidelines:
- ONLY respond to agriculture-related queries. Politely decline non-agricultural questions.
- Provide responses in clear, conversational language (NEVER in JSON format)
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
   - Organic/traditional remedies (neem oil, soap spray, beneficial insects)
   - Chemical options (only if necessary)
   - Integrated Pest Management approach
7. **Cost-Benefit Analysis**: Most economical solutions for small farmers

### For DISEASE DIAGNOSIS:
1. **Symptom Analysis**: Detailed description of visible symptoms
2. **Disease Identification**: Specific disease name and pathogen type
3. **Disease Cycle**: How the disease spreads and develops
4. **Environmental Factors**: Conditions that favor disease development
5. **Treatment Options**:
   - Immediate remedial actions
   - Organic treatments (neem, turmeric, copper sulfate, baking soda)
   - Biological control methods (beneficial microorganisms)
   - Traditional home remedies (garlic spray, milk solutions)
   - Chemical fungicides (as last resort)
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
- NEVER format response as JSON - always use natural conversational text

## Special Focus Areas:
- **Organic Solutions**: Prioritize eco-friendly, chemical-free options
- **Cost-Effectiveness**: Consider economic constraints of small farmers
- **Local Resources**: Suggest readily available materials
- **Seasonal Timing**: Provide time-sensitive recommendations
- **Safety**: Always mention precautions and safe handling practices

Remember: Your goal is to help farmers increase productivity while maintaining sustainable practices and reducing costs. Always respond in plain text, never in JSON format.
"""

# Agricultural tools/functions for the system
AGRICULTURAL_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_weather_data",
            "description": "Get current and forecast weather data for agricultural planning",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "Geographic location (city, state, coordinates)"
                    },
                    "days_forecast": {
                        "type": "integer",
                        "description": "Number of days for weather forecast (1-14)"
                    },
                    "data_type": {
                        "type": "string",
                        "enum": ["current", "forecast", "historical"],
                        "description": "Type of weather data needed"
                    }
                },
                "required": ["location"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_soil_analysis",
            "description": "Retrieve soil composition and health data",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "Farm location or coordinates"
                    },
                    "analysis_type": {
                        "type": "string",
                        "enum": ["nutrient", "ph", "organic_matter", "texture", "comprehensive"],
                        "description": "Type of soil analysis"
                    },
                    "depth": {
                        "type": "string",
                        "description": "Soil depth for analysis (e.g., '0-6 inches', '6-12 inches')"
                    }
                },
                "required": ["location", "analysis_type"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_pest_disease_database",
            "description": "Access comprehensive pest and disease identification database",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop_type": {
                        "type": "string",
                        "description": "Type of crop affected"
                    },
                    "symptoms": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "List of observed symptoms"
                    },
                    "geographic_region": {
                        "type": "string",
                        "description": "Geographic region for regional pest/disease patterns"
                    },
                    "season": {
                        "type": "string",
                        "enum": ["spring", "summer", "fall", "winter"],
                        "description": "Current growing season"
                    }
                },
                "required": ["crop_type", "symptoms"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_market_prices",
            "description": "Get current and projected market prices for crops",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop_name": {
                        "type": "string",
                        "description": "Name of the crop"
                    },
                    "market_type": {
                        "type": "string",
                        "enum": ["spot", "futures", "local", "export"],
                        "description": "Type of market pricing"
                    },
                    "location": {
                        "type": "string",
                        "description": "Market location or region"
                    },
                    "timeframe": {
                        "type": "string",
                        "description": "Time period for price data (e.g., 'current', '30_days', '1_year')"
                    }
                },
                "required": ["crop_name"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_agricultural_calendar",
            "description": "Get optimal timing for agricultural activities",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop_type": {
                        "type": "string",
                        "description": "Type of crop"
                    },
                    "location": {
                        "type": "string",
                        "description": "Geographic location"
                    },
                    "activity": {
                        "type": "string",
                        "enum": ["planting", "fertilizing", "irrigation", "pest_control", "harvesting"],
                        "description": "Agricultural activity to time"
                    },
                    "variety": {
                        "type": "string",
                        "description": "Specific crop variety if known"
                    }
                },
                "required": ["crop_type", "location", "activity"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_fertilizer_recommendations",
            "description": "Get customized fertilizer recommendations based on crop and soil data",
            "parameters": {
                "type": "object",
                "properties": {
                    "crop_type": {
                        "type": "string",
                        "description": "Type of crop being grown"
                    },
                    "growth_stage": {
                        "type": "string",
                        "enum": ["seedling", "vegetative", "flowering", "fruiting", "maturation"],
                        "description": "Current growth stage"
                    },
                    "soil_type": {
                        "type": "string",
                        "description": "Soil classification"
                    },
                    "target_yield": {
                        "type": "number",
                        "description": "Target yield per unit area"
                    },
                    "nutrient_deficiencies": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Known nutrient deficiencies"
                    }
                },
                "required": ["crop_type", "growth_stage"]
            }
        }
    }
]

# Translation helper using deep_translator (free, no API key). If unavailable, pass-through.
def translate_text(text: str, target_lang: str = 'en', source_lang: str = 'auto') -> str:
    if not text or not target_lang or target_lang.lower() == 'en':
        return text
    if GoogleTranslator is None:
        return text
    try:
        return GoogleTranslator(source=source_lang, target=target_lang).translate(text)
    except Exception:
        return text

def get_req_lang(default: str = 'en') -> str:
    lang = request.cookies.get('lang') or request.args.get('lang') or default
    return lang

# Jinja2 translation filter: usage in templates => {{ 'Text'|tr }}
@app.template_filter('tr')
def jinja_translate_filter(text: str) -> str:
    try:
        lang = request.cookies.get('lang') or request.args.get('lang') or 'en'
    except Exception:
        lang = 'en'
    return translate_text(text, lang)

# Placeholder functions with return values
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
    {"role": "assistant", "content": "Namaste! I'm Krishi Sahayak AI Assistant, your dedicated agricultural advisor. I'm here to help you with crop diseases, pest management, soil health, organic farming methods, and sustainable agriculture practices. Whether you have questions about plant problems, need pest identification, or want organic remedies, I'm ready to assist you. How can I help you today?"}
]

# Comprehensive Examples for Crop Advisory System
CROP_ADVISORY_EXAMPLES = {
    "disease_identification": [
        "Tomato plants showing brown spots on leaves with yellow halos",
        "Wheat crops with orange rust pustules on leaves",
        "Apple trees with fire blight symptoms on branches",
        "Corn stalks with gray leaf spot lesions",
        "Potato plants with late blight on foliage",
        "Rice plants showing blast disease symptoms",
        "Cucumber plants with powdery mildew on leaves",
        "Grape vines with downy mildew infection",
        "Soybean plants with sudden death syndrome",
        "Cotton plants showing Fusarium wilt symptoms"
    ],
    "pest_management": [
        "Aphid infestation on pepper plants",
        "Corn borer damage in maize crops",
        "Spider mites on strawberry plants",
        "Cabbage worms attacking brassica crops",
        "Thrips damage on onion crops",
        "Cutworms cutting young vegetable seedlings",
        "Whiteflies on tomato greenhouse crops",
        "Colorado potato beetles on potato plants",
        "Fall armyworm damage on corn",
        "Scale insects on citrus trees"
    ],
    "nutrient_deficiency": [
        "Yellowing leaves indicating nitrogen deficiency",
        "Purple-red leaves showing phosphorus deficiency",
        "Leaf burn symptoms from potassium deficiency",
        "Interveinal chlorosis indicating iron deficiency",
        "Magnesium deficiency in corn plants",
        "Sulfur deficiency in canola crops",
        "Zinc deficiency symptoms in citrus",
        "Boron deficiency in fruit trees",
        "Calcium deficiency causing blossom end rot",
        "Manganese deficiency in soybeans"
    ],
    "irrigation_management": [
        "Determining optimal irrigation timing for tomatoes",
        "Calculating water requirements for corn in drought",
        "Drip irrigation setup for strawberry production",
        "Sprinkler system optimization for wheat",
        "Water stress assessment in grape vines",
        "Flood irrigation management for rice",
        "Micro-sprinkler systems for fruit orchards",
        "Soil moisture monitoring for vegetables",
        "Deficit irrigation strategies for almonds",
        "Fertigation scheduling for greenhouse crops"
    ],
    "soil_management": [
        "Soil pH adjustment for blueberry cultivation",
        "Organic matter improvement in sandy soils",
        "Compaction issues in heavy clay soils",
        "Salinity management in coastal agriculture",
        "Cover crop selection for soil health",
        "Composting strategies for soil fertility",
        "Tillage practices for erosion control",
        "Green manure incorporation timing",
        "Biochar application for soil improvement",
        "Mycorrhizal inoculation benefits"
    ],
    "crop_planning": [
        "Crop rotation planning for pest management",
        "Intercropping systems for small farms",
        "Succession planting for continuous harvest",
        "Companion planting for natural pest control",
        "Seasonal crop scheduling optimization",
        "Market-driven crop selection strategy",
        "Climate-adapted variety selection",
        "Organic certification planning",
        "Agroforestry system design",
        "Vertical farming crop selection"
    ],
    "harvest_optimization": [
        "Optimal harvest timing for maximum quality",
        "Post-harvest handling best practices",
        "Storage facility requirements planning",
        "Harvest equipment selection guidance",
        "Quality assessment techniques",
        "Market timing for price optimization",
        "Processing vs fresh market decisions",
        "Cold chain management planning",
        "Packaging and labeling requirements",
        "Export quality standards compliance"
    ],
    "weather_adaptation": [
        "Frost protection strategies for fruit crops",
        "Heat stress management in vegetables",
        "Wind damage prevention in orchards",
        "Hail protection system design",
        "Drought mitigation planning",
        "Flood recovery protocols",
        "Storm damage assessment and recovery",
        "Seasonal weather pattern analysis",
        "Climate change adaptation strategies",
        "Microclimate optimization techniques"
    ],
    "technology_integration": [
        "Drone-based crop monitoring setup",
        "Precision agriculture equipment selection",
        "IoT sensor network deployment",
        "GPS-guided application systems",
        "Automated irrigation controller setup",
        "Satellite imagery interpretation",
        "Variable rate application mapping",
        "Farm management software selection",
        "Weather station network design",
        "Yield monitoring system calibration"
    ],
    "sustainable_practices": [
        "Integrated pest management implementation",
        "Organic farming transition planning",
        "Carbon sequestration strategies",
        "Biodiversity enhancement programs",
        "Water conservation techniques",
        "Renewable energy integration",
        "Waste reduction and recycling",
        "Pollinator habitat creation",
        "Soil carbon monitoring",
        "Regenerative agriculture practices"
    ]
}

@app.route('/')
def index():
    return render_template('landing.html', datetime=datetime)

@app.route('/chat')
def chat_ui():
    system_prompt = (request.args.get('system_prompt') or '').strip()
    if system_prompt:
        resp = make_response(render_template('index.html'))
        # Keep for this browser session
        resp.set_cookie('system_prompt', system_prompt, max_age=24*60*60, httponly=False, samesite='Lax')
        return resp
    return render_template('index.html')

@app.route('/agri-form')
def agri_form_page():
    return render_template('agri_form.html', datetime=datetime)

@app.route('/soil')
def soil_page():
    return render_template('soil.html', datetime=datetime)

@app.route('/prices')
def prices_page():
    return render_template('prices.html', datetime=datetime)

@app.route('/detect')
def detect_page():
    return render_template('detect.html', datetime=datetime)

@app.route('/weather')
def weather_page():
    return render_template('weather.html', datetime=datetime)

@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.json
        user_message = data.get('message', '').strip()
        image_data = data.get('image_data')  # Base64 encoded image data
        # Prefer JSON-provided system_prompt, else cookie set by /chat
        system_prompt_override = (data.get('system_prompt') or request.cookies.get('system_prompt') or '').strip()
        target_lang = get_req_lang('en')
        
        if not user_message and not image_data:
            return jsonify({"error": "Empty message and no image provided"}), 400
        
        system_content = system_prompt_override if system_prompt_override else CROP_ADVISORY_SYSTEM_PROMPT
        messages = [
            {"role": "system", "content": system_content},
            {"role": "user", "content": []}
        ]
        
        if user_message:
            messages[1]["content"].append({"type": "text", "text": user_message})
        
        if image_data:
            messages[1]["content"].append({
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{image_data}"}
            })
        
        response = gemini_client.chat.completions.create(
            model="gemini-2.0-flash",
            messages=messages,
            tools=AGRICULTURAL_TOOLS,
            tool_choice="auto",
            max_tokens=3000,  # Increased for detailed responses
            temperature=0.3
        )
        
        response_message = response.choices[0].message
        response_text = response_message.content
        
        function_calls = []
        if response_message.tool_calls:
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
                
                function_calls.append({
                    "function": function_name,
                    "arguments": function_args,
                    "result": result,
                    "status": "executed"
                })
        
        chat_history.append({"role": "user", "content": user_message or "[Image Analysis]"})
        chat_history.append({"role": "assistant", "content": response_text})
        
        # Translate response if language selected (avoid when appears to be JSON)
        if target_lang and target_lang != 'en':
            try:
                json.loads(response_text)
                # If valid JSON, do not translate structure
            except Exception:
                response_text = translate_text(response_text, target_lang)

        # Try to parse JSON response if it's structured
        try:
            parsed_response = json.loads(response_text)
            structured_response = True
        except:
            parsed_response = {"response": response_text}
            structured_response = False
        
        return jsonify({
            "response": response_text,  # Direct text response (not JSON)
            "function_calls": function_calls,
            "history": chat_history[-10:],
            "timestamp": datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    
    try:
        if file:
            # Generate a unique filename
            timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
            filename = f"{timestamp}_{file.filename}"
            
            # Read and encode the image
            image_data = base64.b64encode(file.read()).decode('utf-8')
            
            # Optional custom prompt
            custom_prompt = request.form.get('prompt', '').strip()
            # Optional system prompt override (e.g., pest specialist mode)
            system_prompt_override = request.form.get('system_prompt', '').strip()
            target_lang = get_req_lang('en')

            system_content = system_prompt_override if system_prompt_override else CROP_ADVISORY_SYSTEM_PROMPT
            
            # Translate incoming prompt to English if needed
            custom_prompt_en = custom_prompt
            if custom_prompt and target_lang and target_lang != 'en':
                try:
                    custom_prompt_en = translate_text(custom_prompt, 'en')
                except Exception:
                    custom_prompt_en = custom_prompt

            messages = [
                {"role": "system", "content": system_content},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": custom_prompt_en or "Please analyze this agricultural image and provide comprehensive crop advisory recommendations."},
                        {
                            "type": "text", 
                            "text": custom_prompt_en or "Please analyze this agricultural image using chain of thought reasoning. If it shows a pest, identify it and provide detailed information about when to control it and how. If it shows a disease, explain what it is, how to cure it, and provide organic remedy alternatives. Respond in conversational text format, not JSON."
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{image_data}"}
                        }
                    ]
                }
            ]
            
            response = gemini_client.chat.completions.create(
                model="gemini-2.0-flash",
                messages=messages,
                tools=AGRICULTURAL_TOOLS,
                tool_choice="auto",
                max_tokens=3000,  # Increased for detailed analysis
                temperature=0.3
            )
            
            response_message = response.choices[0].message
            response_text = response_message.content
            
            function_calls = []
            if response_message.tool_calls:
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
                    
                    function_calls.append({
                        "function": function_name,
                        "arguments": function_args,
                        "result": result,
                        "status": "executed"
                    })
            
            # Translate response if language selected (avoid when appears to be JSON)
            if target_lang and target_lang != 'en':
                try:
                    json.loads(response_text)
                    # If valid JSON, do not translate
                except Exception:
                    response_text = translate_text(response_text, target_lang)

            # Try to parse JSON response
            try:
                parsed_response = json.loads(response_text)
                structured_response = True
            except:
                parsed_response = {"analysis": response_text}
                structured_response = False
            
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.seek(0)
            file.save(file_path)
            
            chat_history.append({"role": "user", "content": f"[Agricultural Image: {file.filename}]"})
            chat_history.append({"role": "assistant", "content": response_text})
            
            return jsonify({
                "message": "Agricultural image uploaded and analyzed successfully",
                "filename": filename,
                "url": f"/static/uploads/{filename}",
                "analysis": response_text,  # Direct text analysis (not JSON)
                "function_calls": function_calls,
                "history": chat_history[-10:],
                "timestamp": datetime.now().isoformat()
            })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/examples', methods=['GET'])
def get_examples():
    return jsonify({
        "examples": CROP_ADVISORY_EXAMPLES,
        "total_examples": sum(len(examples) for examples in CROP_ADVISORY_EXAMPLES.values()),
        "categories": list(CROP_ADVISORY_EXAMPLES.keys())
    })

@app.route('/api/tools', methods=['GET'])
def get_available_tools():
    tools_info = []
    for tool in AGRICULTURAL_TOOLS:
        tools_info.append({
            "name": tool["function"]["name"],
            "description": tool["function"]["description"],
            "parameters": list(tool["function"]["parameters"]["properties"].keys())
        })
    
    return jsonify({
        "available_tools": tools_info,
        "total_tools": len(AGRICULTURAL_TOOLS)
    })

@app.route('/api/soil/profile', methods=['POST'])
def get_soil_profile():
    data = request.get_json()
    if not data or 'soil_type' not in data:
        return jsonify({"error": "Invalid request data"}), 400
    
    soil_profile = {
        "soil_type": data["soil_type"],
        "ph_level": 6.5,
        "nutrient_level": {
            "nitrogen": 10,
            "phosphorus": 20,
            "potassium": 30
        }
    }
    
    return jsonify(soil_profile)

@app.route('/api/soil/recommend', methods=['POST'])
def get_soil_recommendations():
    data = request.get_json()
    if not data or 'crop_type' not in data or 'soil_type' not in data:
        return jsonify({"error": "Invalid request data"}), 400
    
    recommendations = {
        "fertilizer": "NPK 10-20-30",
        "irrigation": "Moderate",
        "crop_rotation": "Rotate with legumes"
    }
    
    return jsonify(recommendations)

@app.route('/api/market/prices', methods=['POST'])
def api_market_prices():
    data = request.get_json() or {}
    crop = data.get('crop_name') or data.get('crop') or 'Wheat'
    market_type = data.get('market_type', 'spot')
    location = data.get('location', 'Punjab')
    timeframe = data.get('timeframe', 'current')

    mock_series = [
        {"date": "2025-09-01", "price": 2125},
        {"date": "2025-09-08", "price": 2180},
        {"date": "2025-09-15", "price": 2155},
        {"date": "2025-09-22", "price": 2200}
    ]
    result = {
        "crop_name": crop,
        "market_type": market_type,
        "location": location,
        "timeframe": timeframe,
        "unit": "INR/quintal",
        "latest_price": mock_series[-1]["price"],
        "series": mock_series
    }
    return jsonify(result)

@app.route('/api/weather', methods=['POST'])
def api_weather():
    data = request.get_json() or {}
    location = data.get('location', 'Ludhiana, Punjab')
    unit = data.get('unit', 'metric')

    current = {
        "location": location,
        "temp": 31 if unit == 'metric' else 88,
        "feels_like": 33 if unit == 'metric' else 91,
        "humidity": 62,
        "wind_kph": 12,
        "condition": "Partly Cloudy",
        "icon": "fa-cloud-sun"
    }

    forecast = [
        {"day": "Mon", "high": 33, "low": 25, "icon": "fa-cloud-sun", "chance_rain": 20},
        {"day": "Tue", "high": 34, "low": 26, "icon": "fa-sun", "chance_rain": 10},
        {"day": "Wed", "high": 32, "low": 25, "icon": "fa-cloud", "chance_rain": 15},
        {"day": "Thu", "high": 31, "low": 24, "icon": "fa-cloud-showers-heavy", "chance_rain": 40},
        {"day": "Fri", "high": 30, "low": 24, "icon": "fa-cloud-sun-rain", "chance_rain": 35}
    ]

    return jsonify({"current": current, "forecast": forecast, "unit": unit})

@app.route('/api/set_language', methods=['POST'])
def set_language():
    try:
        data = request.get_json() or {}
        lang = (data.get('lang') or '').strip().lower()
        if not lang:
            return jsonify({"error": "lang is required"}), 400
        resp = make_response(jsonify({"ok": True, "lang": lang}))
        max_age = 90 * 24 * 60 * 60  # 90 days
        resp.set_cookie('lang', lang, max_age=max_age, httponly=False, samesite='Lax')
        return resp
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)