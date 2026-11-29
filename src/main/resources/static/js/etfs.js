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

              document.getElementById("stock-description").innerHTML = innerHtml;
              $("#show-description-link").click(function() {
                $("#stock-description").toggleClass("hidden-element");
              });
            }
          })
          .catch(err => { console.log(err); });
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
createChartInternal("/financials/eps", "EPS", {});
createChartInternal("/financials/pfcf", "FCF per share", {});


createSeparatorInternal("Price ratios")
createChartInternal("/financials/pe_ratio", "PE ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});
createChartInternal("/financials/pfcf_ratio", "Price to FCF ratio", {suggestedMin: -5, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true, dropOutliers: true});



createSeparatorInternal("Dividend")
createChartInternal("/financials/dividend_yield", "Dividend yield", {unit: '%', suggestedMin: -2, suggestedMax: 50, quarterlyEnabled: false, avgEnabled: true});

createChartInternal("/financials/revenue_growth_rate", "Revenue growth annual", {type: 'bar', unit: '%', quarterlyEnabled: false,});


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

createChartInternal("/financials/return_with_reinvested_dividend", "Total returns", {
  label: "Returns with reinvested dividends",
  quarterlyEnabled: false,
  tooltip: 'Returns if each dividend received is reinvested into more stocks (assumes no transaction fee or tax)',
  additionalCharts: [{
    "url": "/financials/price",
    "label": "price"
  }
]});


createChartInternal("/financials/detailed_price", "Stock price", {quarterlyEnabled: false, transactionHistoryDefaultState: true});

for (var k=0; k<allCharts.length; ++k) {
    renderChart(allCharts, allCharts[k].id);
}


var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
  return new bootstrap.Tooltip(tooltipTriggerEl)
})