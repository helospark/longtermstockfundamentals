package com.helospark.financialdata;

import static com.helospark.financialdata.service.Helpers.findIndexWithOrBeforeDate;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.Comparator;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.auth0.jwt.interfaces.DecodedJWT;
import com.helospark.financialdata.domain.CompanyFinancials;
import com.helospark.financialdata.domain.HistoricalPriceElement;
import com.helospark.financialdata.domain.SimpleDateDataElement;
import com.helospark.financialdata.management.inspire.InspirationProvider;
import com.helospark.financialdata.management.screener.ScreenerController;
import com.helospark.financialdata.management.user.LoginController;
import com.helospark.financialdata.management.user.ViewedStocksService;
import com.helospark.financialdata.management.user.repository.AccountType;
import com.helospark.financialdata.management.user.repository.FreeStockRepository;
import com.helospark.financialdata.management.user.repository.User;
import com.helospark.financialdata.management.user.repository.UserRepository;
import com.helospark.financialdata.management.watchlist.repository.LatestPriceProvider;
import com.helospark.financialdata.management.watchlist.repository.WatchlistElement;
import com.helospark.financialdata.management.watchlist.repository.WatchlistService;
import com.helospark.financialdata.service.DataLoader;
import com.helospark.financialdata.service.DrawDownService;
import com.helospark.financialdata.service.GrowthCalculator;
import com.helospark.financialdata.service.MarginCalculator;
import com.helospark.financialdata.service.RatioCalculator;
import com.helospark.financialdata.service.ReturnWithDividendCalculator;
import com.helospark.financialdata.service.RoicCalculator;
import com.helospark.financialdata.service.SymbolAtGlanceProvider;
import com.helospark.financialdata.service.exchanges.Exchanges;
import com.helospark.financialdata.util.glance.AtGlanceData;
import com.helospark.financialdata.util.spconstituents.PortfolioCompareGenerator;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Min;

@Controller
@RequestMapping("/")
public class ViewController {
    private static final Logger LOGGER = LoggerFactory.getLogger(ViewController.class);
    @Autowired
    private SymbolAtGlanceProvider symbolIndexProvider;
    @Autowired
    private LoginController loginController;
    @Autowired
    private ViewedStocksService viewedStocksService;
    @Autowired
    private FreeStockRepository freeStockRepository;
    @Autowired
    private InspirationProvider inspirationProvider;
    @Autowired
    private ScreenerController screenerController;
    @Autowired
    private LatestPriceProvider latestPriceProvider;
    @Autowired
    private WatchlistService watchlistService;
    @Autowired
    private PortfolioCompareGenerator compareGenerator;
    @Autowired
    private UserRepository userRepository;

