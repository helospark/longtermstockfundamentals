newest_timestamp = 0;
const autoCompleteJS = new autoComplete({
    placeHolder: "Search for stocks...",
    data: {
        src: async (query) => {
          sent_timestamp = (new Date()).getTime();
          let url = "/suggest?search=" + query;
          
          suggestions = await fetch(url)
                          .then(res => res.json())
                          .catch(err => { throw err });
          if (sent_timestamp < newest_timestamp) {
              throw Error("Old results");
          }
          newest_timestamp = sent_timestamp;
          result = [];

          for (i = 0; i < suggestions.length; ++i) {
            out = suggestions[i];
            element=out.symbol + " - " + out.name;
            result.push({
               key: out.symbol,
               display: element
            });
          }
          return result;
        },
        keys: ["display"],
        cache: false
    },
    resultItem: {
        highlight: true,
    },
    events: {
        input: {
            selection: (event) => {
                const selection = event.detail.selection.value;
                window.location.href = "/stock/" + selection.key
            }
        }
    }
});



// scroll to top
let mybutton = document.getElementById("scrollTopBtn");

// When the user scrolls down 20px from the top of the document, show the button
window.onscroll = function() {scrollFunction()};

function scrollFunction() {
  if (document.body.scrollTop > 20 || document.documentElement.scrollTop > 20) {
    mybutton.style.display = "block";
  } else {
    mybutton.style.display = "none";
  }
}

// When the user clicks on the button, scroll to the top of the document
function scrollToTop() {
  document.body.scrollTop = 0; // For Safari
  document.documentElement.scrollTop = 0; // For Chrome, Firefox, IE and Opera
}
// scroll to top



var stock = document.getElementById("stock").innerText;
var endDate = document.getElementById("endDate")?.innerText ?? null;
var stockToLoad = document.getElementById("stockToLoad").innerText;

function populateProfile() {
  let url = '/' + stockToLoad + "/financials/profile";
  
  fetch(url)
          .then(res => res.json())
          .then(out => {
            if (out.description !== undefined) {
              symbolText = out.currencySymbol == "" ? "" : "(" + out.currencySymbol + ")";
              innerHtml = "";
              innerHtml += "<ul>";
              innerHtml += "<li>Reporting currency: " + out.reportedCurrency + " " + symbolText + "</li>";
              innerHtml += "<li>Trading currency: " + out.currency + "</li>";
              innerHtml += "<li>Industry: " + out.sector + " (" + out.industry + ")</li>";
              innerHtml += "<li>Exchange: " + out.exchange + "</li>";
              if (out.website !== undefined && out.website != null) {
                innerHtml += "<li>Website: <a href=\"" + out.website + "\">" + out.website + "</a></li>";
              }
              innerHtml += "<li>Yahoo Finance: <a href=\"https://finance.yahoo.com/quote/" + stockToLoad + "\">https://finance.yahoo.com/quote/" + stockToLoad + "</a></li>";
              innerHtml += "</ul>";
              var lines = out.description.split(/\. /gm);
              var description = "";
              for (i = 0; i < lines.length; ++i) {
                 description += lines[i];
                 if (lines[i].length < 20 || lines[i].match(/.*?Inc$/gm) || (i < lines.length - 1 && (!lines[i + 1].match(/[A-Z].*/gm)))) {
                   description += ". ";
                 } else {
                   description += ".<br />";
                 }
              }
              
              innerHtml += "<div class=\"description-text-div\">" + description + "</div>";

              var stockDescriptionEl = document.getElementById("stock-description");
              if (stockDescriptionEl) {
                stockDescriptionEl.innerHTML = innerHtml;
                $("#show-description-link").click(function() {
                  $("#stock-description").toggleClass("hidden-element");
                });
              }
            }
          })
          .catch(err => { console.log(err); });
}

function addFlags() {
  let url = '/' + stockToLoad + "/financials/flags";
  if (endDate != null) {
    url += '?endDate=' + endDate;
  }
  var flagsDiv = document.getElementById("flags");
  fetch(url)
          .then(res => res.json())
          .then(out => {
              for (elementIndex in out) {
                value = out[elementIndex];
                if (value.type == "RED") {
                    flagsDiv.innerHTML += "&#128308; " + value.text + "<br/>";
                } else if (value.type == "GREEN") {
                    flagsDiv.innerHTML += "&#128994; " + value.text + "<br/>";
                } else if (value.type == "STAR") {
                    flagsDiv.innerHTML += "&#11088; " + value.text + "<br/>";
                } else if (value.type == "YELLOW") {
                    flagsDiv.innerHTML += "&#128992; " + value.text + "<br/>";
                }
              }
          })
          .catch(err => { throw err });
}



allCharts=[]

function findInArrayById(array, id) {
  result = array.filter((element) => element.id === id);
  if (result.length == 1) {
    return result[0];
  } else {
    return null;
  }
}

function findIndexInArrayById(array, id) {
  for (o = 0; o < array.length; ++o) {
    if (array[o].id === id) {
      return o;
    }
  }
  return null;
}

function getCurrentlySavedCustomizedCharts() {
  if (localStorage !== undefined && localStorage.getItem("customizedCharts") !== undefined && localStorage.getItem("customizedCharts") !== null) {
    var result = JSON.parse(localStorage.getItem("customizedCharts"));
    
    for (k = 0; k < allCharts.length; ++k) {
      if (findInArrayById(result, allCharts[k].id) === null) {
        var item = {id: allCharts[k].id, enabled:allCharts[k].defaultEnabled};
        if (k === 0) {
          result.splice(0, 0, item);
        } else {
          for (u = k - 1; u >= 0; --u) {
            var arrayIndex = findInArrayById(result, allCharts[u].id);
            
            if (arrayIndex !== null) {
              break;
            }
          }
          
          if (u >= 0) {
            result.splice(u + 1, 0, item);
          } else {
            result.push(item);
          }
        }
      }
    }
    return result;
  } else {
    var result = [];
    
    for (k = 0; k < allCharts.length; ++k) {
      result.push({id: allCharts[k].id, enabled:allCharts[k].defaultEnabled});
    }
    return result;
  }
}

