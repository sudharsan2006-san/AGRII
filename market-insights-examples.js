/**
 * Market Insights API - Usage Examples
 * File: examples/market-insights-examples.js
 * 
 * This file shows practical examples of how to use the Market Insights API
 */

// ============================================
// Example 1: Get Price for a Single Crop
// ============================================
async function getCropPrice(crop, region = 'tamil-nadu') {
  try {
    const response = await fetch('/api/market-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop, region })
    });

    const result = await response.json();
    
    if (result.success) {
      const data = result.data;
      console.log(`\n📊 Market Price for ${data.crop}`);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      console.log(`Current Price: ${data.currentPrice} ${data.unit}`);
      console.log(`Regional Price (${data.selectedRegion.region}): ${data.selectedRegion.price} ${data.unit}`);
      console.log(`Quality: ${data.selectedRegion.quality}`);
      console.log(`Market: ${data.selectedRegion.city}`);
      console.log(`Price Change: ${data.priceChange > 0 ? '📈' : '📉'} ${data.priceChange}%`);
      console.log(`Trend: ${data.trend}`);
      console.log(`Price Range: ${data.priceRange.min} - ${data.priceRange.max} ${data.unit}`);
      console.log(`Demand: ${data.demandLevel} | Supply: ${data.supplyLevel}`);
      console.log(`\n💡 Advice:`);
      data.marketAdvice.forEach(advice => console.log(`   ${advice}`));
      console.log(`\n📋 Forecast: ${data.forecast}`);
      
      return data;
    }
  } catch (error) {
    console.error('Error fetching market data:', error);
  }
}

// ============================================
// Example 2: Compare Prices Across Regions
// ============================================
async function comparePricesAcrossRegions(crop) {
  const regions = ['tamil-nadu', 'punjab', 'karnataka', 'maharashtra', 'andhra-pradesh'];
  const prices = [];

  for (const region of regions) {
    try {
      const response = await fetch('/api/market-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crop, region })
      });

      const result = await response.json();
      if (result.success) {
        prices.push({
          region: result.data.selectedRegion.region,
          price: result.data.selectedRegion.price,
          city: result.data.selectedRegion.city
        });
      }
    } catch (error) {
      console.error(`Error fetching data for ${region}:`, error);
    }
  }

  // Sort by price (highest first)
  prices.sort((a, b) => b.price - a.price);

  console.log(`\n🌾 ${crop.toUpperCase()} - Price Comparison Across Regions`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  prices.forEach((item, index) => {
    const emoji = index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉';
    console.log(`${emoji} ${item.region.padEnd(20)} ₹${item.price} (${item.city})`);
  });

  const bestPrice = prices[0];
  console.log(`\n✅ Best Price: ₹${bestPrice.price} in ${bestPrice.region} at ${bestPrice.city}`);
  
  return prices;
}

// ============================================
// Example 3: Find Top Gainers & Losers
// ============================================
async function getMarketOverview() {
  try {
    const response = await fetch('/api/market-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });

    const result = await response.json();
    
    if (result.success && result.data.type === 'market-overview') {
      const data = result.data;
      
      console.log(`\n📊 Market Overview - ${data.lastUpdated}`);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      
      console.log(`\n🔥 TOP RISERS (Best to Sell):`);
      data.topRisers.forEach((crop, idx) => {
        console.log(`  ${idx + 1}. ${crop.crop.padEnd(15)} +${crop.priceChange}% 📈`);
      });

      console.log(`\n❄️ TOP FALLERS (Better to Hold):`);
      data.topFallers.forEach((crop, idx) => {
        console.log(`  ${idx + 1}. ${crop.crop.padEnd(15)} ${crop.priceChange}% 📉`);
      });

      console.log(`\n📈 ALL CROPS:`);
      data.crops.forEach(crop => {
        const trend = crop.trend === 'upward' ? '📈' : crop.trend === 'downward' ? '📉' : '➡️';
        console.log(`  ${trend} ${crop.crop.padEnd(15)} ${crop.currentPrice} ${crop.unit.padEnd(15)} (Demand: ${crop.demandLevel})`);
      });
      
      return data;
    }
  } catch (error) {
    console.error('Error fetching market overview:', error);
  }
}

// ============================================
// Example 4: Get Monthly Price Trend
// ============================================
async function getPriceTrend(crop, region = 'tamil-nadu') {
  try {
    const response = await fetch('/api/market-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop, region })
    });

    const result = await response.json();
    
    if (result.success) {
      const data = result.data;
      console.log(`\n📈 Monthly Price Trend for ${data.crop}`);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      
      data.monthlyTrend.forEach(item => {
        const priceBar = '█'.repeat(Math.ceil(item.price / 100));
        console.log(`  ${item.month}: ₹${item.price.toString().padStart(5)} ${priceBar} (Vol: ${item.volume})`);
      });

      // Calculate trend
      const firstPrice = data.monthlyTrend[0].price;
      const lastPrice = data.monthlyTrend[data.monthlyTrend.length - 1].price;
      const change = (((lastPrice - firstPrice) / firstPrice) * 100).toFixed(1);
      
      console.log(`\n📊 Trend Analysis:`);
      console.log(`  First Month: ₹${firstPrice}`);
      console.log(`  Latest Month: ₹${lastPrice}`);
      console.log(`  Change: ${change > 0 ? '+' : ''}${change}% ${change > 0 ? '📈 POSITIVE' : '📉 NEGATIVE'}`);
      
      return data.monthlyTrend;
    }
  } catch (error) {
    console.error('Error fetching price trend:', error);
  }
}

