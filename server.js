// ============================================
// AgriAI – Smart Farming Assistant Backend
// Node.js + Express Server with Dummy API Endpoints
// ============================================

const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const GITHUB_CALLBACK_URL = process.env.GITHUB_CALLBACK_URL || `http://localhost:${PORT}/auth/github/callback`;

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((cookies, cookie) => {
    const [name, ...rest] = cookie.trim().split('=');
    if (!name) return cookies;
    cookies[name] = rest.join('=');
    return cookies;
  }, {});
}

function createState() {
  return crypto.randomBytes(16).toString('hex');
}

// ============================================
// BASIC ACCESS CONTROL (Optional private share)
// ============================================
function requireAuth(req, res, next) {
  const { AUTH_USER, AUTH_PASS } = process.env;
  if (!AUTH_USER || !AUTH_PASS) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="AgriAI Secure Access"');
    return res.status(401).send('Unauthorized');
  }

  const encoded = authHeader.split(' ')[1] || '';
  const [user, pass] = Buffer.from(encoded, 'base64').toString().split(':');
  if (user === AUTH_USER && pass === AUTH_PASS) {
    return next();
  }

  res.setHeader('WWW-Authenticate', 'Basic realm="AgriAI Secure Access"');
  return res.status(401).send('Unauthorized');
}

app.use(requireAuth);