async function loadAndShowUIPreferencesModal() {
    try {
        const response = await fetch('/chart-order');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const chartOrderMap = await response.json();

        customizeChartsWithOptions(chartOrderMap);

    } catch (error) {
        console.error('Failed to load chart orders:', error);
        alert('Could not retrieve UI options from the server.');
    }
}

function customizeChartsWithOptions(chartOrderMap) {
        const keys = Object.keys(chartOrderMap || {});
        
        let optionsHtml = '<option value="" selected disabled>-- Select a UI Preference --</option>';
        keys.forEach(name => {
            optionsHtml += `<option value="${encodeURIComponent(name)}">${name}</option>`;
        });
        
        const savedPreferenceName = localStorage.getItem('lastSelectedUIPreference') || 'Custom UI';

        var modalHtml=`<div>Select and reorder charts</div><hr/>`
        modalHtml += `
          <div class="row g-2 mb-3">
                      <div class="col-md-6">
                          <label for="uiPreferenceSelect" class="form-label fw-bold">Load Saved Preference:</label>
                          <select id="uiPreferenceSelect" class="form-select">
                              ${optionsHtml}
                          </select>
                      </div>
                      <div class="col-md-6">
                          <label for="uiPreferenceNameInput" class="form-label fw-bold">Preference Name:</label>
                          <input type="text" 
                                 id="uiPreferenceNameInput" 
                                 class="form-control" 
                                 maxlength="30" 
                                 placeholder="e.g. Dark Minimal" 
                                 value="${savedPreferenceName}">
                      </div>
                  </div>
        `;
        
        
        var currentCharts = getCurrentlySavedCustomizedCharts();
        modalHtml += generateChartCustomizationForm(currentCharts);
        
        $("#generic-large-modal .modal-content").html(
              `
                  <div class="modal-header">
                    <h5 class="modal-title">Customize charts</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                  </div>
                  <div class="modal-body">
                    ${modalHtml}
                  </div>
                  <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    <button type="button" id="deleteCustomizedChartButton" class="btn btn-danger" data-bs-dismiss="modal" onClick="deleteCustomizedData()">Delete</button>
                    <!--<button type="button" class="btn btn-warning" data-bs-dismiss="modal" onClick="resetCustomizedData()">Reset to default</button> -->
                    <button type="button" class="btn btn-primary" onClick="saveCustomizedData(true)">Save & Reload</button>
                  </div>`
         );
        
        
        $("#generic-large-modal").modal("show");
        Sortable.create($("#customizer-list").get(0), {});
        
        updateDeleteButtonState();
        $('#uiPreferenceSelect').off('change').on('change', function () {
            const selectedName = decodeURIComponent($(this).val());
            const selectedJsonValue = chartOrderMap[selectedName];

            if (selectedJsonValue) {
                $('#uiPreferenceNameInput').val(selectedName);
                localStorage.setItem('lastSelectedUIPreference', selectedName);
            
            
                var currentCharts = JSON.parse(selectedJsonValue);
                var newHtml = generateChartCustomizationForm(currentCharts);
                $("#generic-large-modal").find("#customizer-list").replaceWith(newHtml);
            }
            updateDeleteButtonState();
        });
        $('#uiPreferenceNameInput').off('input keyup').on('input keyup', function () {
            updateDeleteButtonState();
        });
}

function generateChartCustomizationForm(currentCharts) {
    modalHtml = `<ul id="customizer-list">`;
      for (let i = 0; i < currentCharts.length; i++) {
        var currentChart = findInArrayById(allCharts, currentCharts[i].id);
        if (currentChart == null) {
          console.log(currentCharts[i].id);
          continue;
        }
        var currentSetting = currentCharts[i];
        if (currentSetting !== null) {
          var isChecked = currentSetting.enabled;
          modalHtml+=`
              <li>
                <div class="form-check" style="${currentChart.separator && i>0 ? 'margin-top: 30px' : ''}">
                  <input class="form-check-input" name="customize-${i}" type="checkbox" value="${currentChart.id}" ${isChecked ? 'checked' : ''}>
                  <label style="margin-left:8px" class="form-check-label" for="customize-${i}">
                    ${currentChart.title}
                  </label>
                </div>
              </li>
          `;
        }
        
      }
      modalHtml+=`</ul>`;
      
      return modalHtml;
}

async function saveCustomizedData(shouldReload) {
  var resultMap = [];
  $("#customizer-list input").each(function() {
    resultMap.push({id:$(this).attr("value"), enabled:$(this).is(':checked')});
  });
  console.log("Saving");
  console.log(resultMap);
  
  dataToSave = JSON.stringify(resultMap);
  
  localStorage.setItem("customizedCharts", dataToSave);
  
  await saveUIPreference(resultMap);
  
  if (shouldReload) {
    $("#generic-large-modal").modal("hide");
    location.reload();
  }
}

async function saveUIPreference(resultMap) {
    const preferenceName = $('#uiPreferenceNameInput').val().trim();
    
    if (!preferenceName) {
        alert('Please enter a name for your UI preference before saving.');
        $('#uiPreferenceNameInput').focus();
        return;
    }

    if (preferenceName.length > 30) {
        alert('Preference name must be 30 characters or fewer.');
        return;
    }

    const payload = {
        name: preferenceName,
        order: resultMap
    };

    try {
        const response = await fetch('/chart-order', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }

        localStorage.setItem('lastSelectedUIPreference', preferenceName);
    } catch (error) {
        console.error('Error saving UI preference:', error);
        alert('Failed to save UI preference. Please try again.');
    }
}