// ============================================
// Example 5: Decision Helper - Should I Sell?
// ============================================
async function shouldISellNow(crop, region = 'tamil-nadu') {
  try {
    const response = await fetch('/api/market-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop, region })
    });

    const result = await response.json();
    
    if (result.success) {
      const data = result.data;
      let score = 0;
      let recommendations = [];

      // Scoring system
      if (data.trend === 'upward') {
        score += 30;
        recommendations.push('✅ Price is rising (+30 pts)');
      } else if (data.trend === 'downward') {
        score -= 30;
        recommendations.push('❌ Price is falling (-30 pts)');
      } else {
        score += 10;
        recommendations.push('➡️ Price is stable (+10 pts)');
      }

      if (data.demandLevel === 'Very High') {
        score += 25;
        recommendations.push('✅ Very high demand (+25 pts)');
      } else if (data.demandLevel === 'High') {
        score += 15;
        recommendations.push('✅ High demand (+15 pts)');
      }

      if (data.supplyLevel === 'Low') {
        score += 20;
        recommendations.push('✅ Low supply (+20 pts)');
      }

      if (data.priceChange > 5) {
        score += 15;
        recommendations.push('✅ Significant price increase (+15 pts)');
      }

      console.log(`\n🤔 Should You Sell ${data.crop}?`);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      console.log(`Selling Decision Score: ${score}/100\n`);
      
      recommendations.forEach(rec => console.log(`  ${rec}`));

      console.log(`\n📌 Final Recommendation:`);
      if (score >= 60) {
        console.log(`  🟢 EXCELLENT TIME TO SELL! Market conditions are favorable.`);
      } else if (score >= 30) {
        console.log(`  🟡 GOOD TIME TO SELL. Market is reasonably favorable.`);
      } else if (score >= 0) {
        console.log(`  🟡 NEUTRAL. Market is neither good nor bad currently.`);
      } else {
        console.log(`  🔴 NOT RECOMMENDED. Better to hold and wait for improvement.`);
      }

      return { score, recommendations };
    }
  } catch (error) {
    console.error('Error analyzing sell decision:', error);
  }
}

// ============================================
// Example 6: Run All Examples
// ============================================
async function runAllExamples() {
  console.log('\n🌾 AGRIAI MARKET INSIGHTS - COMPLETE EXAMPLES 🌾\n');
  
  // Example 1: Single crop price
  await getCropPrice('rice', 'tamil-nadu');

  // Example 2: Compare regions
  await comparePricesAcrossRegions('tomato');

  // Example 3: Market overview
  await getMarketOverview();

  // Example 4: Price trend
  await getPriceTrend('wheat');

  // Example 5: Selling decision
  await shouldISellNow('onion');

  console.log('\n✅ All examples completed!\n');
}

// ============================================
// Export functions for use
// ============================================
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    getCropPrice,
    comparePricesAcrossRegions,
    getMarketOverview,
    getPriceTrend,
    shouldISellNow,
    runAllExamples
  };
}
