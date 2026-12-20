
  var hidePrice = document.getElementById("hidePrice").innerText;

  function pad(num, size) {
      num = num.toString();
      while (num.length < size) num = "0" + num;
      return num;
  }
  
  function dateToString(date) {
    result = date.getFullYear();
    result += "-" + pad(date.getMonth() + 1, 2);
    result += "-" + pad(date.getDay() + 1, 2);
    return result;
  }
  
  dcfTable=$("#calculation_result");
  
  revInputs = [];
  epsInputs = [];
  dEpsInputs = [];
  bookValueInputs = [];
  dates = [];
  bookValueChart = undefined;

  function updateListWithCurrentElement(chart, epses) {
      currentLabels = chart.data.labels;
      currentData = chart.data.datasets[0].data;
      
      var clonedList = [...epses];
      
      if (currentLabels.length > years && currentData.length > 0) {
        clonedList.unshift({x: currentLabels[currentLabels.length - 1 - years], y: currentData[currentData.length - 1]});
      }
      
      return clonedList;
  }


  function updateChart(chart, epses, connectToPrevious = true) {
      currentLabels = chart.data.labels;
      currentData = chart.data.datasets[0].data;
      
      console.log(epses);
      
      if (currentLabels.length > years && currentData.length > 0 && connectToPrevious) {
        epses.unshift({x: currentLabels[currentLabels.length - 1 - years], y: currentData[currentData.length - 1]});
      }
      
      console.log(epses);
  
      if (chart.data.datasets.length < 2) {
       chart.data.datasets[1] = {
          pointRadius: 2,
          data: epses,
          pointHitRadius: 300,
          label: "projection",
            borderColor: "red",
            backgroundColor: "red"
        };
      } else {
        for (i = 0; i < epses.length; ++i) {
          chart.data.datasets[1].data[i] = epses[i];
        }
      }
      
      maxEps = 0.0;
      for (i = 0; i < epses.length; ++i) {
        if (i == 0 || maxEps < epses[i].y) {
          maxEps = epses[i].y;
        }
      }
      
      currentMax = Math.max.apply(Math, currentData);

      console.log("UPDATING MAX: " + currentMax + " " + maxEps);
      if (currentMax > maxEps && !isNaN(currentMax)) {
        maxEps = currentMax;
      }
      maxEps *= 1.05;
      if (!isNaN(maxEps) && (chart.originalOptions.suggestedMax === undefined) || (maxEps <= chart.originalOptions.suggestedMax )) {
        chart.options.scales.y.max = maxEps;
      }
      if (chart.originalOptions.suggestedMinOfMax !== undefined) {
        chart.options.scales.y.max = chart.originalOptions.suggestedMinOfMax;
      }
      chart.update();
  }
  
  function forwardDcf(request, reverse=false) {
      var revenue = request.revenue;
      var startGrowth = request.startGrowth;
      var endGrowth = request.endGrowth;
      var startMargin = request.startMargin;
      var endMargin = request.endMargin;
      var startShareChange = request.startShareChange;
      var endShareChange = request.endShareChange;
      var discount = request.discount;
      var shareCount = request.shareCount;
      var startMultiple = request.startMultiple;
      var endMultiple = request.endMultiple;
      var currentPrice = request.currentPrice;
      var startPayoutRatio = request.startPayoutRatio;
      var endPayoutRatio = request.endPayoutRatio;
      var calculatorType = request.calculatorType || 'eps';
      var bookValuePerShare = request.bookValuePerShare || 0;
      
      var years = request.years;

      var epses = [];
      var revenues = [];
      var margins = [];
      var shareCounts = [];
      var totalPayouts = [];
      var peRatios = [];
      var bookValues = [];

      if (!isNaN(revenue) && !isNaN(startGrowth) && !isNaN(endGrowth) && !isNaN(startMargin) && !isNaN(endMargin) && !isNaN(startShareChange) && !isNaN(discount) && !isNaN(endMultiple)) {
         var value = 0.0;
         var previousRevenue = revenue;
         var previousShareCount = shareCount;
         var previousBookValuePerShare = bookValuePerShare;
         var epsSum = 0.0;
         for (i = 0; i < years; ++i) {
            currentGrowth = startGrowth - ((startGrowth - endGrowth) * i) / (years - 1);
            currentMargin = startMargin - ((startMargin - endMargin) * i) / (years - 1);
            currentShareChange = startShareChange - ((startShareChange - endShareChange) * i) / (years - 1);
            payoutRatio = startPayoutRatio - ((startPayoutRatio - endPayoutRatio) * i) / (years - 1);
            multiple = startMultiple - ((startMultiple - endMultiple) * (i)) / (years - 1);

            previousRevenue = previousRevenue * currentGrowth;
            previousShareCount = previousShareCount * currentShareChange;
                        
            
              netIncome = previousRevenue * currentMargin;
             
            eps = (netIncome / shareCount) * payoutRatio;
            unalteredEps = (netIncome / previousShareCount);
            
            // Calculate book value per share for this year
            var currentBookValuePerShare = previousBookValuePerShare + (unalteredEps * (1 - payoutRatio));
            
            epses.push({x: dates[i], y: unalteredEps});
            revenues.push({x: dates[i], y: previousRevenue});
            margins.push({x: dates[i], y: currentMargin * 100.0});
            shareCounts.push({x: dates[i], y: previousShareCount});
            totalPayouts.push({x: dates[i], y: payoutRatio * 100.0});
            peRatios.push({x: dates[i], y: multiple});
            bookValues.push({x: dates[i], y: currentBookValuePerShare});
            epsSum += (eps);
            
            var discountedEps;
            if (calculatorType === 'residual_income') {
              // Residual Income = EPS - (Previous Book Value * discount_rate)
              var residualIncome = unalteredEps - (previousBookValuePerShare * discount);
              var discountedRi = residualIncome / Math.pow(1.0 + discount, i + 1);
              value += discountedRi;
              discountedEps = discountedRi; // Use for display
            } else {
              discountedEps = (eps / Math.pow(1.0 + discount, i + 1));
              value += discountedEps;
            }
            
            
            if (!reverse) {
              $(revInputs[i]).val((previousRevenue / 1000000).toFixed(2));
              $(epsInputs[i]).val(eps.toFixed(2));
              $(dEpsInputs[i]).val(discountedEps.toFixed(2));
              $(bookValueInputs[i]).val(currentBookValuePerShare.toFixed(2));
            }
            
            previousBookValuePerShare = currentBookValuePerShare;
         }
         }
         
         eps = (netIncome / previousShareCount);
         
         if (calculatorType === 'residual_income') {
           // Terminal value for residual income: assume ROE = cost of equity, so RI = 0
           // Or use the endMultiple as P/B ratio
           // Terminal value = BookValue * (endMultiple - 1) / (1 + discount)^years
           var terminalBookValue = previousBookValuePerShare;
           value += (terminalBookValue * (endMultiple - 1)) / Math.pow(1.0 + discount, years);
           // Add current book value to the value
           value += bookValuePerShare;
         } else {
           value += ((eps * endMultiple) / Math.pow(1.0 + discount, years));
         }
         epsSum += eps * endMultiple;
         
         var marginOfSafety = (value / currentPrice - 1.0) * 100.0;
         var endPrice = (eps * endMultiple);
         var expectedGrowth = Math.pow(epsSum / currentPrice, (1.0 / years)) - 1.0;
         
         return [value, marginOfSafety, endPrice, expectedGrowth, epses, revenues, margins, shareCounts, totalPayouts, peRatios, bookValues];
  }
  
  function reverseDcf(request, originalMarginOfSafety) {
    lowerBound = -0.999;
    upperBound = 1;
    if (originalMarginOfSafety < 0) {
      upperBound = request.discount;
    } else if (originalMarginOfSafety > 0) {
      lowerBound = request.discount;
    }
    

    var i = 0;
    while (lowerBound < upperBound && i < 10) {
      currentBound = (upperBound + lowerBound) / 2.0;
      newRequest = {...request, discount: currentBound};
      console.log("Forward DCF " + lowerBound + " " + upperBound);
      const [value, marginOfSafety] = forwardDcf(newRequest, true);
      
      if (marginOfSafety < 0) {
        upperBound = currentBound;
      } else if (marginOfSafety > 0) {
        lowerBound = currentBound;
      }
      if (Math.abs(marginOfSafety) < 0.5) {
        break;
      }
      ++i;
    }

    return currentBound;
  }

  function safeNumber(selector) {
      var val = $(selector).val();
      var num = Number(val);
      return isNaN(num) ? 0.0 : num;
  }

  function updateCalculation() {
      request = {};
      request.revenue = safeNumber("#revenue") * 1000000;
      request.startGrowth = safeNumber("#startGrowth") / 100.0 + 1.0;
      request.endGrowth = safeNumber("#endGrowth") / 100.0 + 1.0;
      request.startMargin = safeNumber("#startMargin") / 100.0;
      request.endMargin = safeNumber("#endMargin") / 100.0;
      request.startShareChange = safeNumber("#shareChange") / 100.0 + 1.0;
      request.endShareChange = safeNumber("#endShareChange") / 100.0 + 1.0;
      request.discount = safeNumber("#discount") / 100.0;
      request.shareCount = safeNumber("#shareCount") * 1000;
      request.startMultiple = safeNumber("#startMultiple");
      request.endMultiple = safeNumber("#endMultiple");
      request.startPayoutRatio = safeNumber("#startPayout") / 100.0;
      request.endPayoutRatio = safeNumber("#endPayout") / 100.0;
      request.currentPrice = Number($("#current-price").text());
      request.calculatorType = document.getElementById("calculatorType").innerText;
      request.bookValuePerShare = Number($("#current-book-value").text()) || 0;
      currentPriceInTradingCurrency = Number($("#current-price-in-trading-currency").text());
      exchangeRate = Number($("#reporting-currency-to-trading-currency-exchange-rate").text());
      currencySymbol = $("#trading-currency-symbol").text();
      
      years = 10;
      request.years = years;
      
      
      [value, marginOfSafety, endPrice, expectedGrowth, epses, revenues, margins, shareCounts, totalPayouts, peRatios, bookValues] =  forwardDcf(request);
      
      
      expectedGrowth = reverseDcf(request, marginOfSafety);
      fairPrice = convertFx(value, exchangeRate);

      // Set the CAGR guess input field to the calculated expected return
      var cagrGuessInput = document.getElementById("cagrGuess");
      if (cagrGuessInput) {
          cagrGuessInput.value = (expectedGrowth * 100.0).toFixed(2);
      }
      
         $("#fair_value").html("Value: " + currencySymbol + "<span id=\"fair-value\">" + fairPrice.toFixed(2) + "</span>");
        // if (!hidePrice) {
           $("#current_price").html("Current price: " + currencySymbol + currentPriceInTradingCurrency.toFixed(2) + " (Margin of safety: <b>" + marginOfSafety.toFixed(2) + "%</b>, "
                 + "price in ten years: <b>" + currencySymbol + convertFx(endPrice, exchangeRate).toFixed(2) + "</b>, expected return: <b>" + (expectedGrowth*100.0).toFixed(2) + "%</b>)");
        // }

      calculatorExpectationHistory = {}
      calculatorExpectationHistory.symbol = document.getElementById("stockToLoad").innerText;
      calculatorExpectationHistory.dates = updateListWithCurrentElement(chart, epses).map(point => point.x);
      calculatorExpectationHistory.revenue = updateListWithCurrentElement(revChart, revenues).map(point => point.y);
      calculatorExpectationHistory.eps  = updateListWithCurrentElement(chart, epses).map(point => point.y);
      calculatorExpectationHistory.margin  = updateListWithCurrentElement(marginChart, margins).map(point => point.y);
      calculatorExpectationHistory.shareCount  = updateListWithCurrentElement(shareCountChart, shareCounts).map(point => point.y);
      calculatorExpectationHistory.peRatios  = updateListWithCurrentElement(peChart, peRatios).map(point => point.y);
      calculatorExpectationHistory.bookValues = (bookValues && bookValueChart !== undefined) ? updateListWithCurrentElement(bookValueChart, bookValues).map(point => point.y) : (bookValues ? bookValues.map(point => point.y) : []);
      calculatorExpectationHistory.payoutRatios  = updateListWithCurrentElement(totalPayoutChart, totalPayouts).map(point => point.y);
      calculatorExpectationHistory.type = document.getElementById("calculatorType").innerText;
      calculatorExpectationHistory.multiple = request.endMultiple;
      calculatorExpectationHistory.value = fairPrice;
      
      $("#calculatorResult").html(JSON.stringify(calculatorExpectationHistory));


      if (chart !== undefined) {
        updateChart(chart, epses);
      }
      if (revChart !== undefined) {
        updateChart(revChart, revenues);
      }
      if (marginChart !== undefined) {
        updateChart(marginChart, margins);
      }
      if (shareCountChart !== undefined) {
        updateChart(shareCountChart, shareCounts);
      }
      if (bookValueChart !== undefined && bookValues) {
        updateChart(bookValueChart, bookValues);
      }
      if (totalPayoutChart !== undefined) {
        updateChart(totalPayoutChart, totalPayouts);
      }
      if (peChart !== undefined) {
        updateChart(peChart, peRatios);
      }
  }

  function runBacktest() {
      var endDateSpan = document.getElementById("endDate");
      var endDateStr = endDateSpan ? endDateSpan.innerText : "";

      var resultHtml = $("#calculatorResult").html();
      if (!resultHtml) {
          $("#backtest-result").html("No saved expectation found.");
          return;
      }
      var saved;
      try {
          saved = JSON.parse(resultHtml);
      } catch (e) {
          $("#backtest-result").html("Failed to parse saved expectation.");
          return;
      }

      // Revert endDate to null (latest data)
      endDate = null;

      var chartsToUpdate = [chart, revChart, marginChart, shareCountChart, peChart, totalPayoutChart];
      if (bookValueChart !== undefined) {
        chartsToUpdate.push(bookValueChart);
      }

      var promises = chartsToUpdate.map(function(c) {
        if (c !== undefined && typeof c.doUpdateChart === 'function') {
          return c.doUpdateChart();
        }
        return Promise.resolve();
      });

      Promise.all(promises).then(function() {
          // Pair new future dates with the saved expectation values
          var savedEps = saved.eps || [];
          var savedRevenues = saved.revenue || [];
          var savedMargins = saved.margin || [];
          var savedShareCounts = saved.shareCount || [];
          var savedPeRatios = saved.peRatios || [];
          var savedBookValues = saved.bookValues || [];
          var savedPayoutRatios = saved.payoutRatios || [];

          var len = Math.min(dates.length, savedEps.length);
          var newEpses = [];
          var newRevenues = [];
          var newMargins = [];
          var newShareCounts = [];
          var newPeRatios = [];
          var newBookValues = [];
          var newPayoutRatios = [];
          for (var j = 0; j < len; j++) {
              newEpses.push({x: saved.dates[j], y: savedEps[j]});
              newRevenues.push({x: saved.dates[j], y: savedRevenues[j]});
              newMargins.push({x: saved.dates[j], y: savedMargins[j]});
              newShareCounts.push({x: saved.dates[j], y: savedShareCounts[j]});
              newPeRatios.push({x: saved.dates[j], y: savedPeRatios[j]});
              newBookValues.push({x: saved.dates[j], y: savedBookValues[j]});
              newPayoutRatios.push({x: saved.dates[j], y: savedPayoutRatios[j]});
          }

          // Update all charts with the saved expectation as the projection (future data from today)
          if (chart !== undefined) { updateChart(chart, newEpses, false); }
          if (revChart !== undefined) { updateChart(revChart, newRevenues, false); }
          if (marginChart !== undefined) { updateChart(marginChart, newMargins, false); }
          if (shareCountChart !== undefined) { updateChart(shareCountChart, newShareCounts, false); }
          if (peChart !== undefined) { updateChart(peChart, newPeRatios, false); }
          if (totalPayoutChart !== undefined) { updateChart(totalPayoutChart, newPayoutRatios, false); }
          if (bookValueChart !== undefined) { updateChart(bookValueChart, newBookValues, false); }

          // Restore saved expectation into calculatorResult
          $("#calculatorResult").html(JSON.stringify(saved));

          // Show the actual return from endDate to latest
          var actualCagrSpan = document.getElementById("actual-cagr");
          var actualCagr = actualCagrSpan ? actualCagrSpan.innerText : null;
          var actualCagr10yrSpan = document.getElementById("actual-cagr-10yr");
          var actualCagr10yr = actualCagr10yrSpan ? actualCagr10yrSpan.innerText : null;

          var resultLines = [];
          if (actualCagr && actualCagr !== "null" && actualCagr !== "") {
              resultLines.push("Actual CAGR from " + endDateStr + " to latest: " + parseFloat(actualCagr).toFixed(2) + "%");
          }
          if (actualCagr10yr && actualCagr10yr !== "null" && actualCagr10yr !== "") {
              resultLines.push("Actual CAGR from " + endDateStr + " to 10 years later: " + parseFloat(actualCagr10yr).toFixed(2) + "%");
          }
          if (resultLines.length > 0) {
              $("#backtest-result").html(resultLines.join("<br>"));
          } else {
              $("#backtest-result").html("Actual return data not available.");
          }

          // Reveal company name
          var companyNameSpan = document.getElementById("company-name");
          var companyName = companyNameSpan ? companyNameSpan.innerText : "";
          if (companyName) {
              document.title = companyName + " complex DCF calculator";
              var stockNameEl = document.getElementById("stock-name");
              if (stockNameEl) {
                  stockNameEl.innerText = companyName + " complex DCF calculator";
              }
          }
      }).catch(function(err) {
          console.error("Backtest chart update failed", err);
          $("#backtest-result").html("Backtest failed to load latest data.");
      });
  }

  function convertFx(a, fx) {
    return a*fx;
  }

  $('#dcf_form input').each(
      function(index) {  
          var input = $(this);
          input.on("input", function() {
            updateCalculation();
          })
      });
   
   
  var stock = document.getElementById("stock").innerText;
  var stockToLoad = document.getElementById("stockToLoad").innerText;
  var calculatorType = document.getElementById("calculatorType").innerText;
  var endDate = document.getElementById("endDate").innerText;
  var historicalParam = document.getElementById("historical").innerText;
  
  dateObj = endDate && endDate.trim() !== "" ? new Date(endDate) : new Date();
  dateObj.setFullYear(dateObj.getFullYear() + 1);
  
  for (i=0; i < 10; ++i) {
    liDateElement = document.createElement("td");
    date = dateToString(dateObj);
    console.log("Future date " + date);
    liDateElement.innerText = dateObj.getFullYear();
    dates.push(date);
    $("#table_dates").append(liDateElement);
    
    depsInput = document.createElement("input");
    depsInput.className="yearInput";
    dEpsInputs.push(depsInput);
    liEpsElement = document.createElement("td");
    liEpsElement.appendChild(depsInput);
    $("#table_deps").append(liEpsElement);
    
    
    epsInput = document.createElement("input");
    epsInput.className="yearInput";
    epsInputs.push(epsInput);
    liEpsElement = document.createElement("td");
    liEpsElement.appendChild(epsInput);
    $("#table_eps").append(liEpsElement);
    
    revInput = document.createElement("input");
    revInput.className="yearInput";
    revInputs.push(revInput);
    liEpsElement = document.createElement("td");
    liEpsElement.appendChild(revInput);
    $("#table_revenue").append(liEpsElement);
    
    bookValueInput = document.createElement("input");
    bookValueInput.className="yearInput";
    bookValueInputs.push(bookValueInput);
    liEpsElement = document.createElement("td");
    liEpsElement.appendChild(bookValueInput);
    $("#table_bookvalue").append(liEpsElement);
    
    
    
    dateObj.setFullYear(dateObj.getFullYear() + 1);
  }



    function createPairedObjects(dates, numbers) {
      if (dates.length !== numbers.length) {
        console.error("The two lists must have the same size.");
        return []; // Return an empty array or handle the error as needed.
      }
    
      const resultList = [];
      
      for (let i = 0; i < dates.length; i++) {
        const pairedObject = {
          x: dates[i],
          y: numbers[i]
        };
        
        resultList.push(pairedObject);
      }
      
      return resultList;
    }


   function updateHistoricalExpectation(data) {
        updateChart(chart, createPairedObjects(data.dates, data.eps), connectToPrevious=false);
        updateChart(revChart, createPairedObjects(data.dates, data.revenue), connectToPrevious=false);
        updateChart(marginChart, createPairedObjects(data.dates, data.margin), connectToPrevious=false);
        updateChart(shareCountChart, createPairedObjects(data.dates, data.shareCount), connectToPrevious=false);
        if (data.peRatios) {
          updateChart(peChart, createPairedObjects(data.dates, data.peRatios), connectToPrevious=false);
        }
        if (data.bookValues && bookValueChart) {
          updateChart(bookValueChart, createPairedObjects(data.dates, data.bookValues), connectToPrevious=false);
        }
        if (data.payoutRatios) {
          updateChart(totalPayoutChart, createPairedObjects(data.dates, data.payoutRatios), connectToPrevious=false);
        }
   }

   fetch('/watchlist-expectation-history/' + stock, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    })
    .then(data => data.json())
    .then(async dataList => {
          const dropdownMenu = $('#expectation-dropdown-menu');
          dropdownMenu.empty();
          dataList.forEach(item => {
                  const newListItem = $('<li>');
                  const dropdownItemLink = $('<a>')
                    .addClass('dropdown-item d-flex justify-content-between align-items-center') // Flexbox for alignment
                    .attr('href', '#')
                    .attr('data-json', JSON.stringify(item));
                
                  // Create a span for the text (date)
                  const dateText = $('<span>').text(item.saveDate + " (" + item.value.toFixed(2) + ")");
                  dropdownItemLink.append(dateText);
                
                  // Create the delete button
                  const deleteButton = $('<button>')
                    .addClass('btn btn-sm btn-outline-danger p-1 ms-auto delete-button border-0') // Adjusted padding and spacing
                    .html('&times;');
                
                  dropdownItemLink.append(deleteButton);
                  newListItem.append(dropdownItemLink);
                  dropdownMenu.append(newListItem);
                  
                  if (historicalParam === item.saveDate) {
                    setTimeout(() => updateHistoricalExpectation(item), 200); // UGLY hack to load the latest
                  }
          });
          
          $('#expectation-dropdown-menu').on('click', '.dropdown-item', function(event) {
            event.preventDefault();
            const jsonData = JSON.parse($(this).attr('data-json'));
            if (calculatorType === jsonData.type || jsonData.type == null) {
              updateHistoricalExpectation(jsonData);
            } else {
              const currentUrl = new URL(window.location.href);

              currentUrl.searchParams.set('historical', jsonData.saveDate);
              currentUrl.searchParams.set('type', jsonData.type);

              window.location.href = currentUrl.toString();
            }
          });

          $('.dropdown-menu').on('click', '.delete-button', function(event) {
            event.preventDefault(); // Prevents the link from navigating
            event.stopPropagation(); // Prevents the click from bubbling up to the link handler
          
            // Get the parent link element to access its data-json attribute
            const linkElement = $(this).closest('.dropdown-item');
            const jsonData = linkElement.attr('data-json');
            const itemData = JSON.parse(jsonData);
          
            // Extract the required fields from the parsed object
            const { symbol, saveDate } = itemData;
          
            // Construct the URL for the DELETE request
            const url = `/watchlist-expectation-history/${symbol}/${encodeURIComponent(saveDate)}`;
          
            // Make the fetch call to the backend
            fetch(url, {
              method: 'DELETE',
              headers: {
                'Content-Type': 'application/json'
              }
            })
            .then(response => {
              if (response.ok) {
                console.log(`Successfully deleted history for ${symbol} on ${saveDate}`);
                // Optional: Remove the list item from the DOM
                linkElement.parent().remove();
              } else {
                console.error('Failed to delete history:', response.statusText);
              }
            })
            .catch(error => {
              console.error('Network error during delete:', error);
            });
          });
    });






  if (calculatorType === 'eps') {
    chart=createChart("/financials/eps", "EPS", {
         additionalLabelsAtEnd: dates,
         lazyLoading: false,
         label: "past",
         quarterlyEnabled: false,
         enableTransactionHistory: false,
         runAfter: updateCalculation,
         zeroBasedChangeListener: updateCalculation,
         continousTooltipCagr: true,
    });
  } else if (calculatorType === 'fcf') {
    chart=createChart("/financials/pfcf", "FCF / share", {
         additionalLabelsAtEnd: dates,
         lazyLoading: false,
         label: "past",
         quarterlyEnabled: false,
         enableTransactionHistory: false,
         runAfter: updateCalculation,
         zeroBasedChangeListener: updateCalculation,
         continousTooltipCagr: true,
    });
  } else if (calculatorType === 'adjusted_fcf') {
    chart = createChart("/financials/pfcf_compensation_adjusted", "Adjusted FCF / share", {
      additionalLabelsAtEnd: dates,
      lazyLoading: false,
      label: "past",
      quarterlyEnabled: false,
      enableTransactionHistory: false,
      runAfter: updateCalculation,
      zeroBasedChangeListener: updateCalculation,
      continousTooltipCagr: true,
    });
  } else if (calculatorType === 'fcfe') {
    chart = createChart("/financials/pfcf_fcfe", "FCFE / share", {
      additionalLabelsAtEnd: dates,
      lazyLoading: false,
      label: "past",
      quarterlyEnabled: false,
      enableTransactionHistory: false,
      runAfter: updateCalculation,
      zeroBasedChangeListener: updateCalculation,
      continousTooltipCagr: true,
    });
  } else if (calculatorType === 'operating_cashflow') {
    chart = createChart("/financials/pocf", "Operating Cash Flow / share", {
      additionalLabelsAtEnd: dates,
      lazyLoading: false,
      label: "past",
      quarterlyEnabled: false,
      enableTransactionHistory: false,
      runAfter: updateCalculation,
      zeroBasedChangeListener: updateCalculation,
      continousTooltipCagr: true,
    });
  } else if (calculatorType === 'residual_income') {
    chart = createChart("/financials/eps", "EPS", {
      additionalLabelsAtEnd: dates,
      lazyLoading: false,
      label: "past",
      quarterlyEnabled: false,
      enableTransactionHistory: false,
      runAfter: updateCalculation,
      zeroBasedChangeListener: updateCalculation,
      continousTooltipCagr: true,
    });
  }

    revChart=createChart("/financials/revenue", "Revenue", {
         additionalLabelsAtEnd: dates,
         lazyLoading: false,
         label: "past",
         quarterlyEnabled: false,
         enableTransactionHistory: false,
         runAfter: updateCalculation,
         zeroBasedChangeListener: updateCalculation,
         continousTooltipCagr: true,
    });
    
    if (calculatorType === 'eps') {
      marginChart=createChart("/financials/net_margin", "net margin", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
      });
    } else if (calculatorType === 'fcf') {
      marginChart=createChart("/financials/fcf_margin", "FCF margin", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
      });
    } else if (calculatorType === 'adjusted_fcf') {
        marginChart = createChart("/financials/fcf_compensation_adjusted_margin", "Adj FCF margin", {
          additionalLabelsAtEnd: dates,
          label: "past",
          runAfter: updateCalculation,
          zeroBasedChangeListener: updateCalculation,
          quarterlyEnabled: false,
          enableTransactionHistory: false,
          lazyLoading: false,
          continousTooltipCagr: true,
        });
      } else if (calculatorType === 'fcfe') {
        marginChart = createChart("/financials/fcf_fcfe_margin", "FCFE margin", {
          additionalLabelsAtEnd: dates,
          label: "past",
          runAfter: updateCalculation,
          zeroBasedChangeListener: updateCalculation,
          quarterlyEnabled: false,
          enableTransactionHistory: false,
          lazyLoading: false,
          continousTooltipCagr: true,
        });
      } else if (calculatorType === 'operating_cashflow') {
        marginChart = createChart("/financials/pocf_margin", "Operating Cash Flow margin", {
          additionalLabelsAtEnd: dates,
          label: "past",
          runAfter: updateCalculation,
          zeroBasedChangeListener: updateCalculation,
          quarterlyEnabled: false,
          enableTransactionHistory: false,
          lazyLoading: false,
          continousTooltipCagr: true,
        });
      } else if (calculatorType === 'residual_income') {
        marginChart = createChart("/financials/net_margin", "Net margin", {
          additionalLabelsAtEnd: dates,
          label: "past",
          runAfter: updateCalculation,
          zeroBasedChangeListener: updateCalculation,
          quarterlyEnabled: false,
          enableTransactionHistory: false,
          lazyLoading: false,
          continousTooltipCagr: true,
        });
      }
     
     
    // Book value per share chart for residual income model
    if (calculatorType === 'residual_income') {
      bookValueChart = createChart("/financials/book_value_per_share", "Book Value / share", {
        additionalLabelsAtEnd: dates,
        label: "past",
        runAfter: updateCalculation,
        zeroBasedChangeListener: updateCalculation,
        quarterlyEnabled: false,
        enableTransactionHistory: false,
        lazyLoading: false,
        continousTooltipCagr: true,
      });
    }
     
    shareCountChart = createChart("/financials/share_count", "Share count", {
         additionalLabelsAtEnd: dates,
         label: "past",
         runAfter: updateCalculation,
         zeroBasedChangeListener: updateCalculation,
         quarterlyEnabled: false,
         enableTransactionHistory: false,
         lazyLoading: false,
         continousTooltipCagr: true,
     });


    if (calculatorType === 'eps') {
      peChart = createChart("/financials/pe_ratio", "PE ratio", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
           suggestedMin: -5,
           suggestedMax: 60
       });
     } else if (calculatorType === 'fcf') {
      peChart = createChart("/financials/pfcf_ratio", "Price to FCF ratio", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
           suggestedMin: -5,
           suggestedMax: 60
       });
     } else if (calculatorType === 'adjusted_fcf') {
          peChart = createChart("/financials/pfcf_compensation_adjusted_ratio", "Price to adjusted FCF ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: -5,
            suggestedMax: 60
          });
     } else if (calculatorType === 'fcfe') {
           peChart = createChart("/financials/pfcf_fcfe_ratio", "Price to FCFE ratio", {
             additionalLabelsAtEnd: dates,
             label: "past",
             runAfter: updateCalculation,
             zeroBasedChangeListener: updateCalculation,
             quarterlyEnabled: false,
             enableTransactionHistory: false,
             lazyLoading: false,
             continousTooltipCagr: true,
             suggestedMin: -5,
             suggestedMax: 60
           });
     } else if (calculatorType === 'operating_cashflow') {
          peChart = createChart("/financials/price_to_op_cash_ratio", "Price to operating cashflow ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: -5,
            suggestedMax: 60
          });
     } else if (calculatorType === 'residual_income') {
          peChart = createChart("/financials/price_to_book_ratio", "Price to Book ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: -5,
            suggestedMax: 60
          });
     }




    if (calculatorType === 'eps') {
      totalPayoutChart = createChart("/financials/dividend_payout_ratio", "Dividend payout ratio", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
           suggestedMin: 0,
           suggestedMax: 150,
           suggestedMinOfMax: 150
       });
     } else if (calculatorType === 'fcf') {
      totalPayoutChart = createChart("/financials/total_payout_ratio_fcf", "Dividend payout ratio", {
           additionalLabelsAtEnd: dates,
           label: "past",
           runAfter: updateCalculation,
           zeroBasedChangeListener: updateCalculation,
           quarterlyEnabled: false,
           enableTransactionHistory: false,
           lazyLoading: false,
           continousTooltipCagr: true,
           suggestedMin: 0,
           suggestedMax: 150,
           suggestedMinOfMax: 150
       });
     } else if (calculatorType === 'adjusted_fcf') {
          totalPayoutChart = createChart("/financials/total_payout_ratio_fcf_compensation_adjusted", "Dividend payout ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: 0,
            suggestedMax: 150,
            suggestedMinOfMax: 150
          });
     } else if (calculatorType === 'fcfe') {
          totalPayoutChart = createChart("/financials/total_payout_ratio_fcfe", "Dividend payout ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: 0,
            suggestedMax: 150,
            suggestedMinOfMax: 150
          });
     } else if (calculatorType === 'operating_cashflow') {
          totalPayoutChart = createChart("/financials/total_payout_ratio_per_opcashflow", "Dividend payout ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: 0,
            suggestedMax: 150,
            suggestedMinOfMax: 150
          });
     } else if (calculatorType === 'residual_income') {
          totalPayoutChart = createChart("/financials/dividend_payout_ratio", "Dividend payout ratio", {
            additionalLabelsAtEnd: dates,
            label: "past",
            runAfter: updateCalculation,
            zeroBasedChangeListener: updateCalculation,
            quarterlyEnabled: false,
            enableTransactionHistory: false,
            lazyLoading: false,
            continousTooltipCagr: true,
            suggestedMin: 0,
            suggestedMax: 150,
            suggestedMinOfMax: 150
          });
     }


    // Build Next button URL with saved game settings (same as /stock-game)
    function updateNextButtonUrl() {
        const settings = getGameSettings();
        const params = new URLSearchParams();
        
        params.set("startYear", settings.startYear);
        params.set("endYear", settings.endYear);
        params.set("selection", settings.selection);
        params.set("minMarketCap", settings.minMarketCap);
        appendSettingIfPresent(params, settings, 'revenueGrowth');
        appendSettingIfPresent(params, settings, 'minDrawdown');
        appendSettingIfPresent(params, settings, 'minInvestmentScore');

        const nextBtn = document.getElementById("next-game-btn");
        if (nextBtn) {
            nextBtn.href = "/stock-game?" + params.toString();
        }
    }

    function appendSettingIfPresent(params, settings, key) {
        const val = settings?.[key];
        if (val !== undefined && val !== null && val !== '') {
            params.set(key, val);
        }
    }

    updateNextButtonUrl();

    updateCalculation();