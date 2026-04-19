# 📊 Market Insights API Guide

## Overview
The **Market Insights API** provides real-time crop market prices, price trends, regional variations, and market forecasts to help farmers make informed selling decisions.

---

## API Endpoint
```
POST /api/market-insights
```

---

## Request Examples

### 1. Get Price for a Specific Crop
```json
{
  "crop": "rice",
  "region": "tamil-nadu"
}
```

**Supported Crops:**
- `rice` - Rice/Paddy
- `wheat` - Wheat
- `tomato` - Tomato
- `potato` - Potato
- `onion` - Onion
- `cotton` - Cotton
- `sugarcane` - Sugarcane
- `groundnut` - Groundnut

**Supported Regions:**
- `tamil-nadu` (default)
- `punjab`
- `haryana`
- `maharashtra`
- `karnataka`
- `andhra-pradesh`
- `uttar-pradesh`
- `west-bengal`
- `madhya-pradesh`

---

## Response Format

### Individual Crop Response
```json
{
  "success": true,
  "data": {
    "crop": "RICE",
    "currentPrice": 4800,
    "regionalPrice": 4900,
    "unit": "₹/quintal",
    "priceChange": 2.5,
    "trend": "upward",
    "priceRange": {
      "min": 4600,
      "max": 5200
    },
    "selectedRegion": {
      "region": "tamil-nadu",
      "price": 4900,
      "city": "Chennai APMC",
      "quality": "A Grade"
    },
    "monthlyTrend": [
      { "month": "Jan", "price": 4650, "volume": 450000 },
      { "month": "Feb", "price": 4750, "volume": 480000 },
      ...
    ],
    "demandLevel": "High",
    "supplyLevel": "Moderate",
    "forecast": "Prices expected to remain stable. Summer harvest coming in May-June.",
    "marketAdvice": [
      "📈 Prices are rising - Good time for farmers to sell",
      "💰 Consider selling if you have surplus stock"
    ]
  }
}
```

### Market Overview Response (No crop specified)
```json
{
  "success": true,
  "data": {
    "type": "market-overview",
    "lastUpdated": "17/04/2026, 10:30:45 AM",
    "crops": [
      { "crop": "RICE", "currentPrice": 4800, "unit": "₹/quintal", "priceChange": 2.5, "trend": "upward", "demandLevel": "High" },
      ...
    ],
    "topRisers": [
      { "crop": "TOMATO", "priceChange": 8.5 },
      ...
    ],
    "topFallers": [
      { "crop": "POTATO", "priceChange": -3.2 },
      ...
    ]
  }
}
```

---

## Response Fields Explained

| Field | Description |
|-------|-------------|
| `currentPrice` | Current market price (national average) |
| `regionalPrice` | Price in selected region |
| `priceChange` | Percentage change from previous period |
| `trend` | Price direction: `upward`, `downward`, `slight-downward`, or `stable` |
| `priceRange` | Min and max price in current market |
| `demandLevel` | Market demand: `Very High`, `High`, `Medium`, `Low` |
| `supplyLevel` | Market supply: `High`, `Moderate`, `Low` |
| `marketAdvice` | AI-generated selling/holding recommendations |
| `forecast` | Price forecast and market outlook |
| `monthlyTrend` | Historical price and volume data (last 4 months) |

---

## Use Cases

### 1. Check Current Price Before Selling
```javascript
const response = await fetch('/api/market-insights', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    crop: 'tomato',
    region: 'tamil-nadu'
  })
});
const data = await response.json();
console.log('Best price:', data.data.regionalPrice + ' ' + data.data.unit);
console.log('Market advice:', data.data.marketAdvice);
```

### 2. Compare Prices Across Regions
```javascript
const regions = ['tamil-nadu', 'punjab', 'karnataka'];
for (let region of regions) {
  const response = await fetch('/api/market-insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ crop: 'rice', region })
  });
  const data = await response.json();
  console.log(`${region}: ${data.data.regionalPrice}`);
}
```

### 3. Get Market Overview
```javascript
const response = await fetch('/api/market-insights', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({})
});
const data = await response.json();
console.log('Top rising prices:', data.data.topRisers);
console.log('Top falling prices:', data.data.topFallers);
```

---

## Price Trends Interpretation

| Trend | Action | Reasoning |
|-------|--------|-----------|
| **📈 Upward** | **SELL NOW** | Prices rising, good opportunity to sell |
| **📉 Downward** | **HOLD** | Prices falling, wait for recovery |
| **➡️ Stable** | **CHOOSE TIMING** | No major pressure, decide based on personal needs |
| **Slight Downward** | **HOLD & MONITOR** | Minor decline, recovery likely soon |

---

## Market Tips for Farmers

1. **Monitor Weekly**: Check prices every week to spot trends early
2. **Compare Regions**: Prices vary by region; find the best market
3. **Watch Demand**: High demand = better selling opportunity
4. **Plan Harvest**: Sell when trend is upward and demand is high
5. **Use Forecast**: Read market outlook for future price expectations
6. **Group Selling**: Coordinate with other farmers for better bargaining power

---

## Integration with Other Modules

- **Combine with Crop Recommendations**: Recommend high-price crops
- **Use in Chatbot**: Reply to price queries automatically
- **Dashboard Widget**: Show trending prices to farmers
- **Email Reports**: Include market insights in crop reports

---

## Future Enhancements

- ✅ Price alerts (notify when price hits target)
- ✅ Historical data visualization (6-12 months)
- ✅ Commodity futures data
- ✅ Direct buyer connections
- ✅ Export price information
- ✅ Mobile app push notifications

---

**Last Updated:** April 17, 2026
**API Version:** 1.0