// ============================================
// NODEMAILER SETUP (Using Ethereal for testing)
// ============================================
let transporter;
async function createTransporter(retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`🌐 Creating Nodemailer Test Account (Attempt ${i + 1})...`);
      let testAccount = await nodemailer.createTestAccount();

      transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false, 
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      
      console.log('📧 Nodemailer Transporter Ready (Test Account)');
      console.log('👤 Test User:', testAccount.user);
      return; 
    } catch (err) {
      console.error(`❌ Attempt ${i + 1} failed:`, err.message);
      if (i === retries - 1) {
        console.error('⚠️ Could not initialize Nodemailer. Email features will be unavailable.');
      } else {
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }
  }
}
createTransporter();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// GitHub OAuth routes
app.get('/auth/github', (req, res) => {
  if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET) {
    return res.status(503).send('GitHub OAuth is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.');
  }

  const state = createState();
  res.cookie('github_oauth_state', state, { httpOnly: true, sameSite: 'lax' });

  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: GITHUB_CALLBACK_URL,
    scope: 'read:user user:email',
    state
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

app.get('/auth/github/callback', async (req, res) => {
  const { code, state } = req.query;
  const cookies = parseCookies(req.headers.cookie || '');
  const savedState = cookies.github_oauth_state;

  if (!code || !state || !savedState || state !== savedState) {
    return res.status(400).send('GitHub OAuth callback failed. Invalid state or missing code.');
  }

  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: GITHUB_CALLBACK_URL,
        state
      })
    });

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      return res.status(500).send('Failed to exchange GitHub OAuth code for access token.');
    }

    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'AgriAI'
      }
    });
    const githubUser = await userResponse.json();

    let email = githubUser.email;
    if (!email) {
      const emailResponse = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'AgriAI'
        }
      });
      const emails = await emailResponse.json();
      const primaryEmail = Array.isArray(emails) && emails.find(item => item.primary && item.verified);
      email = primaryEmail?.email || emails[0]?.email || `${githubUser.login}@github.com`;
    }

    const user = {
      email,
      name: githubUser.name || githubUser.login || 'GitHub User',
      role: 'user',
      github: true
    };

    res.clearCookie('github_oauth_state');
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>GitHub Login Success</title>
      </head>
      <body>
        <script>
          localStorage.setItem('agriAI_user', JSON.stringify(${JSON.stringify(user)}));
          window.location.href = '/';
        </script>
        <p>Signing in with GitHub...</p>
      </body>
      </html>
    `);
  } catch (error) {
    console.error('GitHub OAuth error:', error);
    res.status(500).send('GitHub OAuth failed.');
  }
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// ============================================
// API ENDPOINTS (Dummy Data for now)
// ============================================

// 1. Plant Prediction API
app.post('/api/predict-plant', (req, res) => {
  const plants = [
    {
      name: 'Tomato (Solanum lycopersicum)',
      type: 'Fruit Vegetable',
      growthStage: 'Flowering Stage',
      confidence: 94.7,
      careTips: [
        'Water deeply 2-3 times per week',
        'Provide 6-8 hours of direct sunlight',
        'Use stakes or cages for support',
        'Apply balanced fertilizer every 2 weeks',
        'Prune suckers for better fruit production'
      ]
    },
    {
      name: 'Rice (Oryza sativa)',
      type: 'Cereal Grain',
      growthStage: 'Tillering Stage',
      confidence: 91.2,
      careTips: [
        'Maintain 2-4 inches of standing water',
        'Apply nitrogen fertilizer at tillering',
        'Monitor for stem borers and leaf folders',
        'Ensure proper spacing between plants',
        'Drain field 2 weeks before harvest'
      ]
    },
    {
      name: 'Sunflower (Helianthus annuus)',
      type: 'Oilseed Crop',
      growthStage: 'Vegetative Stage',
      confidence: 88.5,
      careTips: [
        'Water deeply once a week',
        'Plant in full sun with well-drained soil',
        'Support tall varieties with stakes',
        'Space plants 6 inches apart',
        'Harvest when back of head turns brown'
      ]
    },
    {
      name: 'Maize (Zea mays)',
      type: 'Cereal Grain',
      growthStage: 'V6 Growth Stage',
      confidence: 92.3,
      careTips: [
        'Water 1-1.5 inches per week',
        'Side-dress with nitrogen at V6 stage',
        'Plant in blocks for wind pollination',
        'Control weeds early in season',
        'Harvest when silks turn brown'
      ]
    }
  ];

  const plant = plants[Math.floor(Math.random() * plants.length)];
  
  setTimeout(() => {
    res.json({ success: true, data: plant });
  }, 1500); // Simulate AI processing delay
});

// 2. Disease Detection API
app.post('/api/detect-disease', (req, res) => {
  const diseases = [
    {
      disease: 'Late Blight',
      severity: 'High',
      confidence: 96.2,
      cause: 'Fungus (Phytophthora infestans)',
      affectedParts: ['Leaves', 'Stems', 'Fruits'],
      symptoms: [
        'Dark water-soaked lesions on leaves',
        'White fuzzy growth on leaf undersides',
        'Brown spots on stems and fruits'
      ],
      chemical: {
        name: 'Mancozeb 75% WP',
        dosage: '2.5g per liter of water',
        frequency: 'Spray every 7 days',
        precaution: 'Wear protective gear during application'
      },
      organic: {
        name: 'Copper-based Bordeaux mixture',
        dosage: '1% solution spray',
        frequency: 'Apply every 10 days',
        additional: 'Remove and destroy infected parts immediately'
      }
    },
    {
      disease: 'Powdery Mildew',
      severity: 'Medium',
      confidence: 89.8,
      cause: 'Fungus (Erysiphe cichoracearum)',
      affectedParts: ['Leaves', 'Stems'],
      symptoms: [
        'White powdery coating on leaves',
        'Yellowing and curling of leaves',
        'Stunted plant growth'
      ],
      chemical: {
        name: 'Sulfur Dust 80% WP',
        dosage: '3g per liter of water',
        frequency: 'Spray every 10-14 days',
        precaution: 'Avoid spraying in temperatures above 30°C'
      },
      organic: {
        name: 'Neem oil spray',
        dosage: '5ml per liter of water',
        frequency: 'Apply weekly',
        additional: 'Improve air circulation around plants'
      }
    },
    {
      disease: 'Bacterial Leaf Spot',
      severity: 'Medium',
      confidence: 87.4,
      cause: 'Bacteria (Xanthomonas campestris)',
      affectedParts: ['Leaves', 'Fruits'],
      symptoms: [
        'Small dark spots with yellow halos',
        'Spots may merge forming large lesions',
        'Premature leaf drop'
      ],
      chemical: {
        name: 'Streptomycin Sulphate',
        dosage: '0.5g per liter of water',
        frequency: 'Spray every 7-10 days',
        precaution: 'Do not mix with alkaline fungicides'
      },
      organic: {
        name: 'Copper hydroxide spray',
        dosage: '2g per liter of water',
        frequency: 'Apply every 7 days',
        additional: 'Avoid overhead watering, use drip irrigation'
      }
    }
  ];

  const disease = diseases[Math.floor(Math.random() * diseases.length)];
  
  setTimeout(() => {
    res.json({ success: true, data: disease });
  }, 2000);
});

// 2.5 Soil Analysis API
app.post('/api/analyze-soil', (req, res) => {
  const { soilType, ph, moisture, crop } = req.body;
  
  const phVal = parseFloat(ph) || 7.0;
  let phStatus = 'Optimal';
  let amendments = [];
  let suitedCrops = [];
  
  // Base amendments based on pH
  if (phVal < 6.0) {
    phStatus = 'Acidic';
    amendments.push('Apply agricultural lime (calcium carbonate)');
  } else if (phVal > 7.5) {
    phStatus = 'Alkaline';
    amendments.push('Apply elemental sulfur or aluminum sulfate');
  } else {
    phStatus = 'Optimal';
    amendments.push('Maintain current balance');
  }

  // Soil-specific amendments and crops
  const normalizedSoil = (soilType || 'loamy').toLowerCase();
  if (normalizedSoil === 'sandy') {
    amendments.push('Apply compost or aged manure to improve water retention', 'Use biochar', 'Apply organic mulch');
    suitedCrops = ['Groundnut', 'Watermelon', 'Potato', 'Pearl Millet (Bajra)'];
  } else if (normalizedSoil === 'clay') {
    amendments.push('Apply gypsum to break down clay particles', 'Increase organic matter for aeration', 'Build raised beds');
    suitedCrops = ['Rice (Paddy)', 'Sugarcane', 'Cotton', 'Wheat'];
  } else if (normalizedSoil === 'silty' || normalizedSoil === 'silt') {
    amendments.push('Apply organic matter to improve structure', 'Avoid tilling when wet to prevent compaction', 'Use cover crops');
    suitedCrops = ['Lettuce', 'Broccoli', 'Carrot', 'Cabbage'];
  } else {
    // Loamy or other
    amendments.push('Add well-rotted manure', 'Apply balanced NPK fertilizer', 'Monitor nutrient levels');
    suitedCrops = ['Tomato', 'Maize', 'Wheat', 'Beans', 'Peppers'];
  }

  const analysisResult = {
    soilType: soilType || 'Loamy',
    phLevel: phVal,
    phStatus: phStatus,
    moisture: moisture || 'Moderate',
    nutrients: {
      nitrogen: Math.floor(Math.random() * 40) + 40,
      phosphorus: Math.floor(Math.random() * 30) + 50,
      potassium: Math.floor(Math.random() * 30) + 60
    },
    amendments: amendments,
    suitedCrops: suitedCrops
  };

  setTimeout(() => {
    res.json({ success: true, data: analysisResult });
  }, 1200);
});

// 3. Weather API
app.post('/api/get-weather', (req, res) => {
  const { location } = req.body;
  
  const weatherData = {
    location: location || 'Chennai, Tamil Nadu',
    temperature: Math.floor(Math.random() * 15) + 25,
    humidity: Math.floor(Math.random() * 30) + 55,
    rainProbability: Math.floor(Math.random() * 80) + 10,
    windSpeed: Math.floor(Math.random() * 20) + 5,
    uvIndex: Math.floor(Math.random() * 8) + 3,
    condition: ['Partly Cloudy', 'Sunny', 'Light Rain', 'Overcast', 'Clear Sky'][Math.floor(Math.random() * 5)],
    forecast: [
      { day: 'Tomorrow', temp: Math.floor(Math.random() * 10) + 26, condition: 'Sunny' },
      { day: 'Day 3', temp: Math.floor(Math.random() * 10) + 24, condition: 'Cloudy' },
      { day: 'Day 4', temp: Math.floor(Math.random() * 10) + 25, condition: 'Rain' }
    ]
  };

  // Generate farming advice based on weather
  const advice = [];
  if (weatherData.rainProbability > 60) {
    advice.push('🌧️ High rain expected – delay spraying pesticides');
    advice.push('💧 Reduce irrigation as natural rainfall will suffice');
  } else if (weatherData.rainProbability < 30) {
    advice.push('☀️ Low rain probability – ensure adequate irrigation');
    advice.push('🌱 Good time for applying fertilizers');
  }
  
  if (weatherData.temperature > 35) {
    advice.push('🔥 High temperature – provide shade for sensitive crops');
    advice.push('💦 Increase watering frequency, water early morning');
  } else if (weatherData.temperature < 20) {
    advice.push('❄️ Low temperature – protect crops from frost');
  } else {
    advice.push('✅ Good temperature for most crop activities');
  }

  if (weatherData.humidity > 80) {
    advice.push('⚠️ High humidity – watch for fungal diseases');
  } else {
    advice.push('🌿 Good time for irrigation and field activities');
  }

  weatherData.farmingAdvice = advice;

  setTimeout(() => {
    res.json({ success: true, data: weatherData });
  }, 1000);
});

// 4. Crop Recommendation API
app.post('/api/recommend-crop', (req, res) => {
  const { soilType, season, location } = req.body;

  const recommendations = {
    'clay-summer': [
      { crop: 'Rice (Paddy)', seeds: 'IR-64, Ponni, BPT-5204', tips: 'Ideal for waterlogged clay soils. Transplant seedlings at 2-3 leaf stage.', yield: '4-6 tons/hectare' },
      { crop: 'Cotton', seeds: 'Bt Cotton, Suraj, NH-44', tips: 'Requires well-drained clay. Ridge planting recommended.', yield: '2-3 tons/hectare' },
      { crop: 'Sugarcane', seeds: 'Co-86032, CoC-671', tips: 'Deep clay soil is ideal. Plant setts in furrows.', yield: '80-100 tons/hectare' }
    ],
    'clay-winter': [
      { crop: 'Wheat', seeds: 'HD-2967, PBW-343', tips: 'Sow in November. Irrigate every 20-25 days.', yield: '3-5 tons/hectare' },
      { crop: 'Mustard', seeds: 'Pusa Bold, Varuna', tips: 'Light irrigation at flowering stage. Sow in rows.', yield: '1.2-1.8 tons/hectare' },
      { crop: 'Chickpea (Gram)', seeds: 'JAKI-9218, Vijay', tips: 'Minimal irrigation needed. Inoculate seeds with Rhizobium.', yield: '1.5-2 tons/hectare' }
    ],
    'sandy-summer': [
      { crop: 'Groundnut', seeds: 'TMV-2, JL-24', tips: 'Sandy soil is perfect for groundnuts. Apply gypsum at flowering.', yield: '1.5-2.5 tons/hectare' },
      { crop: 'Pearl Millet (Bajra)', seeds: 'HHB-67, ICTP-8203', tips: 'Drought-tolerant crop. Thin seedlings at 15 days.', yield: '2-3 tons/hectare' },
      { crop: 'Watermelon', seeds: 'Sugar Baby, Crimson Sweet', tips: 'Sandy soil with good drainage. Provide drip irrigation.', yield: '25-40 tons/hectare' }
    ],
    'sandy-winter': [
      { crop: 'Potato', seeds: 'Kufri Jyoti, Kufri Pukhraj', tips: 'Use seed tubers of 30-40g. Ridge planting at 60cm spacing.', yield: '20-30 tons/hectare' },
      { crop: 'Carrot', seeds: 'Pusa Kesar, Nantes', tips: 'Deep sandy loam preferred. Thin to 5cm spacing.', yield: '15-25 tons/hectare' },
      { crop: 'Cumin', seeds: 'Gujarat Cumin-4, RZ-19', tips: 'Light irrigation only. Avoid waterlogging.', yield: '0.5-0.8 tons/hectare' }
    ],
    'loamy-summer': [
      { crop: 'Maize (Corn)', seeds: 'DHM-117, HQPM-1', tips: 'Loamy soil is ideal for maize. Plant in rows 60cm apart.', yield: '5-8 tons/hectare' },
      { crop: 'Soybean', seeds: 'JS-335, JS-9560', tips: 'Inoculate seeds with Rhizobium. Sow in June-July.', yield: '2-3 tons/hectare' },
      { crop: 'Tomato', seeds: 'Pusa Ruby, Arka Vikas', tips: 'Transplant 4-week seedlings. Stake plants for support.', yield: '30-50 tons/hectare' }
    ],
    'loamy-winter': [
      { crop: 'Wheat', seeds: 'HD-3086, WH-1105', tips: 'Loamy soil retains ideal moisture. Apply 5 irrigations.', yield: '4-6 tons/hectare' },
      { crop: 'Peas', seeds: 'Arkel, Azad P-1', tips: 'Sow in October-November. Provide trellis support.', yield: '8-12 tons/hectare' },
      { crop: 'Cauliflower', seeds: 'Pusa Snowball, Early Kunwari', tips: 'Transplant at 4 weeks. Apply boron to prevent hollow stems.', yield: '15-25 tons/hectare' }
    ],
    'silty-summer': [
      { crop: 'Cabbage', seeds: 'Pusa Drumhead, Golden Acre', tips: 'Silt soil holds moisture well. Apply nitrogen top-dressing.', yield: '20-30 tons/hectare' },
      { crop: 'Broccoli', seeds: 'Pusa Broccoli-1, Fiesta', tips: 'Rich silt is ideal. Keep soil consistently moist.', yield: '10-15 tons/hectare' },
      { crop: 'Soybean', seeds: 'JS-335, JS-9560', tips: 'Silt provides good aeration. Ensure seed treatment.', yield: '2.5-3.5 tons/hectare' }
    ],
    'silty-winter': [
      { crop: 'Lettuce', seeds: 'Great Lakes, Grand Rapids', tips: 'Silt soil promotes fast growth. Harvest when heads are firm.', yield: '15-20 tons/hectare' },
      { crop: 'Onion', seeds: 'Agrifound Dark Red, Pusa Red', tips: 'Silt loam is perfect. Ensure good drainage.', yield: '25-30 tons/hectare' },
      { crop: 'Garlic', seeds: 'G-282, Yamuna Safed', tips: 'Plant cloves in October. Silt ensures large bulbs.', yield: '10-12 tons/hectare' }
    ]
  };

  const key = `${(soilType || 'loamy').toLowerCase()}-${(season || 'summer').toLowerCase()}`;
  const crops = recommendations[key] || recommendations['loamy-summer'];

  setTimeout(() => {
    res.json({
      success: true,
      data: {
        soilType: soilType || 'Loamy',
        season: season || 'Summer',
        location: location || 'General',
        recommendations: crops
      }
    });
  }, 1200);
});

// 5. Dashboard Data API
app.get('/api/dashboard', (req, res) => {
  const dashboardData = {
    crops: [
      {
        name: 'Rice (Paddy)',
        field: 'Field A - 2.5 acres',
        growthStage: 'Tillering',
        progress: 45,
        wateringSchedule: 'Every 3 days',
        nextWatering: 'Tomorrow, 6:00 AM',
        harvestEstimate: '85 days remaining',
        health: 'Good',
        alerts: [
          { type: 'warning', message: 'Stem borer activity detected nearby' },
          { type: 'info', message: 'Apply 2nd dose of urea this week' }
        ]
      },
      {
        name: 'Tomato',
        field: 'Field B - 1 acre',
        growthStage: 'Flowering',
        progress: 62,
        wateringSchedule: 'Daily drip irrigation',
        nextWatering: 'Today, 5:30 PM',
        harvestEstimate: '35 days remaining',
        health: 'Moderate',
        alerts: [
          { type: 'danger', message: 'Early signs of leaf blight detected!' },
          { type: 'info', message: 'Stake plants for better support' }
        ]
      },
      {
        name: 'Groundnut',
        field: 'Field C - 3 acres',
        growthStage: 'Pod Formation',
        progress: 78,
        wateringSchedule: 'Every 5 days',
        nextWatering: 'In 2 days',
        harvestEstimate: '20 days remaining',
        health: 'Excellent',
        alerts: [
          { type: 'success', message: 'Crop is growing well, no issues detected' },
          { type: 'info', message: 'Apply gypsum for better pod filling' }
        ]
      }
    ],
    summary: {
      totalFields: 3,
      totalArea: '6.5 acres',
      activeCrops: 3,
      nextHarvest: '20 days (Groundnut)'
    }
  };

  res.json({ success: true, data: dashboardData });
});

// 6. Chatbot API
app.post('/api/chat', (req, res) => {
  const { message } = req.body;
  const lowerMsg = (message || '').toLowerCase();

  let reply = '';

  if (lowerMsg.includes('hello') || lowerMsg.includes('hi') || lowerMsg.includes('hey')) {
    reply = "Hello! 👋 Welcome to AgriAI. I'm your smart farming assistant. How can I help you today? You can ask me about crops, diseases, weather, or farming tips!";
  } else if (lowerMsg.includes('crop') && lowerMsg.includes('recommend')) {
    reply = "For crop recommendations, I need to know your soil type, season, and location. You can use our Crop Recommendation tool in the Features section for detailed suggestions! 🌾";
  } else if (lowerMsg.includes('disease') || lowerMsg.includes('pest')) {
    reply = "To detect plant diseases, upload a clear photo of the affected leaf or plant part in our Disease Detection section. I can identify common diseases and suggest both chemical and organic treatments! 🔬";
  } else if (lowerMsg.includes('weather') || lowerMsg.includes('rain') || lowerMsg.includes('temperature')) {
    reply = "Check our Weather section for real-time updates! Enter your location to get temperature, humidity, rain probability, and personalized farming advice. 🌦️";
  } else if (lowerMsg.includes('water') || lowerMsg.includes('irrigat')) {
    reply = "Watering tips: Most vegetables need 1-2 inches of water per week. Water early morning to reduce evaporation. Consider drip irrigation for water efficiency! 💧";
  } else if (lowerMsg.includes('fertiliz') || lowerMsg.includes('nutrient')) {
    reply = "For fertilizers, always do a soil test first. Generally: N-P-K ratio of 10:26:26 for planting, and urea (46:0:0) for nitrogen top-dressing. Organic options include vermicompost and bone meal. 🧪";
  } else if (lowerMsg.includes('organic') || lowerMsg.includes('natural')) {
    reply = "Great interest in organic farming! Key practices: composting, crop rotation, neem-based pesticides, vermicompost, and bio-fertilizers like Rhizobium. It improves soil health long-term! 🍀";
  } else if (lowerMsg.includes('harvest')) {
    reply = "Harvest timing is crucial! Check crop maturity signs: grain hardness for cereals, color change for fruits. Harvest in dry weather and early morning for best quality. 🌾";
  } else if (lowerMsg.includes('soil')) {
    reply = "Soil health is fundamental! Types: Clay (heavy, retains water), Sandy (light, drains fast), Loamy (ideal, balanced). Get your soil tested for pH, NPK levels, and organic carbon. 🏔️";
  } else if (lowerMsg.includes('market') || lowerMsg.includes('price') || lowerMsg.includes('sell')) {
    reply = "Great question about market prices! 💹 I can help you with current crop prices, regional price variations, price trends, and market forecasts. Use our Market Insights feature to check prices for rice, wheat, tomato, potato, onion, cotton, sugarcane, groundnut, and more! Tell me which crop you're interested in. 📊";
  } else if (lowerMsg.includes('profit') || lowerMsg.includes('income') || lowerMsg.includes('earning')) {
    reply = "For better profits, focus on: 1) Choosing high-demand crops 2) Monitoring market prices via our Market Insights 3) Reducing costs with efficient farming 4) Selling at the right time when prices peak. Check our Market Insights for current trends! 💰";
  } else if (lowerMsg.includes('thank')) {
    reply = "You're welcome! Happy farming! 🌱 Feel free to ask anytime. Remember: Smart farming starts with smart decisions!";
  } else {
    reply = "That's a great question! I can help with crop recommendations, disease detection, weather updates, market insights, soil analysis, and general farming tips. Try asking about any of these topics! 🌿";
  }

  setTimeout(() => {
    res.json({ success: true, reply });
  }, 800);
});

// 6.5 Market Insights API
app.post('/api/market-insights', (req, res) => {
  const { crop, region } = req.body;

  // Market data for Indian crops (as of current market rates)
  const marketData = {
    'rice': {
      currentPrice: 4800,
      unit: '₹/quintal',
      priceChange: 2.5,
      trend: 'upward',
      minPrice: 4600,
      maxPrice: 5200,
      marketRegions: {
        'tamil-nadu': { price: 4900, city: 'Chennai APMC', quality: 'A Grade' },
        'punjab': { price: 5000, city: 'Mandi Shahpur', quality: 'Premium' },
        'west-bengal': { price: 4700, city: 'Siliguri Market', quality: 'A Grade' },
        'haryana': { price: 4950, city: 'Hisar Mandi', quality: 'A Grade' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 4650, volume: 450000 },
        { month: 'Feb', price: 4750, volume: 480000 },
        { month: 'Mar', price: 4800, volume: 510000 },
        { month: 'Apr', price: 4850, volume: 520000 }
      ],
      forecast: 'Prices expected to remain stable. Summer harvest coming in May-June.',
      demandLevel: 'High',
      supplyLevel: 'Moderate'
    },
    'wheat': {
      currentPrice: 2600,
      unit: '₹/quintal',
      priceChange: -1.2,
      trend: 'slight-downward',
      minPrice: 2400,
      maxPrice: 2800,
      marketRegions: {
        'punjab': { price: 2650, city: 'Ludhiana Mandi', quality: 'Premium' },
        'haryana': { price: 2620, city: 'Karnal Market', quality: 'A Grade' },
        'rajasthan': { price: 2580, city: 'Bhilwara Mandi', quality: 'A Grade' },
        'uttar-pradesh': { price: 2600, city: 'Meerut APMC', quality: 'A Grade' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 2750, volume: 680000 },
        { month: 'Feb', price: 2700, volume: 620000 },
        { month: 'Mar', price: 2650, volume: 580000 },
        { month: 'Apr', price: 2600, volume: 540000 }
      ],
      forecast: 'Prices declining due to new crop arrivals. Expect further drop by May.',
      demandLevel: 'Medium',
      supplyLevel: 'High'
    },
    'tomato': {
      currentPrice: 1200,
      unit: '₹/100kg',
      priceChange: 8.5,
      trend: 'upward',
      minPrice: 900,
      maxPrice: 1400,
      marketRegions: {
        'tamil-nadu': { price: 1250, city: 'Vellore Market', quality: 'Fresh' },
        'karnataka': { price: 1180, city: 'Bengaluru APMC', quality: 'Extra Fresh' },
        'maharashtra': { price: 1300, city: 'Pimpalgaon Nashik', quality: 'Premium' },
        'punjab': { price: 1100, city: 'Kandi Market', quality: 'Fresh' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 900, volume: 240000 },
        { month: 'Feb', price: 1050, volume: 260000 },
        { month: 'Mar', price: 1150, volume: 280000 },
        { month: 'Apr', price: 1200, volume: 290000 }
      ],
      forecast: 'Seasonal peak due to low production. Prices may moderate by May.',
      demandLevel: 'Very High',
      supplyLevel: 'Low'
    },
    'potato': {
      currentPrice: 1800,
      unit: '₹/quintal',
      priceChange: -3.2,
      trend: 'downward',
      minPrice: 1500,
      maxPrice: 2100,
      marketRegions: {
        'punjab': { price: 1850, city: 'Abohar Market', quality: 'A Grade' },
        'himachal-pradesh': { price: 1900, city: 'Shimla Mandi', quality: 'Fresh' },
        'uttar-pradesh': { price: 1750, city: 'Agra Market', quality: 'A Grade' },
        'west-bengal': { price: 1800, city: 'Kolkata Mandi', quality: 'A Grade' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 2050, volume: 520000 },
        { month: 'Feb', price: 1950, volume: 510000 },
        { month: 'Mar', price: 1880, volume: 490000 },
        { month: 'Apr', price: 1800, volume: 480000 }
      ],
      forecast: 'Stable prices with slight decline expected as new crop supplies increase.',
      demandLevel: 'Medium',
      supplyLevel: 'High'
    },
    'onion': {
      currentPrice: 2200,
      unit: '₹/quintal',
      priceChange: 5.8,
      trend: 'upward',
      minPrice: 1800,
      maxPrice: 2800,
      marketRegions: {
        'maharashtra': { price: 2300, city: 'Lasalgaon Mandi', quality: 'Premium' },
        'karnataka': { price: 2150, city: 'Belgaum Market', quality: 'A Grade' },
        'madhya-pradesh': { price: 2200, city: 'Indore Mandi', quality: 'A Grade' },
        'andhra-pradesh': { price: 2100, city: 'Kurnool Market', quality: 'Fresh' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 2000, volume: 380000 },
        { month: 'Feb', price: 2080, volume: 400000 },
        { month: 'Mar', price: 2150, volume: 410000 },
        { month: 'Apr', price: 2200, volume: 425000 }
      ],
      forecast: 'Rising trend due to approaching off-season. Prices may stabilize post-May.',
      demandLevel: 'Very High',
      supplyLevel: 'Medium'
    },
    'cotton': {
      currentPrice: 6500,
      unit: '₹/100kg',
      priceChange: 1.5,
      trend: 'upward',
      minPrice: 5800,
      maxPrice: 7200,
      marketRegions: {
        'maharashtra': { price: 6600, city: 'Parbhani Market', quality: 'Premium' },
        'andhra-pradesh': { price: 6400, city: 'Warangal Mandi', quality: 'A Grade' },
        'karnataka': { price: 6350, city: 'Raichur Market', quality: 'A Grade' },
        'tamil-nadu': { price: 6500, city: 'Coimbatore APMC', quality: 'A Grade' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 6100, volume: 180000 },
        { month: 'Feb', price: 6250, volume: 190000 },
        { month: 'Mar', price: 6350, volume: 200000 },
        { month: 'Apr', price: 6500, volume: 215000 }
      ],
      forecast: 'Global prices supporting domestic market. Stable range expected.',
      demandLevel: 'High',
      supplyLevel: 'Moderate'
    },
    'sugarcane': {
      currentPrice: 4200,
      unit: '₹/100kg',
      priceChange: 0.8,
      trend: 'stable',
      minPrice: 3800,
      maxPrice: 4500,
      marketRegions: {
        'maharashtra': { price: 4300, city: 'Sugar Factory Gate', quality: 'Premium' },
        'uttar-pradesh': { price: 4200, city: 'Kanpur Mill Area', quality: 'A Grade' },
        'karnataka': { price: 4100, city: 'Belgaum Factory', quality: 'A Grade' },
        'tamil-nadu': { price: 4150, city: 'Tirunelveli Mandi', quality: 'Fresh' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 4250, volume: 450000 },
        { month: 'Feb', price: 4240, volume: 460000 },
        { month: 'Mar', price: 4220, volume: 470000 },
        { month: 'Apr', price: 4200, volume: 480000 }
      ],
      forecast: 'Government support price maintains stability. No major fluctuations expected.',
      demandLevel: 'High',
      supplyLevel: 'High'
    },
    'groundnut': {
      currentPrice: 5600,
      unit: '₹/quintal',
      priceChange: 2.1,
      trend: 'upward',
      minPrice: 4800,
      maxPrice: 6400,
      marketRegions: {
        'andhra-pradesh': { price: 5700, city: 'Tirupati Market', quality: 'A Grade' },
        'tamil-nadu': { price: 5550, city: 'Nagercoil Mandi', quality: 'Premium' },
        'karnataka': { price: 5650, city: 'Davangere Market', quality: 'A Grade' },
        'maharashtra': { price: 5600, city: 'Sangli Market', quality: 'A Grade' }
      },
      monthlyTrend: [
        { month: 'Jan', price: 5200, volume: 210000 },
        { month: 'Feb', price: 5350, volume: 225000 },
        { month: 'Mar', price: 5480, volume: 240000 },
        { month: 'Apr', price: 5600, volume: 255000 }
      ],
      forecast: 'Export demand sustaining prices. Expect steady market through May.',
      demandLevel: 'High',
      supplyLevel: 'Low'
    }
  };

  // Get specific crop data or all crops
  const cropName = (crop || '').toLowerCase();
  const selectedRegion = (region || 'tamil-nadu').toLowerCase();

  let responseData;

  if (cropName && marketData[cropName]) {
    const cropMarket = marketData[cropName];
    let regionalPrice = cropMarket.marketRegions[selectedRegion];
    
    // Fallback if region not found
    if (!regionalPrice) {
      regionalPrice = cropMarket.marketRegions['tamil-nadu'] || Object.values(cropMarket.marketRegions)[0];
    }

    responseData = {
      crop: cropName.toUpperCase(),
      currentPrice: cropMarket.currentPrice,
      regionalPrice: regionalPrice?.price || cropMarket.currentPrice,
      unit: cropMarket.unit,
      priceChange: cropMarket.priceChange,
      trend: cropMarket.trend,
      priceRange: {
        min: cropMarket.minPrice,
        max: cropMarket.maxPrice
      },
      marketRegions: cropMarket.marketRegions,
      selectedRegion: {
        region: selectedRegion,
        ...(regionalPrice || {})
      },
      monthlyTrend: cropMarket.monthlyTrend,
      demandLevel: cropMarket.demandLevel,
      supplyLevel: cropMarket.supplyLevel,
      forecast: cropMarket.forecast,
      marketAdvice: generateMarketAdvice(cropMarket.trend, cropMarket.demandLevel)
    };
  } else {
    // Return all crops overview
    const allCropsOverview = Object.entries(marketData).map(([key, data]) => ({
      crop: key.toUpperCase(),
      currentPrice: data.currentPrice,
      unit: data.unit,
      priceChange: data.priceChange,
      trend: data.trend,
      demandLevel: data.demandLevel
    }));

    responseData = {
      type: 'market-overview',
      lastUpdated: new Date().toLocaleString('en-IN'),
      crops: allCropsOverview,
      topRisers: allCropsOverview
        .sort((a, b) => b.priceChange - a.priceChange)
        .slice(0, 3),
      topFallers: allCropsOverview
        .sort((a, b) => a.priceChange - b.priceChange)
        .slice(0, 3)
    };
  }

  setTimeout(() => {
    res.json({ success: true, data: responseData });
  }, 1000);
});

// Helper function for market advice
function generateMarketAdvice(trend, demandLevel) {
  let advice = [];

  if (trend === 'upward') {
    advice.push('📈 Prices are rising - Good time for farmers to sell');
    advice.push('💰 Consider selling if you have surplus stock');
  } else if (trend === 'downward') {
    advice.push('📉 Prices are declining - Hold stock if possible');
    advice.push('🔄 Wait for market recovery before selling');
  } else {
    advice.push('➡️ Market is stable - Choose timing based on your needs');
    advice.push('📊 Monitor trends before making decisions');
  }

  if (demandLevel === 'Very High') {
    advice.push('🔥 Demand is very high - Excellent selling opportunity!');
  } else if (demandLevel === 'High') {
    advice.push('👍 Good demand in market - Favorable conditions');
  } else {
    advice.push('⚠️ Moderate demand - Plan sales strategically');
  }

  return advice;
}

// 7. Authentication API
app.post('/api/login', (req, res) => {
  const { email, password, type } = req.body;

  // Admin login check
  if (email === 'sudharsan9001@gmail.com' && password === '88254116@') {
    return res.json({ 
      success: true, 
      user: { email, role: 'admin', name: 'Admin Sudharsan' },
      token: 'mock-admin-jwt-token'
    });
  }

  // Google/GitHub/General user mock login
  if (type === 'google' || type === 'github' || (email && !password)) {
    return res.json({ 
      success: true, 
      user: { email: email || (type === 'github' ? 'github-user@example.com' : 'user@example.com'), role: 'user', name: type === 'github' ? 'GitHub Farmer' : 'AgriAI User' },
      token: 'mock-auth-jwt-token'
    });
  }

  res.status(401).json({ success: false, message: 'Invalid credentials. Please check your email and password.' });
});

// 8. Send Report Email API
app.post('/api/send-email-report', async (req, res) => {
  const { email, reportType, reportData } = req.body;

  if (!email || !reportData) {
    return res.status(400).json({ success: false, message: 'Email and report data are required' });
  }

  if (!transporter) {
    return res.status(503).json({ success: false, message: 'Email service is still initializing. Please try again in a few seconds.' });
  }

  try {
    let subject = reportType === 'soil' ? 'AgriAI Soil Analysis Report' : 
                 (reportType === 'full' ? 'AgriAI Full Farming Report' : 'AgriAI Crop Recommendation');
    
    let htmlBody = '';
    let textContent = '';

    if (reportType === 'soil') {
      textContent = `🌱 AgriAI Soil Analysis Report\n\nSoil Type: ${reportData.soilType}\npH: ${reportData.phLevel}\nMoisture: ${reportData.moisture}\n\nAmendments: ${reportData.amendments.join(', ')}`;
      htmlBody = `
        <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #e1e8ed; border-radius: 12px; padding: 25px; background: #ffffff;">
          <h2 style="color: #2e7d32; display: flex; align-items: center; margin-top: 0;">🌱 AgriAI Soil Analysis Report</h2>
          <hr style="border: 0; border-top: 1px solid #e1e8ed; margin: 20px 0;">
          <p><strong>Soil Type:</strong> ${reportData.soilType}</p>
          <p><strong>pH Level:</strong> ${reportData.phLevel} (${reportData.phStatus})</p>
          <p><strong>Moisture:</strong> ${reportData.moisture}</p>
          <div style="background: #f1f8e9; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <h4 style="color: #33691e; margin: 0 0 10px 0;">✅ Recommended Amendments</h4>
            <ul style="margin: 0; padding-left: 20px;">
              ${reportData.amendments.map(a => `<li>${a}</li>`).join('')}
            </ul>
          </div>
          <p><strong>🌿 Suited Crops:</strong> ${reportData.suitedCrops.join(', ')}</p>
          <footer style="margin-top: 25px; font-size: 0.85rem; color: #78909c; text-align: center;">Generated via AgriAI Smart Farming Assistant</footer>
        </div>
      `;
    } else if (reportType === 'full') {
      const { soil, weather, crops } = reportData;
      textContent = `🌱 AgriAI Full Farming Report\n\nConsolidated analysis for your field.`;
      
      htmlBody = `
        <div style="font-family: sans-serif; max-width: 700px; margin: 0 auto; border: 1px solid #e1e8ed; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #1b5e20, #4caf50); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px;">🌾 Full Farming Report</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">Consolidated Insights for Optimal Growth</p>
          </div>
          
          <div style="padding: 30px; background: #fff;">
            <!-- Soil Section -->
            ${soil ? `
            <section style="margin-bottom: 30px;">
              <h3 style="color: #2e7d32; border-bottom: 2px solid #f1f8e9; padding-bottom: 8px; margin-bottom: 15px;">🧪 Soil Analysis</h3>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <p><strong>Type:</strong> ${soil.soilType}</p>
                <p><strong>pH:</strong> ${soil.phLevel} (${soil.phStatus})</p>
                <p><strong>Moisture:</strong> ${soil.moisture}</p>
              </div>
              <p><strong>Amendments:</strong> ${soil.amendments.join(', ')}</p>
            </section>` : ''}

            <!-- Weather Section -->
            ${weather ? `
            <section style="margin-bottom: 30px;">
              <h3 style="color: #0277bd; border-bottom: 2px solid #e1f5fe; padding-bottom: 8px; margin-bottom: 15px;">🌤️ Weather Insights</h3>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <p><strong>Temp:</strong> ${weather.temperature}°C</p>
                <p><strong>Humidity:</strong> ${weather.humidity}%</p>
                <p><strong>Rain Prob:</strong> ${weather.rainProbability}%</p>
              </div>
              <p style="background: #e1f5fe; padding: 12px; border-radius: 8px; color: #01579b;"><strong>Advice:</strong> ${weather.farmingAdvice ? weather.farmingAdvice.join(' | ') : 'No advice available'}</p>
            </section>` : ''}

            <!-- Crops Section -->
            ${crops ? `
            <section style="margin-bottom: 30px;">
              <h3 style="color: #ef6c00; border-bottom: 2px solid #fff3e0; padding-bottom: 8px; margin-bottom: 15px;">🌾 Recommended Crops</h3>
              <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 15px;">
                ${(crops.recommendations || crops).map(c => `<span style="background: #fff3e0; color: #e65100; padding: 5px 12px; border-radius: 20px; font-weight: bold; font-size: 0.9rem;">${c.crop}</span>`).join('')}
              </div>
              <p style="font-size: 0.9rem; color: #555;">Detailed yield information and seed requirements have been optimized for your specific soil type and seasonal window.</p>
            </section>` : ''}

            <div style="text-align: center; margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px;">
              <p style="color: #888; font-size: 13px;">This report was generated automatically based on your AgriAI Smart Farming Assistant data.</p>
              <img src="https://via.placeholder.com/150x40?text=AgriAI+Logo" alt="AgriAI" style="margin-top: 10px; opacity: 0.5;">
            </div>
          </div>
        </div>
      `;
    } else {
      textContent = `🌾 AgriAI Crop Recommendation\n\nCrop: ${reportData.crop}\nYield: ${reportData.yield}\n\nTips: ${reportData.tips}`;
      htmlBody = `
        <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #e1e8ed; border-radius: 12px; padding: 25px; background: #ffffff;">
          <h2 style="color: #ef6c00; margin-top: 0;">🌾 Crop Recommendation</h2>
          <hr style="border: 0; border-top: 1px solid #e1e8ed; margin: 20px 0;">
          <div style="background: #fff3e0; padding: 20px; border-radius: 12px; text-align: center; margin-bottom: 20px;">
            <p style="margin: 0; font-size: 1.1rem; color: #e65100;"><strong>Recommended Crop</strong></p>
            <h1 style="margin: 10px 0; color: #bf360c;">${reportData.crop}</h1>
          </div>
          <p><strong>Seeds Required:</strong> ${reportData.seeds}</p>
          <p><strong>Estimated Yield:</strong> ${reportData.yield}</p>
          <div style="padding: 15px; border-left: 4px solid #ef6c00; background: #fafafa; margin: 15px 0;">
            <h4 style="margin: 0 0 5px 0;">💡 Expert Tips</h4>
            <p style="margin: 0; color: #555;">${reportData.tips}</p>
          </div>
          <footer style="margin-top: 25px; font-size: 0.85rem; color: #78909c; text-align: center;">Generated via AgriAI Smart Farming Assistant</footer>
        </div>
      `;
    }

    // Send mail with transport object
    let info = await transporter.sendMail({
      from: '"AgriAI Assistant" <noreply@agriai.com>',
      to: email,
      subject: subject,
      text: textContent,
      html: htmlBody,
    });

    console.log("Message sent: %s", info.messageId);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    console.log("Preview URL: %s", previewUrl);

    res.json({ 
      success: true, 
      message: 'Full Farming Report sent successfully!', 
      preview: previewUrl 
    });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ success: false, message: 'Failed to send report' });
  }
});

// Serve index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🌱 AgriAI Server running at http://localhost:${PORT}`);
  console.log(`📡 API endpoints ready at http://localhost:${PORT}/api/\n`);
});