function resetCustomizedData() {
  localStorage.removeItem("customizedCharts");
  $("#generic-large-modal").modal("hide");
  location.reload();
}

function updateDeleteButtonState() {
    const currentInputName = $('#uiPreferenceNameInput').val().trim();
    const $deleteBtn = $('#deleteCustomizedChartButton');

    if (!currentInputName) {
        $deleteBtn.prop('disabled', true);
        return;
    }

    let matchedOptionText = null;
    $('#uiPreferenceSelect option').each(function () {
        const optionText = $(this).text().trim();
        if (optionText.toLowerCase() === currentInputName.toLowerCase()) {
            matchedOptionText = optionText;
            return false; // Break jQuery loop
        }
    });

    const existsInDropdown = matchedOptionText !== null;
    const isBuiltIn = existsInDropdown && matchedOptionText.toLowerCase().includes('(built-in)');

    $deleteBtn.prop('disabled', !existsInDropdown || isBuiltIn);
}

async function deleteCustomizedData() {
    const preferenceName = $('#uiPreferenceNameInput').val().trim();

    if (!preferenceName) {
        alert('Please select a preference to delete.');
        return;
    }

    if (!confirm(`Are you sure you want to delete the preference "${preferenceName}"?`)) {
        return;
    }

    try {
        const response = await fetch(`/chart-order?name=${encodeURIComponent(preferenceName)}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }

        if (localStorage.getItem('lastSelectedUIPreference') === preferenceName) {
            localStorage.removeItem('lastSelectedUIPreference');
        }

        if (typeof loadAndShowUIPreferencesModal === 'function') {
            loadAndShowUIPreferencesModal();
        }

    } catch (error) {
        console.error('Error deleting UI preference:', error);
        alert('Failed to delete UI preference. Please try again.');
    }
}

function renderChart(allCharts, id) {
  const result = allCharts.filter((element)=>element.id === id);
  console.log(result);
  if (result !== undefined && result != null && result.length == 1) {
    result[0].func();
  }
}

function createSeparatorInternal(name, defaultEnabled=true) {
  allCharts.push({title:"<b>" + name + " (title)</b>", id:"__" + name, func:() => createSeparator(name), defaultEnabled: defaultEnabled, separator:true});
}

function createChartInternal(url, title, configs, defaultEnabled = true) {
  allCharts.push({title:title, id:url.replaceAll("/financials/", ""), func:() => createChart(url, title, configs), defaultEnabled: defaultEnabled, separator:false });
}

function createBubbleChartInternal(url, title, configs, defaultEnabled = true) {
  allCharts.push({title:title, id:url.replaceAll("/financials/", ""), func:() => createBubbleChart(url, title, configs), defaultEnabled: defaultEnabled, separator:false });
} 

populateProfile();

allCharts=[];
createSeparatorInternal("Income");
createChartInternal("/financials/revenue", "Revenue", {label: "Revenue"});
createChartInternal("/financials/net_income", "Net income", {label: "Net income", additionalCharts: [
  {
    "url": "/financials/fcf",
    "label": "FCF"
  },
]});
createChartInternal("/financials/eps", "EPS", {});
createChartInternal("/financials/eps_excl_rnd", "EPS excluding research and development", {
  tooltip: 'Some companies, such as AMZN reinvest most of their earnings via R&D, making EPS meaningless, but we could readd the R&D cost to see what the company could have achieved. Also EPS excluding marketing is shown, if the consumers sticiking to the brand, the marketing could be stopped.',
  label: "EPS excluding R&D",
  additionalCharts: [
  {
    "url": "/financials/eps_excl_marketing",
    "label": "EPS excluding marketing expense"
  }
]}, defaultEnabled=false);
createChartInternal("/financials/pfcf", "FCF per share", {});
createChartInternal("/financials/pfcf_fcfe", "FCFE per share", {});
createChartInternal("/financials/ebitda_per_share", "EBITDA per share", {}, defaultEnabled=false);
createChartInternal("/financials/operating_cash_flow_plus_rnd_per_share", "Operating cashflow + R&D per share", {});


createSeparatorInternal("Margins")
createChartInternal("/financials/gross_margin", "Gross margin", {suggestedMin: -20, unit: '%', label: "Gross margin", additionalCharts: [
  {
    "url": "/financials/operating_margin",
    "label": "Operating margin"
  }
]});
createChartInternal("/financials/net_margin", "Net margin", {suggestedMin: -20, unit: '%',  label: "Net margin", additionalCharts: [
  {
    "url": "/financials/fcf_margin",
    "label": "FCF margin"
  },
  {
    "url": "/financials/fcf_fcfe_margin",
    "label": "FCFE margin"
  }
]});
createChartInternal("/financials/operating_fcf_margin", "Operating FCF margin", {suggestedMin: -20, unit: '%'}, defaultEnabled=false);
createChartInternal("/financials/operating_ebitda_margin", "EBITDA margin", {suggestedMin: -20, unit: '%'}, defaultEnabled=false);

createSeparatorInternal("Expenses")
createChartInternal("/financials/marketing_per_operating_expense", "Operating expense breakdown", {unit: '%', suggestedMin: 0, suggestedMax: 110, suggestedMinOfMax: 110, label: 'Marketing expense %', 
  stacked: true,
  additionalCharts: [
  {
    "url": "/financials/rd_per_operating_expense",
    "label": "Research and development expense %"
  },
  {
    "url": "/financials/admin_per_operating_expense",
    "label": "General administrative expense %"
  },
  {
    "url": "/financials/other_per_operating_expense",
    "label": "Other expense %"
  }
]});

createSeparatorInternal("Price ratios")
createChartInternal("/financials/pe_ratio", "PE ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/price_to_op_cash_ratio", "Price to operating cash flow ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/cape_ratio", "CAPE ratio", {suggestedMin: -5, suggestedMax: 100, quarterlyEnabled: false, avgEnabled: true}, defaultEnabled=false);
createChartInternal("/financials/pfcf_ratio", "Price to FCF ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/pfcf_compensation_adjusted_ratio", "Price to compensation adjusted FCF ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/pfcf_fcfe_ratio", "Price to FCFE ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/pe_excl_rnd_ratio", "PE ratio excluding", {
  suggestedMin: -5,
  suggestedMax: 50,
  quarterlyEnabled: false,
  dropOutliers: true,
  label: 'PE ratio excluding R&D', additionalCharts: [
    {
      "url": "/financials/pe_excl_marketing_ratio",
      "label": "PE excluding marketing&sales ratio"
    },
    {
      "url": "/financials/pe_excl_amortization",
      "label": "PE excluding amortization and depreciation"
    }
  ]});
createChartInternal("/financials/price_to_gross_profit", "Price to gross profit ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true}, defaultEnabled=false);
createChartInternal("/financials/price_to_sales", "Price to sales ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/accrual_ratio", "Accrual ratio", {
  quarterlyEnabled: false,
  tooltip: 'Small or negative are better. Formula: (netIncome - FCF) / totalAssets',
}, defaultEnabled=false);


createChartInternal("/financials/past_pe_to_growth_ratio", "Trailing PEG ratio", {
  tooltip: 'Trailing PEG is the PE ratio divided by the median past [1..7] year annual EPS growth. Generally above 2 is expensive, below 1 is cheap.',
  suggestedMin: -2,
  suggestedMax: 5,
  quarterlyEnabled: false});


createChartInternal("/financials/past_cape_to_growth_ratio", "Trailing PEG ratio variations", {
  suggestedMin: -2,
  suggestedMax: 5,
  quarterlyEnabled: false,
  label: "CAPEG",
  tooltip: 'Variations of trailing PEG. CAPEG is the 4 year Shiller PE divided by the past [1..7] year annual EPS growth. The trailing revenue PEG is the same as the trailing PEG, but uses revenue growth instead of EPS growth.',
  additionalCharts: [
  {
    "url": "/financials/past_pe_to_rev_growth_ratio",
    "label": "trailing revenue PEG"
  }
]}, defaultEnabled=false);
createChartInternal("/financials/ev_over_ebitda", "EV over ebitda", {quarterlyEnabled: false, avgEnabled: true});

createChartInternal("/financials/p2b_ratio", "Price to Book ratio", {
  suggestedMin: 0,
  suggestedMax: 15,
  quarterlyEnabled: false,
  dropOutliers: true,
  label: "price / book value",
  avgEnabled: true
});



createSeparatorInternal("Debt information")


createChartInternal("/financials/cash_flow_to_debt", "Operating cash flow debt coverage", {unit: '%', quarterlyEnabled: false});
createChartInternal("/financials/short_term_coverage_ratio", "Operating cash flow short term debt coverage", {unit: '%', quarterlyEnabled: false});
createChartInternal("/financials/short_term_assets_to_total_debt", "Short term assets to total debt", {quarterlyEnabled: false});
createChartInternal("/financials/altmanz", "Altman Z score", {
  quarterlyEnabled: false,
  avgEnabled: true,
  dropOutliers: true
});
createChartInternal("/financials/runrate", "Runrate in months", {
  quarterlyEnabled: false,
  avgEnabled: true,
  dropOutliers: true,
  suggestedMin: 0,
  suggestedMax: 60,
  label: "Runrate",
  additionalCharts: [
    {
      "url": "/financials/runrate_conservative",
      "label": "Conservative runrate"
    },
    {
      "url": "/financials/runrate_optimistic",
      "label": "Optimistic runrate"
    }
  ]
});
createChartInternal("/financials/interest_coverage", "EBIT / interest", {unit: 'x'});
createChartInternal("/financials/sloan", "Sloan ratio", {
  quarterlyEnabled: false,
  tooltip: 'Sloan ratio shows if earnings closely match cashflows. Between -10% to 10% is considered safe, outside of -25% to 25% is in danger zone',
  unit: '%'
}, defaultEnabled=false);
createChartInternal("/financials/interest_expense", "Interest expense", {});
createChartInternal("/financials/interest_rate", "Interest rate", {unit: '%', quarterlyEnabled: false, avgEnabled: true});
createChartInternal("/financials/debt_to_equity", "Debt to equity", {
  quarterlyEnabled: false,
  tooltip: 'Lower is better, generally below 1 is healthy, above 2 is risky',
  suggestedMin: -10,
  suggestedMax: 10,
  avgEnabled: true
});
createChartInternal("/financials/quick_ratio", "Quick ratio", {suggestedMin: 0, suggestedMax: 5, quarterlyEnabled: false, avgEnabled: true});
createChartInternal("/financials/current_ratio", "Current ratio", {suggestedMin: 0, suggestedMax: 5, quarterlyEnabled: false, avgEnabled: true}, defaultEnabled=false);


createSeparatorInternal("Assets")
createChartInternal("/financials/current_assets", "Current assets vs liabilities", {label: "Current assets", quarterlyEnabled: false, additionalCharts: [
  {
    "url": "/financials/current_liabilities",
    "label": "Current liabilities"
  }
]});
createChartInternal("/financials/total_assets", "Total assets vs liabilities", {label: "Total assets", quarterlyEnabled: false, additionalCharts: [
  {
    "url": "/financials/total_liabilities",
    "label": "Total liabilities"
  }
]});
createChartInternal("/financials/intangible_assets_percent", "Intangible assets", {
   unit: '%',
   quarterlyEnabled: false,
   label: "Total intangible assets to total assets",
   additionalCharts: [
   {
     "url": "/financials/goodwill_percent",
     "label": "Goodwill to total assets"
   }
]});
createChartInternal("/financials/cash", "Cash and cash equivalents", {quarterlyEnabled: false});

createChartInternal("/financials/non_current_assets", "Non current assets", {quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/long_term_debt", "Debt", {
  quarterlyEnabled: false, label: "Long term debt",
  additionalCharts: [
  {
    "url": "/financials/short_term_debt",
    "label": "Short term debt"
  }
]});



createSeparatorInternal("Return ratios") 
createChartInternal("/financials/roic", "Return on invested capital", {
  unit: '%',
  quarterlyEnabled: false,
  suggestedMin: -10,
  tooltip: 'Using formula: EBIT / (totalAssets - currentLiabilities)',
  avgEnabled: true
});
createChartInternal("/financials/fcf_roic", "Return on invested capital using FCF", {
  unit: '%',
  quarterlyEnabled: false,
  suggestedMin: -10,
  avgEnabled: true,
  tooltip: 'Using formula: (fcf * (1.0 - taxRate)) / (equity + totalDebt)'
});
createChartInternal("/financials/return_on_assets", "Return on assets", {unit: '%', quarterlyEnabled: false, suggestedMin: -10, avgEnabled: true});
createChartInternal("/financials/return_on_tangible_assets", "Return on tangible assets", {unit: '%', quarterlyEnabled: false, suggestedMin: -10, avgEnabled: true});
createChartInternal("/financials/return_on_tangible_capital", "Return on tangible capital", {
  unit: '%',
  quarterlyEnabled: false,
  suggestedMin: -10,
  avgEnabled: true,
  tooltip: 'Using formula: EBIT / (workingCapital + fixedAssets)'});
createChartInternal("/financials/return_on_equity", "Return on equity", {unit: '%', quarterlyEnabled: false, suggestedMin: -10, avgEnabled: true});
createChartInternal("/financials/roiic", "Return on incremental invested capital (ROIIC)", {
  unit: '%',
  quarterlyEnabled: false,
  suggestedMin: -100,
  suggestedMax: 100,
  tooltip: 'Using formula: (NOPAT2 - NOPAT1) / (IC2 - IC1)',
  slider: {
    id: "roiic_year_slider",
    parameterName: "year",
    min: 1,
    max: 10,
    default: 7
  }
});


createSeparatorInternal("Yields")
createChartInternal("/financials/eps_yield", "Earnings flow yield", {suggestedMin: -2, suggestedMax: 50, unit: '%', label: "EPS yield", quarterlyEnabled: false,
 additionalCharts: [
  {
    "url": "/financials/fcf_yield",
    "label": "Free cash flow yield"
  },
  {
    "url": "/financials/fed_rate",
    "label": "FED funds rate"
  }
]});
createChartInternal("/financials/expected_return", "Compsite yield", {unit: '%'}, defaultEnabled=false);


createSeparatorInternal("Other")
createChartInternal("/financials/market_cap_usd", "Market cap $", {quarterlyEnabled: false, label: '$'});
createChartInternal("/financials/share_count", "Share count", {quarterlyEnabled: false});
createChartInternal("/financials/stock_compensation", "Stock compensation", {quarterlyEnabled: true});
createChartInternal("/financials/stock_compensation_per_net_income", "Stock compensation / net income", {suggestedMin: -2, unit: '%'});
createChartInternal("/financials/stock_compensation_per_fcf", "Stock compensation / FCF", {suggestedMin: -2, unit: '%'});
createChartInternal("/financials/stock_compensation_per_net_revenue", "Stock compensation / revenue", {suggestedMin: 0, unit: '%', avgEnabled: true});
createChartInternal("/financials/stock_compensation_per_market_cap", "Stock compensation / market cap", {suggestedMin: 0, unit: '%', avgEnabled: true});
createChartInternal("/financials/reinvestment_rate", "Reinvestment rate", {unit: '%', avgEnabled: true, suggestedMax: 100, suggestedMin: -30});
createChartInternal("/financials/capex_to_revenue", "CAPEX to revenue", {unit: '%', label: "CAPEX to revenue",  additionalCharts: [
  {
    "url": "/financials/rnd_to_revenue",
    "label": "R&D to revenue"
  }]
});
/*
createChartInternal("/financials/growth_capex_percent", "CAPEX percent", {unit: '%', label: "Growth CAPEX",  additionalCharts: [
  {
    "url": "/financials/maintenance_capex_percent",
    "label": "Maintenance CAPEX"
  }]
});*/
createChartInternal("/financials/acquisitions_per_market_cap", "Acquisitions to marketcap", {unit: '%'});
createChartInternal("/financials/asset_turnover_ratio", "Asset turnover ratio", {quarterlyEnabled: true}, defaultEnabled=false);
createChartInternal("/financials/pietrosky_score", "Piotrosky score", {quarterlyEnabled: false, avgEnabled: true});
createChartInternal("/financials/effective_tax_rate", "Effective tax rate", {quarterlyEnabled: true, unit: '%', avgEnabled: true}, defaultEnabled=false);
//createChartInternal("/financials/earnings_surprise", "Earnings surprise", {type: 'bar', unit: '%', quarterlyEnabled: false});



createSeparatorInternal("Dividend")
createChartInternal("/financials/dividend_yield", "Dividend yield", {unit: '%', suggestedMin: -2, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true});
createChartInternal("/financials/dividend_payout_ratio", "Dividend payout ratio", {unit: '%', suggestedMin: -2, suggestedMax: 150, avgEnabled: true});
createChartInternal("/financials/dividend_payout_ratio_with_fcf", "Dividend payout ratio FCF", {unit: '%', suggestedMin: -2, suggestedMax: 150, avgEnabled: true});
createChartInternal("/financials/dividend_paid", "Dividend paid", {quarterlyEnabled: false});
createChartInternal("/financials/dividend_yield_per_current_price", "Dividend yield on cost", {unit: '%', suggestedMin: -2, suggestedMax: 200}, defaultEnabled=false);
createChartInternal("/financials/total_dividend_per_share_since", "Cumulative dividends payed per share since", {}, defaultEnabled=true);
createChartInternal("/financials/cumulative_dividend_per_purchase_share_price", "Cumulative dividends payed divided by purchase price since", {
  unit: '%',
  tooltip: 'Percentage of purchase price returned as dividends, 100% means purchase price was payed back by dividends since investment'
}, defaultEnabled=true);
createChartInternal("/financials/share_buyback_per_net_income", "Net share buyback / net income", {
  unit: '%',
  tooltip: 'Positive means shares were bought back, negative means, shares were issued',
}, defaultEnabled=false);
createChartInternal("/financials/share_buyback_per_net_fcf", "Net share buyback / FCF", {
  unit: '%',
  tooltip: 'Positive means shares were bought back, negative means, shares were issued',
}, defaultEnabled=false);
createChartInternal("/financials/total_payout_ratio", "Total payout / net income", {
  unit: '%',
  tooltip: 'Total payout (dividend + buyback)',
});


createChartInternal("/financials/rnd_per_ocf", "Usage of operating cash flow", {
  unit: '%',
  label: 'R&D / OCF',
  tooltip: 'Capital allocatino percentage of (operating cash flow + R&D), when the total < 100% extra cash remains, otherwise extra cash used during that quarter. When denomitor is negative data point is omitted.',
 // stackedBar: true,
 // type: "bar",
  stacked: true,
  suggestedMin: 0,
  suggestedMax: 250,
  suggestedMinOfMax: 150,
  guidanceHorizontalLine: {
    yValue: 100,
    lineWidth: 1,
    color: 'red'
  },
  additionalCharts: [
   {
    "url": "/financials/dividend_per_ocf",
    "label": "Dividend / OCF"
   },
   {
    "url": "/financials/buyback_per_ocf",
    "label": "Buyback / OCF"
   },
   {
    "url": "/financials/debt_repayment_per_ocf",
    "label": "Debt repayment / OCF"
   },
   {
    "url": "/financials/capex_per_ocf",
    "label": "CAPEX / OCF"
   },
   {
    "url": "/financials/mna_per_ocf",
    "label": "M&A / OCF"
   }
 ]});
 
 

createChartInternal("/financials/mna_per_fcf", "Usage of FCF", {
  unit: '%',
  label: 'M&A / FCF',
  tooltip: 'Capital allocatino percentage of FCF, when the total < 100% extra cash remains, otherwise extra cash used during that quarter. When denomitor is negative data point is omitted.',
 // stackedBar: true,
 // type: "bar",
  stacked: true,
  suggestedMin: 0,
  suggestedMax: 250,
  suggestedMinOfMax: 150,
  colorCodeIndices: [5, 1, 2, 3, 4],
  guidanceHorizontalLine: {
    yValue: 100,
    lineWidth: 1,
    color: 'red'
  },
  additionalCharts: [
   {
    "url": "/financials/dividend_per_fcf",
    "label": "Dividend / FCF"
   },
   {
    "url": "/financials/buyback_per_fcf",
    "label": "Buyback / FCF"
   },
   {
    "url": "/financials/debt_repayment_per_fcf",
    "label": "Debt repayment / FCF"
   }
 ]});



createChartInternal("/financials/rnd_per_total", "Usage breakdown percent", {
  unit: '%',
  label: 'R&D percent',
  tooltip: 'Capital allocation percentage.',
 // stackedBar: true,
 // type: "bar",
  stacked: true,
  suggestedMin: 0,
  suggestedMax: 110,
  suggestedMinOfMax: 110,
  slider: {
    id: "perFcf",
    parameterName: "perFcf",
    min: 0,
    max: 1,
    default: 0
  },
  additionalCharts: [
   {
    "url": "/financials/dividend_per_total",
    "label": "Dividend percent"
   },
   {
    "url": "/financials/buyback_per_total",
    "label": "Buyback percent"
   },
   {
    "url": "/financials/debt_repayment_per_total",
    "label": "Debt repayment percent"
   },
   {
    "url": "/financials/capex_per_total",
    "label": "CAPEX percent"
   },
   {
    "url": "/financials/mna_per_total",
    "label": "M&A percent"
   }
 ]});
  


createSeparatorInternal("Growth")
createChartInternal("/financials/eps_growth_rate", "EPS growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false});
createChartInternal("/financials/eps_growth_rate_7yr_moving_avg", "EPS annual growth x year intervals", {
  type: 'bar',
  unit: '%',
  quarterlyEnabled: false,
  tooltip: 'Shows the annual EPS growth every x year intervals, where x is selected with the slider.<br/>So for example when 7 year is selected then at 2020 it shows the annualized EPS growth between 2013 and 2020.',
  slider: {
    id: "eps_growth_year_slider",
    parameterName: "year",
    min: 1,
    max: 10,
    default: 7
}});

createChartInternal("/financials/fcf_growth_rate", "FCF growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false});
createChartInternal("/financials/fcf_growth_rate_7yr_moving_avg", "FCF annual growth x year intervals", {
  type: 'bar',
  unit: '%',
  quarterlyEnabled: false,
  tooltip: 'Shows the annual FCF/share growth every x year intervals, where x is selected with the slider.<br/>So for example when 7 year is selected then at 2020 it shows the annualized FCF/share growth between 2013 and 2020.',
  slider: {
    id: "fcf_growth_year_slider",
    parameterName: "year",
    min: 1,
    max: 10,
    default: 7
}});

createChartInternal("/financials/revenue_growth_rate", "Revenue growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false,});

createChartInternal("/financials/revenue_growth_rate_xyr_moving_avg", "Revenue annual growth x year intervals", {
      type: 'bar',
      unit: '%',
      lazyLoad: false,
      quarterlyEnabled: false,
      tooltip: 'Shows the annual revenue growth every x year intervals, where x is selected with the slider.<br/>So for example when 7 year is selected then at 2020 it shows the annualized revenue growth between 2013 and 2020.',
      slider: {
        id: "revenue_growth_rate_xyr_moving_avg_slider",
        parameterName: "year",
        min: 1,
        max: 10,
        default: 7
}});
createChartInternal("/financials/share_count_growth_rate", "Share count growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false});
createChartInternal("/financials/dividend_growth_rate", "Dividend growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false});



/*
createSeparatorInternal("Trading")
createChartInternal("/financials/insider_trading_bought", "Insider bought shares", {
     quarterlyEnabled: false,
     type: 'bar',
     label: 'Insider bought shares',
     additionalCharts: [
     {
      "url": "/financials/insider_trading_sold",
      "label": "Insider sold stocks"
     }]
});
createChartInternal("/financials/senate_trading_bought", "Senate bought stocks", {
     quarterlyEnabled: false,
     type: 'bar',
     label: 'Senate bought stocks',
     unit: '$',
     additionalCharts: [
     {
      "url": "/financials/senate_trading_sold",
      "label": "Senate sold stocks"
     }]
});
*/


createSeparatorInternal("EM", defaultEnabled=false)
createChartInternal("/financials/5_year_pe", "5 year PE", {type: 'bar', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_pfcf", "5 year price to FCF", {type: 'bar',quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_rev_growth", "5 year revenue growth", {type: 'bar', unit: '%', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_netincome_growth", "5 year net income growth", {type: 'bar', unit: '%', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_fcf_growth", "5 year FCF growth", {type: 'bar', unit: '%', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_share_growth", "5 year share growth", {type: 'bar', unit: '%', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/5_year_roic", "5 year ROIC", {type: 'bar', quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/ltl_per_5yr_fcf", "Long term liabilities / 5yr avg FCF", {type: 'bar', quarterlyEnabled: false}, defaultEnabled=false);


createSeparatorInternal("Value")

createChartInternal("/financials/eps_dcf", "EPS DCF", {quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/fcf_dcf", "FCF DCF", {quarterlyEnabled: false}, defaultEnabled=false);
createChartInternal("/financials/dividend_dcf", "Dividend DCF", {quarterlyEnabled: false}, defaultEnabled=false);

createChartInternal("/financials/cash_per_share", "Cash per share", {quarterlyEnabled: false});
createChartInternal("/financials/equity_per_share", "Equity per share", {quarterlyEnabled: false});
createChartInternal("/financials/graham_number", "Graham number", {quarterlyEnabled: false}, defaultEnabled=false);

createChartInternal("/financials/investment_score", "Investment score", {
  quarterlyEnabled: false,
  tooltip: 'Composite score of the most important fundamentals of the company, between 0.0 (worst) and 10.0 (best)',
  suggestedMin: 0,
  suggestedMax: 10,
  avgEnabled: true
});


createSeparatorInternal("Price")
createChartInternal("/financials/price", "Price vs calculated fair value", {
   label: "price",
   quarterlyEnabled: false,
   tooltip: 'Calculated fair value is the value you get with the default form on the calculator page.',
   additionalCharts: [
  {
    "url": "/financials/default_calculator_result",
    "label": "Calculated fair value"
  }
]});
createChartInternal("/financials/drawdown", "Drawdown", {quarterlyEnabled: false, unit: '%', suggestedMin: 0, suggestedMax: 110, reverseAxis: true});
createChartInternal("/financials/days-since-ath", "Days since ATH", {quarterlyEnabled: false, unit: 'days'});

createChartInternal("/financials/volatility", "Volatility", {
  label: "Volatiltiy",
  quarterlyEnabled: false,
  suggestedMin: 0,
  suggestedMax: 110,
  guidanceHorizontalLine: {
    yValue: 30,
    lineWidth: 1,
    color: 'red'
  },
  slider: {
    id: "days",
    parameterName: "days",
    min: 100,
    max: 600,
    default: 200
  }
});

/*
createChartInternal("/financials/return_with_reinvested_dividend", "Total returns", {
  label: "Returns with reinvested dividends",
  quarterlyEnabled: false,
  tooltip: 'Returns if each dividend received is reinvested into more stocks (assumes no transaction fee or tax)',
  additionalCharts: [{
    "url": "/financials/price",
    "label": "price"
  }
]});*/


createChartInternal("/financials/price_with_dividends_growth_rate#1", "Expected returns", {
  label: "Actual return",
  quarterlyEnabled: false,
  tooltip: 'Shows expected returns vs actual returns',
  unit: '%',
  suggestedMax: 50,
  suggestedMin: -25,
  additionalCharts: [
  {
    "url": "/financials/expected_return_by_roic",
    "label": "Expected return by ROIC formula"
  },
  {
    "url": "/financials/expected_return_by_addition",
    "label": "Expected return by Bogle formula"
  },
  {
    "url": "/financials/expected_return_by_dcf",
    "label": "Expected return by DCF"
  }
]
});


createChartInternal("/financials/price_growth_rate_xyr_moving_avg_at_starting_date", "Expected returns vs x yr returns", {
  label: "Actual x year return",
  quarterlyEnabled: false,
  tooltip: 'Shows expected returns vs actual returns',
  unit: '%',
  suggestedMax: 50,
  suggestedMin: -25,
  slider: {
    id: "price_xyr_growth",
    parameterName: "year",
    min: 1,
    max: 15,
    default: 10
  },
  additionalCharts: [
  {
    "url": "/financials/expected_return_by_roic",
    "label": "Expected return by ROIC formula"
  },
  {
    "url": "/financials/expected_return_by_addition",
    "label": "Expected return by Bogle formula"
  },
  {
    "url": "/financials/expected_return_by_dcf",
    "label": "Expected return by DCF"
  }
]
});


createChartInternal("/financials/net_income_breakdown_cagr", "Return CAGR breakdown", {
  unit: '%',
  label: 'Income growth',
  tooltip: 'Breakdown of the CAGR per component',
  stackedBar: true,
  type: "bar",
  suggestedMax: 0.6,
  suggestedMin: -0.6,
  turnLogSpaceToCagr: true,
  guidanceHorizontalLine: {
    yValue: 0,
    lineWidth: 1,
    color: 'red'
  },
  additionalCharts: [
   {
    "url": "/financials/multiple_expansion_breakdown_cagr",
    "label": "Multiple expansion"
   },
   {
    "url": "/financials/share_buyback_breakdown_cagr",
    "label": "Buyback"
   },
   {
    "url": "/financials/dividend_breakdown_cagr",
    "label": "Dividends"
   }
 ]});



createChartInternal("/financials/price_growth_rate", "Price growth", {type: 'bar', quarterlyEnabled: false, unit: '%'}, defaultEnabled=false);
createChartInternal("/financials/price_with_dividends_growth_rate", "Returns (with dividends reinvested)", {type: 'bar', quarterlyEnabled: false, unit: '%'});
createChartInternal("/financials/price_growth_rate_xyr_moving_avg", "Returns x year interval", {
  type: 'bar',
  quarterlyEnabled: false,
  unit: '%',
  tooltip: 'Shows the total annualized returns every x year intervals, where x is selected with the slider.<br/>So for example when 7 year is selected then at 2020 it shows the annualized returns between 2013 and 2020.',
  slider: {
    id: "eps_growth_year_slider",
    parameterName: "year",
    min: 1,
    max: 10,
    default: 7
  }
});

/*
createChartInternal("/financials/price_growth_rate_xyr_moving_avg_trailing", "PE vs growth", {
  quarterlyEnabled: false,
  tooltip: 'Compares PE with return',
  label: "CAGR",
  suggestedMin: -5,
  suggestedMax: 60,
  slider: {
    id: "eps_growth_year_slider",
    parameterName: "year",
    min: 1,
    max: 25,
    default: 10
  },
  additionalCharts: [{
    "url": "/financials/pe_ratio",
    "label": "pe ratio"
  }]
});*/

createBubbleChartInternal("/financials/pe_vs_growth_bubble", "PE vs returns bubble", {
  xAxisLabel: 'pe',
  yAxisLabel: 'CAGR',
  addToRowId: "pe_cape_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
createBubbleChartInternal("/financials/cape_vs_growth_bubble", "CAPE vs returns bubble", {
  xAxisLabel: 'cape',
  yAxisLabel: 'CAGR',
  addToRowId: "pe_cape_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
createBubbleChartInternal("/financials/pfcf_vs_growth_bubble", "Price to FCF vs returns", {
  xAxisLabel: 'price to FCF',
  yAxisLabel: 'CAGR',
  addToRowId: "pe_cape_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
/*
createBubbleChartInternal("/financials/pocf_vs_growth_bubble", "Price to OCF vs returns", {
  xAxisLabel: 'price to operating cash flow',
  yAxisLabel: 'CAGR',
  addToRowId: "cash_flow_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});*/
createBubbleChartInternal("/financials/investmentscore_vs_returns_bubble", "Investment score vs returns", {
  xAxisLabel: 'price to operating cash flow',
  yAxisLabel: 'CAGR',
  addToRowId: "cash_flow_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
createBubbleChartInternal("/financials/pbook_vs_growth_bubble", "Price to book vs returns", {
  xAxisLabel: 'price to book',
  yAxisLabel: 'CAGR',
  addToRowId: "cash_flow_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
/*
createBubbleChartInternal("/financials/growth_vs_returns_bubble", "Growth vs returns", {
  xAxisLabel: '3yr revenue growth',
  yAxisLabel: 'CAGR',
  addToRowId: "cash_flow_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});
*/
createBubbleChartInternal("/financials/peg_vs_growth_bubble", "PEG vs returns", {
  xAxisLabel: 'trailing PEG ratio',
  yAxisLabel: 'CAGR',
  addToRowId: "cash_flow_bubble_row",
  enableTransactionHistory: false,
  slider: {
    id: "years",
    parameterName: "year",
    min: 1,
    max: 20,
    default: 10
  }
});

createBubbleChartInternal("/financials/pe_vs_buyback_bubble", "PE vs buyback bubble", {
  xAxisLabel: 'pe',
  yAxisLabel: 'buyback',
  addToRowId: "pe_buyback_bubble",
  enableTransactionHistory: false,
});

createBubbleChartInternal("/financials/pfcf_vs_buyback_bubble", "PFCF vs buyback bubble", {
  xAxisLabel: 'price/fcf',
  yAxisLabel: 'buyback',
  addToRowId: "pe_buyback_bubble",
  enableTransactionHistory: false,
});

createBubbleChartInternal("/financials/book_vs_buyback_bubble", "Book ratio vs buyback bubble", {
  xAxisLabel: 'book ratio',
  yAxisLabel: 'buyback',
  addToRowId: "pe_buyback_bubble",
  enableTransactionHistory: false,
});

/*
createChartInternal("/financials/detailed_price_with_dividends", "Stock price with dividends",{
  quarterlyEnabled: false,
  transactionHistoryDefaultState: true
});*/

createChartInternal("/financials/detailed_price", "Stock price",{
  quarterlyEnabled: false,
  transactionHistoryDefaultState: true,
  label: "Price",
  slider: {
    id: "detailed_price_percent",
    parameterName: "percent",
    min: 1,
    max: 100,
    default: 100,
    onReleaseTrigger: true
  },
  additionalCharts: [
   {
    "url": "/financials/detailed_price_with_dividends",
    "label": "With dividends reinvested"
   }]
});

var currentlySavedCharts = getCurrentlySavedCustomizedCharts();
for (var k=0; k<currentlySavedCharts.length; ++k) {
  if (currentlySavedCharts[k].enabled) {
    renderChart(allCharts, currentlySavedCharts[k].id);
  }
}


addFlags();

var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
  return new bootstrap.Tooltip(tooltipTriggerEl)
})