    @GetMapping("/stock/{stock}")
    public String stock(@PathVariable("stock") String stock, Model model, HttpServletRequest request, RedirectAttributes redirectAttributes,
            @RequestParam(required = false, name = "stockGame") boolean stockGame) {
        // Support base64-encoded ticker (prefixed with "base64:") so the ticker is not revealed in the URL.
        if (stock != null && stock.startsWith("base64:")) {
            String encoded = stock.substring("base64:".length());
            stock = new String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8);
        }
        if (!symbolIndexProvider.doesCompanyExists(stock)) {
            return "redirect:/stock/AAPL?error=Stock not found";
        } else {
            fillModelWithCommonStockData(stock, model, request);
            model.addAttribute("stockGame", stockGame);
            return "stock";
        }
    }

    @GetMapping("/etf/{stock}")
    public String etf(@PathVariable("stock") String stock, Model model, HttpServletRequest request, RedirectAttributes redirectAttributes) {
        if (!symbolIndexProvider.doesCompanyExists(stock)) {
            return "redirect:/stock/AAPL?error=Stock not found";
        } else {
            fillModelWithCommonStockData(stock, model, request);
            return "etf";
        }
    }

    @GetMapping("/reference-tables")
    public String referenceTables(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request) {
        model.addAttribute("stock", stock);
        return "reference-tables";
    }

    @GetMapping("/stock-game")
    public String stockGame(Model model, HttpServletRequest request,
            @RequestParam(name = "startYear", required = false, defaultValue = "2016") @Min(2011) int startYear,
            @RequestParam(name = "endYear", required = false, defaultValue = "2018") @Min(2011) int endYear,
            @RequestParam(name = "selection", required = false, defaultValue = "SP500") StockSourceSelection selection,
            @RequestParam(name = "minMarketCap", required = false, defaultValue = "0.0") double minMarketCap,
            @RequestParam(name = "revenueGrowth", required = false) Double revenueGrowthFilter,
            @RequestParam(name = "minDrawdown", required = false) Double minDrawdown,
            @RequestParam(name = "minInvestmentScore", required = false) Double minInvestmentScore,
            @RequestParam(required = false, name = "stock") String stockBase64,
            @RequestParam(required = false, name = "endDate") String endDateString) {
        LocalDate randomDate = getRandomDate(startYear, endYear);
        Set<String> symbolsRaw;

        if (startYear > endYear) {
            int tmp = startYear;
            startYear = endYear;
            endYear = tmp;
        }
        if (endYear > LocalDate.now().getYear()) {
            endYear = LocalDate.now().getYear();
        }
        if (minMarketCap > 10.0) {
            minMarketCap = 10.0;
        }

        // If a base64-encoded stock was passed (stock game "Show" / "Exit"), use that stock directly
        String forcedStock = null;
        if (stockBase64 != null && stockBase64.startsWith("base64:")) {
            String encoded = stockBase64.substring("base64:".length());
            forcedStock = new String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8);
        }

        // Override the random date with endDate if provided (navigating between stock/calculator while in game)
        if (endDateString != null) {
            randomDate = LocalDate.parse(endDateString);
        }

        switch (selection) {
            case ALL:
                symbolsRaw = DataLoader.provideAllSymbols();
                break;
            case SP500:
                symbolsRaw = DataLoader.provideSp500SymbolsOnDate(randomDate);
                break;
            case US:
                symbolsRaw = DataLoader.provideUsSymbols();
                break;
            case US_HEADQUARTER:
                symbolsRaw = DataLoader.provideUsSymbols();
                break;
            case NASDAQ_NYSE:
                symbolsRaw = DataLoader.provideSymbolsFromNasdaqNyse();
                break;
            default:
                symbolsRaw = DataLoader.provideSp500Symbols();
        }

        Map<String, AtGlanceData> atGlanceData = symbolIndexProvider.loadAtGlanceDataClosestToDate(randomDate).orElse(Map.of());

        List<String> symbols = new ArrayList<>(symbolsRaw);

        Collections.shuffle(symbols);

        String stock = null;
        CompanyFinancials companyDateLimited = null;
        boolean found = false;

        if (forcedStock != null && symbolIndexProvider.doesCompanyExists(forcedStock)) {
            stock = forcedStock;
            companyDateLimited = DataLoader.readFinancials(stock, randomDate);
            found = companyDateLimited != null && companyDateLimited.financials.size() > 10;
        } else {
            for (int i = 0; i < 1000 && i < symbols.size(); ++i) {
                stock = symbols.get(i);

                AtGlanceData atGlance = atGlanceData.get(stock);

                if (atGlance != null &&
                        atGlance.marketCapUsd / 1000.0 > minMarketCap &&
                        minValue(revenueGrowthFilter, atGlance.revenueGrowth2yr) &&
                        minValue(minDrawdown, atGlance.drawdown) &&
                        minValue(minInvestmentScore, atGlance.investmentScore)) {

                    companyDateLimited = DataLoader.readFinancials(stock, randomDate);

                    if (companyDateLimited.profile == null) {
                        continue;
                    }

                    if (selection.equals(StockSourceSelection.US_HEADQUARTER) && !"US".equals(companyDateLimited.profile.country)) {
                        continue;
                    }

                    if (companyDateLimited.financials.size() < 10) {
                        continue;
                    }
                    if (startYear - companyDateLimited.financials.get(0).date.getYear() > 2) { // company has not reported for 2 years, probably delisted or bankrupt already
                        continue;
                    }

                    if (companyDateLimited.financials.size() > 10) {
                        found = true;
                        break;
                    }
                }

            }

            if (companyDateLimited == null || !found) {
                System.out.println("EMPTY game filter");
                for (int i = 0; i < symbols.size(); ++i) {
                    stock = symbols.get(i);
                    CompanyFinancials company = DataLoader.readFinancials(stock);
                    companyDateLimited = DataLoader.readFinancials(stock, randomDate);
                    if (company.financials.size() > 10 && companyDateLimited.financials.size() > 10) {
                        break;
                    }
                }
            }
        }

        fillModelWithCommonStockData(stock, model, request);

        CompanyFinancials company = DataLoader.readFinancials(stock);
        List<HistoricalPriceElement> prices = DataLoader.readHistoricalPrice(stock, 500);
        double cagr = ReturnWithDividendCalculator.getCagrBetweenDetailed(company, prices, randomDate, prices.get(0).date).orElse(0.0);
        double totalReturn = ReturnWithDividendCalculator.getTotalReturnBetweenDetailed(company, prices, randomDate, prices.get(0).date).orElse(0.0);

        String countryName = "unknown country";
        if (companyDateLimited.profile.country != null) {
            Locale countryLocale = new Locale("", companyDateLimited.profile.country);
            countryName = countryLocale.getDisplayCountry();
        }
        String sector = orUnknown(companyDateLimited.profile.sector) + " (" + orUnknown(companyDateLimited.profile.industry) + ")";
        String companyName = orUnknown(companyDateLimited.profile.companyName);
        var stockGameData = new StockGameData(randomDate, cagr, sector, companyName, countryName, totalReturn);

        model.addAttribute("stockGame", true);
        model.addAttribute("stockGameData", stockGameData);

        final LocalDate endDateLocal = randomDate;

        // Max drawdown and max possible return CAGR from endDate forward to present
        List<SimpleDateDataElement> drawdownChart = DrawDownService.getDrawdownChart(DataLoader.readHistoricalPrice(stock, 500, null));
        Optional<SimpleDateDataElement> maxDrawdownOpt = drawdownChart.stream()
                .filter(p -> p.getDate().isAfter(endDateLocal) || p.getDate().isEqual(endDateLocal))
                .min(Comparator.comparingDouble(a -> a.value != null ? a.value : 100.0))
                .map(a -> new SimpleDateDataElement(a.date, 100.0 - a.value));
        if (maxDrawdownOpt.isPresent()) {
            model.addAttribute("maxDrawdownPercent", maxDrawdownOpt.get().value);
            model.addAttribute("maxDrawdownDate", maxDrawdownOpt.get().date.toString());
        }

        List<SimpleDateDataElement> priceGrowth = ReturnWithDividendCalculator.gerPriceGrowthInternalDetailed(company, DataLoader.readHistoricalPrice(stock, 500, null));

        SimpleDateDataElement startPrice = priceGrowth.stream()
                .filter(p -> p.getDate().isBefore(endDateLocal) || p.getDate().isEqual(endDateLocal))
                .max(Comparator.comparing(SimpleDateDataElement::getDate))
                .orElse(null);

        SimpleDateDataElement maxPriceAfterEndDate = priceGrowth.stream()
                .filter(p -> p.getDate().isAfter(endDateLocal) && p.value != null)
                .max(Comparator.comparingDouble(p -> p.value))
                .orElse(null);

        if (startPrice != null && maxPriceAfterEndDate != null) {
            Optional<Double> maxReturnCagrOpt = ReturnWithDividendCalculator.getCagrBetween(company, endDateLocal, maxPriceAfterEndDate.getDate());
            if (maxReturnCagrOpt.isPresent()) {
                Optional<Double> maxTotalReturnOpt = GrowthCalculator.calculateTotalReturn(maxPriceAfterEndDate.value, startPrice.value);
                if (maxTotalReturnOpt.isPresent()) {
                    model.addAttribute("maxReturnCagr", maxReturnCagrOpt.get());
                    model.addAttribute("maxReturnTotalReturn", maxTotalReturnOpt.get());
                    model.addAttribute("maxReturnDate", maxPriceAfterEndDate.getDate().toString());
                }
            }
        }

        return "stock";
    }

    private boolean minValue(Double filteredValue, float actualValue) {
        return (filteredValue == null || actualValue > filteredValue);
    }

    private String orUnknown(String sector) {
        if (sector != null) {
            return sector;
        } else {
            return "unknown";
        }
    }

    public static enum StockSourceSelection {
        SP500,
        ALL,
        US,
        US_HEADQUARTER,
        NASDAQ_NYSE;
    }

    public static class StockGameData {
        public LocalDate date;
        public double cagr;
        public String industry;
        public String name;
        public String country;
        public double totalReturn;

        public StockGameData(LocalDate date, double cagr, String indusstry, String name, String country, double totalReturn) {
            this.date = date;
            this.cagr = cagr;
            this.industry = indusstry;
            this.name = name;
            this.country = country;
            this.totalReturn = totalReturn;
        }

    }

    public static LocalDate getRandomDate(int startYear, int endYear) {
        LocalDate startDate = LocalDate.of(startYear, 1, 1);
        LocalDate endDate = LocalDate.of(endYear, 12, 31);
        long daysBetween = ChronoUnit.DAYS.between(startDate, endDate);

        if (daysBetween <= 0) {
            return startDate;
        }
        long randomDays = ThreadLocalRandom.current().nextLong(0, daysBetween + 1);
        return startDate.plusDays(randomDays);
    }

    @GetMapping("/stock")
    public String stockSearch(Model model, @RequestParam("error") String error) {
        model.addAttribute("error", error);
        return "stock_search";
    }

    @GetMapping("/")
    public String index(Model model) {
        return "index";
    }

    @GetMapping("/portfolio")
    public String portfolio(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request,
            @RequestParam(defaultValue = "true", name = "onlyOwned", required = false) boolean onlyOwned) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            model.addAttribute("allowed", false);
        }
        model.addAttribute("stock", stock);

        model.addAttribute("onlyOwned", onlyOwned);

        model.addAttribute("supportedCurrencies", DataLoader.getSupportedCurrencies().stream().map(a -> "CASH." + a).collect(Collectors.joining(",")));

        return "portfolio";
    }

    @GetMapping("/extended-history")
    public String extendedHistory(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request,
            @RequestParam(defaultValue = "true", name = "onlyOwned", required = false) boolean onlyOwned) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            model.addAttribute("allowed", false);
        }
        model.addAttribute("stock", stock);

        return "extended-history";
    }

    @GetMapping("/portfolio-compare")
    public String portfolioCompare(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            model.addAttribute("allowed", false);
        } else {
            model.addAttribute("compareList", compareGenerator.generate(request));
        }
        model.addAttribute("stock", stock);

        return "portfolio-compare";
    }

    @GetMapping("/summary")
    public String summary(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            model.addAttribute("allowed", false);
        }
        model.addAttribute("stock", stock);

        return "summary";
    }

    @GetMapping("/faq")
    public String faq(Model model) {
        return "faq";
    }

    @GetMapping("/inspire")
    public String inspire(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request) {
        fillModelWithCommonStockData(stock, model, request);

        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        model.addAttribute("inspirations", inspirationProvider.getAvailablePortfolios());
        model.addAttribute("allowed", jwtOptional.isPresent());

        return "inspire";
    }

    @GetMapping("/profile")
    public String profile(Model model, HttpServletRequest request) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            return "redirect:/";
        }
        var jwt = jwtOptional.get();
        AccountType accountType = loginController.getAccountType(jwt);
        int viewLimit = viewedStocksService.getAllowedViewCount(accountType);
        model.addAttribute("viewLimitText", viewLimit == Integer.MAX_VALUE ? "∞" : Integer.toString(viewLimit));
        model.addAttribute("currentlyViewText", viewedStocksService.getViewCount(jwt.getSubject()));

        return "profile";
    }

    @GetMapping("/site-map")
    public String siteMap(Model model) {
        List<Pair> exchanges = new ArrayList<>();
        for (var exchange : Exchanges.values()) {
            exchanges.add(new Pair(exchange.name(), exchange.getName()));
        }
        model.addAttribute("exchanges", exchanges);
        return "sitemap";
    }

    @GetMapping("/screener")
    public String screener(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock, HttpServletRequest request) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (!jwtOptional.isPresent()) {
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            model.addAttribute("allowed", false);
        }
        model.addAttribute("stock", stock);

        model.addAttribute("screenerFields", screenerController.getScreenerDescriptions());
        model.addAttribute("operators", screenerController.getScreenerOperators());
        model.addAttribute("exchanges", Exchanges.getIdToNameMap());
        model.addAttribute("backtestDates", screenerController.getBacktestDates());
        return "screener";
    }

    @GetMapping("/site-map/exchange/{exchange}")
    public String siteMap(Model model, @PathVariable("exchange") String exchangeString) {
        List<Pair> stocks = new ArrayList<>();
        var exchange = Exchanges.fromString(exchangeString);

        Set<String> symbols = DataLoader.provideSymbolsIn(Set.of(exchange));

        for (var symbol : symbols) {
            String name = symbolIndexProvider.getCompanyName(symbol).orElse("");
            stocks.add(new Pair(symbol, name));
        }

        model.addAttribute("stocks", stocks);
        return "sitemap";
    }

    static class Pair {
        public String symbol;
        public String name;

        public Pair(String symbol, String name) {
            this.symbol = symbol;
            this.name = name;
        }

    }

    static class CalculatorFunctions {
        Function<CompanyFinancials, Double> payoutRatio;
        Function<CompanyFinancials, Double> margin;
        Function<CompanyFinancials, Double> multiple;

        private CalculatorFunctions(Builder builder) {
            this.payoutRatio = builder.payoutRatio;
            this.margin = builder.margin;
            this.multiple = builder.multiple;
        }

        public static Builder builder() {
            return new Builder();
        }

        public static final class Builder {
            private Function<CompanyFinancials, Double> payoutRatio;
            private Function<CompanyFinancials, Double> margin;
            private Function<CompanyFinancials, Double> multiple;

            private Builder() {
            }

            public Builder withPayoutRatio(Function<CompanyFinancials, Double> payoutRatio) {
                this.payoutRatio = payoutRatio;
                return this;
            }

            public Builder withMargin(Function<CompanyFinancials, Double> margin) {
                this.margin = margin;
                return this;
            }

            public Builder withMultiple(Function<CompanyFinancials, Double> multiple) {
                this.multiple = multiple;
                return this;
            }

            public CalculatorFunctions build() {
                return new CalculatorFunctions(this);
            }
        }

    }

    @GetMapping("/calculator/{stock}")
    public String calculator(@PathVariable("stock") String stock, Model model, HttpServletRequest request, RedirectAttributes redirectAttributes,
            @RequestParam(required = false, name = "startMargin") Double startMarginParam,
            @RequestParam(required = false, name = "endMargin") Double endMarginParam,
            @RequestParam(required = false, name = "startGrowth") Double startGrowthParam,
            @RequestParam(required = false, name = "endGrowth") Double endGrowthParam,
            @RequestParam(required = false, name = "startShareChange") Double startShareChangeParam,
            @RequestParam(required = false, name = "endShareChange") Double endShareChangeParam,
            @RequestParam(required = false, name = "discount") Double discountParam,
            @RequestParam(required = false, name = "endMultiple") Double endMultipleParam,
            @RequestParam(required = false, name = "startPayout") Double startPayoutRatio,
            @RequestParam(required = false, name = "endPayout") Double endPayoutRatio,
            @RequestParam(required = false, name = "type") String type,
            @RequestParam(required = false, name = "historical") String historical,
            @RequestParam(required = false, name = "endDate") String endDate,
            @RequestParam(required = false, name = "stockGame") boolean stockGame) {
        // Support base64-encoded ticker (prefixed with "base64:") so the ticker is not revealed in the URL.
        if (stock != null && stock.startsWith("base64:")) {
            String encoded = stock.substring("base64:".length());
            stock = new String(Base64.getDecoder().decode(encoded), StandardCharsets.UTF_8);
        }
        if (!symbolIndexProvider.doesCompanyExists(stock)) {
            redirectAttributes.addAttribute("generalInfo", "stock_not_found");
            return "redirect:/";
        } else {
            fillModelWithCommonStockData(stock, model, request);

            if (type == null) {
                type = "eps";
            }

            if (Boolean.TRUE.equals(model.getAttribute("allowed"))) {
                CompanyFinancials company = DataLoader.readFinancials(stock);

                var tradingCurrency = Optional.ofNullable(company.profile.currency).orElse("");
                var reportedCurrency = Optional.ofNullable(company.profile.reportedCurrency).orElse("");
                List<HistoricalPriceElement> allPrices = DataLoader.readHistoricalPrice(stock, 500, null);
                LocalDate now = allPrices.get(0).date;
                final LocalDate fxDate;
                final int index;
                final double offset;
                if (endDate != null) {
                    LocalDate endDateLocal = LocalDate.parse(endDate);
                    int computedIndex = findIndexWithOrBeforeDate(company.financials, endDateLocal);
                    index = computedIndex < 0 ? 0 : computedIndex;
                    fxDate = endDateLocal;
                    offset = Math.abs(ChronoUnit.DAYS.between(endDateLocal, now)) / 365.0;

                    Optional<Double> actualCagr = ReturnWithDividendCalculator.getCagrBetweenDetailed(company, allPrices, endDateLocal, now);
                    model.addAttribute("actualCagr", actualCagr.orElse(null));

                    LocalDate tenYearEnd = endDateLocal.plusYears(10);
                    if (tenYearEnd.isAfter(now)) {
                        tenYearEnd = now;
                    }
                    Optional<Double> actualCagr10yr = ReturnWithDividendCalculator.getCagrBetweenDetailed(company, allPrices, endDateLocal, tenYearEnd);
                    model.addAttribute("actualCagr10yr", actualCagr10yr.orElse(null));

                    if (stockGame) {
                        String industry = orUnknown(company.profile.industry);
                        String countryName = "unknown country";
                        if (company.profile.country != null) {
                            Locale countryLocale = new Locale("", company.profile.country);
                            countryName = countryLocale.getDisplayCountry();
                        }
                        String displayCompanyName = orUnknown(company.profile.companyName);

                        double totalReturn = GrowthCalculator.calculateTotalReturnFromCagr(actualCagr.orElse(0.0), endDateLocal, now);

                        double totalReturn10yr = GrowthCalculator.calculateTotalReturnFromCagr(actualCagr10yr.orElse(0.0), endDateLocal, tenYearEnd);

                        var stockGameData = new StockGameData(endDateLocal, actualCagr.orElse(0.0), industry, displayCompanyName, countryName, totalReturn);
                        model.addAttribute("stockGameData", stockGameData);
                        model.addAttribute("actualCagr10yrTotalReturn", totalReturn10yr);

                        List<SimpleDateDataElement> drawdownChart = DrawDownService.getDrawdownChart(allPrices);
                        Optional<SimpleDateDataElement> maxDrawdownOpt = drawdownChart.stream()
                                .filter(p -> p.getDate().isAfter(endDateLocal) || p.getDate().isEqual(endDateLocal))
                                .min(Comparator.comparingDouble(a -> a.value != null ? a.value : 100.0))
                                .map(a -> new SimpleDateDataElement(a.date, 100.0 - a.value));
                        if (maxDrawdownOpt.isPresent()) {
                            // Drawdown value is already in percent, do not multiply by 100
                            model.addAttribute("maxDrawdownPercent", maxDrawdownOpt.get().value);
                            model.addAttribute("maxDrawdownDate", maxDrawdownOpt.get().date.toString());
                        }

                        List<SimpleDateDataElement> priceGrowth = ReturnWithDividendCalculator.gerPriceGrowthInternalDetailed(company, allPrices);

                        SimpleDateDataElement startPrice = priceGrowth.stream()
                                .filter(p -> p.getDate().isBefore(endDateLocal) || p.getDate().isEqual(endDateLocal))
                                .max(Comparator.comparing(SimpleDateDataElement::getDate))
                                .orElse(null);

                        SimpleDateDataElement maxPriceAfterEndDate = priceGrowth.stream()
                                .filter(p -> p.getDate().isAfter(endDateLocal) && p.value != null)
                                .max(Comparator.comparingDouble(p -> p.value))
                                .orElse(null);

                        if (startPrice != null && maxPriceAfterEndDate != null) {
                            Optional<Double> maxReturnCagrOpt = ReturnWithDividendCalculator.getCagrBetween(company, endDateLocal, maxPriceAfterEndDate.getDate());
                            if (maxReturnCagrOpt.isPresent()) {
                                Optional<Double> maxTotalReturnOpt = GrowthCalculator.calculateTotalReturn(maxPriceAfterEndDate.value, startPrice.value);
                                if (maxTotalReturnOpt.isPresent()) {
                                    model.addAttribute("maxReturnCagr", maxReturnCagrOpt.get());
                                    model.addAttribute("maxReturnTotalReturn", maxTotalReturnOpt.get());
                                    model.addAttribute("maxReturnDate", maxPriceAfterEndDate.getDate().toString());
                                }
                            }
                        }
                    }
                } else {
                    index = 0;
                    offset = 0.0;
                    fxDate = now;
                }
                double latestPriceInTradingCurrency;
                if (endDate != null && company.financials.size() > 0) {
                    latestPriceInTradingCurrency = company.financials.get(index).priceTradingCurrency;
                } else {
                    latestPriceInTradingCurrency = latestPriceProvider.provideLatestPrice(stock);
                    if (tradingCurrency.equals("GBp")) {
                        latestPriceInTradingCurrency /= 100;
                        tradingCurrency = "GBP";
                    }
                }
                double latestPriceFinal = DataLoader.convertFx(latestPriceInTradingCurrency, tradingCurrency, reportedCurrency, fxDate, true).orElse(latestPriceInTradingCurrency);

                List<String> availableDates = new ArrayList<>();
                if (company.financials != null) {
                    for (int i = 0; i < company.financials.size(); i++) {
                        // ensure the oldest offered date still has at least 2 years (~8 quarters) of data
                        if (company.financials.size() - i >= 8) {
                            availableDates.add(company.financials.get(i).getDate().toString());
                        }
                    }
                }
                model.addAttribute("availableDates", availableDates);

                Map<String, CalculatorFunctions> calculatorFunctions = Map.of(
                        "eps", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgNetMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvg(company2.financials, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToEarningsRatio(latestPriceFinal, company2.financials.get(index)))
                                .build(),
                        "fcf", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgFcfMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvgFcf(company2.financials, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToFcfPerShareRatio(latestPriceFinal, company2.financials.get(index)))
                                .build(),
                        "adjusted_fcf", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgAdjustedFcfMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvgAdjustedFcf(company2.financials, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToAdjustedFcfPerShareRatio(latestPriceFinal, company2.financials.get(index)))
                                .build(),
                        "fcfe", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgFcfeMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvgFcfe(company2, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToFcfePerShareRatio(latestPriceFinal, company2, index))
                                .build(),
                        "operating_cashflow", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgOperatingCashFlowMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvgOperatingCashFlow(company2.financials, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToOpCashflowRatio(latestPriceFinal, company2.financials.get(index)))
                                .build(),
                        "residual_income", CalculatorFunctions.builder()
                                .withMargin(company2 -> MarginCalculator.getAvgNetMargin(company2.financials, index))
                                .withPayoutRatio(company2 -> RatioCalculator.calculateDividendPayoutRatioAvg(company2.financials, index))
                                .withMultiple(company2 -> RatioCalculator.calculatePriceToBookRatio(latestPriceFinal, company2.financials.get(index)))
                                .build());

                if (company.financials.size() > 0) {
                    Double startGrowth = startGrowthParam;
                    if (startGrowth == null) {
                        startGrowth = GrowthCalculator.getMedianRevenueGrowth(company.financials, 8, offset).orElse(10.0);
                    }
                    Double startMargin = startMarginParam;
                    if (startMargin == null) {
                        startMargin = calculatorFunctions.get(type).margin.apply(company) * 100.0;
                    }

                    Double startShareCountGrowth = startShareChangeParam;
                    if (startShareCountGrowth == null) {
                        startShareCountGrowth = GrowthCalculator.getShareCountGrowthInInterval(company.financials, offset + 5, offset).orElse(0.0);
                    }
                    double endGrowth = nonNullOf(endGrowthParam, startGrowth * 0.7);

                    Double endShareCountGrowth = endShareChangeParam;
                    if (endShareCountGrowth == null) {
                        endShareCountGrowth = startShareCountGrowth;
                    }

                    Double startMultiple = calculatorFunctions.get(type).multiple.apply(company);
                    Double endMultiple = endMultipleParam;
                    if (endMultiple == null) {

                        if (type.equals("operating_cashflow")) {
                            endMultiple = Optional.ofNullable(RatioCalculator.calculatePriceToOpCashflowRatio(latestPriceFinal, company.financials.get(index))).orElse(12.0);
                        } else if (type.equals("residual_income")) {

                            double roeDecreaseMultipleByEndPeriod = 0.92;
                            double roe = RoicCalculator.calculateROE(company.financials.get(index)) * roeDecreaseMultipleByEndPeriod;
                            double g = (roe * (1.0 - 0.5)) / 100.0; // assuming 50% dividend payout at the end period
                            double fairPB = (roe - g) / (nonNullOf(discountParam, 10.0) / 100.0 - g);

                            if (fairPB < 0) {
                                fairPB = 1.0;
                            }
                            if (fairPB < 0.1) {
                                fairPB = 0.1;
                            }
                            if (fairPB > 8.0) {
                                fairPB = 8.0;
                            }

                            endMultiple = fairPB;
                        } else {
                            endMultiple = 14.0;
                            if (endGrowth > 12) {
                                endMultiple = endGrowth * 1.4;
                            }
                            if (endMultiple > 26) {
                                endMultiple = 26.0;
                            }
                        }
                    }
                    Double endMargin = nonNullOf(endMarginParam, startMargin);
                    Double discount = nonNullOf(discountParam, 10.0);

                    Double startPayoutRatioResult = startPayoutRatio;
                    if (startPayoutRatioResult == null) {
                        startPayoutRatioResult = calculatorFunctions.get(type).payoutRatio.apply(company) * 100.0;

                        if (!type.equals("residual_income")) {
                            if (startPayoutRatioResult >= 100.0) {
                                startPayoutRatioResult = 100.0;
                            }
                        }
                    }
                    double endPayoutRatioResult = nonNullOf(endPayoutRatio, startPayoutRatioResult);

                    model.addAttribute("revenue", (double) company.financials.get(index).incomeStatementTtm.revenue / 1_000_000);
                    model.addAttribute("shareCount", company.financials.get(index).incomeStatementTtm.weightedAverageShsOut / 1000);
                    double bookValuePerShare = (double) company.financials.get(index).balanceSheet.totalStockholdersEquity / company.financials.get(index).incomeStatementTtm.weightedAverageShsOut;
                    model.addAttribute("bookValuePerShare", bookValuePerShare);

                    model.addAttribute("startGrowth", String.format("%.2f", startGrowth));
                    model.addAttribute("endGrowth", String.format("%.2f", endGrowth));
                    model.addAttribute("startMargin", String.format("%.2f", startMargin));
                    model.addAttribute("endMargin", String.format("%.2f", endMargin));
                    model.addAttribute("shareChange", String.format("%.2f", startShareCountGrowth));
                    model.addAttribute("endShareChange", String.format("%.2f", endShareCountGrowth));
                    if (type.equals("residual_income")) {
                        model.addAttribute("startMultiple", String.format("%.2f", startMultiple));
                        model.addAttribute("endMultiple", String.format("%.2f", endMultiple));
                    } else {
                        model.addAttribute("startMultiple", String.format("%.0f", startMultiple));
                        model.addAttribute("endMultiple", String.format("%.0f", endMultiple));
                    }
                    model.addAttribute("discount", String.format("%.0f", discount));
                    model.addAttribute("startPayout", String.format("%.0f", startPayoutRatioResult));
                    model.addAttribute("endPayout", String.format("%.0f", endPayoutRatioResult));
                    model.addAttribute("calculatorType", type);
                    model.addAttribute("historical", historical);
                    model.addAttribute("endDate", endDate);
                    model.addAttribute("stockGame", stockGame);
                    if (tradingCurrency.equals(reportedCurrency)) {
                        model.addAttribute("reportingCurrencyToTradingCurrencyRate", 1.0);
                    } else {
                        Optional<Double> exchangeRate = DataLoader.convertFx(1.0, reportedCurrency, tradingCurrency, fxDate, true);
                        if (!exchangeRate.isPresent()) {
                            LOGGER.error("Cannot convert exchange rates {}->{} at date {}", reportedCurrency, tradingCurrency, fxDate);
                        }
                        model.addAttribute("reportingCurrencyToTradingCurrencyRate", exchangeRate.orElse(1.0));
                    }
                }

                if (company.profile.currency.equals("GBp")) {
                    //    latestPriceInTradingCurrency /= 100.0;
                }

                Optional<Double> priceInReportCurrency = DataLoader.convertFx(latestPriceInTradingCurrency, company.profile.currency, company.profile.reportedCurrency, fxDate, false);
                model.addAttribute("latestPrice", priceInReportCurrency.orElse(company.latestPrice));
                model.addAttribute("latestPriceTradingCurrency", latestPriceInTradingCurrency);
                model.addAttribute("tradingCurrencySymbol", getCurrencySymbol(company.profile.currency));

                Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);
                if (jwtOptional.isPresent()) {
                    User user = userRepository.findByEmailOrThrow(jwtOptional.get().getSubject());
                    Optional<WatchlistElement> watchlistElement = watchlistService.getWatchlistElement(jwtOptional.get().getSubject(), stock);
                    if (watchlistElement.isPresent() && watchlistElement.get().calculatorParameters != null) {
                        String calculatorUri = watchlistService.buildCalculatorUri(watchlistElement.get().calculatorParameters, stock);
                        Double targetPrice = watchlistElement.get().targetPrice;

                        model.addAttribute("calculatorUri", calculatorUri);
                        model.addAttribute("calculatorPrice", targetPrice);

                    }
                    model.addAttribute("hidePrice", user.isHidePrice());
                } else {
                    model.addAttribute("hidePrice", "false");
                }
            }

            return "complex_calculator";
        }
    }

    public static String getCurrencySymbol(String currencyName) {
        try {
            return Currency.getInstance(currencyName).getSymbol();
        } catch (Exception e) {
            return "";
        }
    }

    private double nonNullOf(Double a, double d) {
        if (a != null) {
            return a;
        }
        return d;
    }

    public void fillModelWithCommonStockData(String stock, Model model, HttpServletRequest request) {
        Optional<DecodedJWT> jwtOptional = loginController.getJwt(request);

        if (jwtOptional.isPresent()) {
            DecodedJWT jwt = jwtOptional.get();
            AccountType accountType = loginController.getAccountType(jwt);
            boolean allowed = viewedStocksService.getAndUpdateAllowViewStocks(jwt.getSubject(), accountType, stock);

            model.addAttribute("accountType", accountType.toString());
            int viewLimit = viewedStocksService.getAllowedViewCount(accountType);
            model.addAttribute("viewLimit", viewLimit);
            if (!allowed) {
                model.addAttribute("allowed", false);
            } else {
                model.addAttribute("allowed", true);
            }
            model.addAttribute("viewLimitText", viewLimit == Integer.MAX_VALUE ? "∞" : Integer.toString(viewLimit));
            model.addAttribute("currentlyViewText", viewedStocksService.getViewCount(jwt.getSubject()));
            model.addAttribute("haveLimitedStocksCount", accountType.equals(AccountType.STANDARD) || accountType.equals(AccountType.FREE));
        } else {
            List<String> freeSockList = freeStockRepository.getFreeSockList();
            model.addAttribute("accountType", "NOT_LOGGED_IN");
            if (!freeSockList.contains(stock)) {
                model.addAttribute("allowed", false);
            } else {
                model.addAttribute("allowed", true);
            }
        }

        Optional<String> companyNameOptional = symbolIndexProvider.getCompanyName(stock);
        String companyName = stock;
        if (companyNameOptional.isPresent()) {
            companyName = companyNameOptional.get();
        }
        model.addAttribute("stock", stock);
        if (Boolean.TRUE.equals(model.getAttribute("allowed"))) {
            model.addAttribute("stockToLoad", stock);
        } else {
            model.addAttribute("stockToLoad", "INTC");
        }
        model.addAttribute("companyName", companyName);
        model.addAttribute("stockBase64", Base64.getEncoder().encodeToString(stock.getBytes(StandardCharsets.UTF_8)));

    }

    @GetMapping("/sp500")
    public String sp500(Model model, @RequestParam(defaultValue = "AAPL", name = "stock", required = false) String stock) {
        model.addAttribute("stock", stock);
        return "sp500";
    }

}
