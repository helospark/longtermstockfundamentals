package com.helospark.financialdata.util.analyzer;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

import com.helospark.financialdata.domain.HistoricalPriceElement;
import com.helospark.financialdata.service.DataLoader;
import com.helospark.financialdata.service.GrowthCalculator;
import com.helospark.financialdata.service.SymbolAtGlanceProvider;
import com.helospark.financialdata.util.glance.AtGlanceData;

public class MaxDrawdownFinder implements StockScreeners {

    public static void main(String[] args) {
        Set<String> symbols = new TreeSet<>(DataLoader.provideSymbolsFromNasdaqNyse());
        //                .stream()
        //                .flatMap(a -> symbolAtGlanceProvider.getAtGlanceData(a).stream())
        //                .filter(a -> a.price10Gr > 15.0)
        //                .map(a -> a.symbol)
        //                .collect(Collectors.toCollection(() -> new TreeSet<>()));

        new MaxDrawdownFinder().analyze(symbols);
    }

    @Override
    public void analyze(Set<String> symbols) {
        SymbolAtGlanceProvider symbolAtGlanceProvider = new SymbolAtGlanceProvider();

        symbols.stream().forEach(symbol -> {
            List<HistoricalPriceElement> prices = DataLoader.readHistoricalPriceNoCache(symbol);

            Optional<AtGlanceData> data = symbolAtGlanceProvider.getAtGlanceData(symbol);
            if (!data.isPresent()) {
                return;
            }

            AtGlanceData atGlanceData = data.get();
            //            if (prices.size() < 200 || atGlanceData.marketCapUsd < 1000 || !Double.isFinite(atGlanceData.price5Gr) || !Double.isFinite(atGlanceData.price10Gr) || atGlanceData.price10Gr < 10.0) {
            //                return;
            //            }
            if (prices.size() < 200 || atGlanceData.marketCapUsd < 1000 || !Double.isFinite(atGlanceData.price5Gr) || !Double.isFinite(atGlanceData.price10Gr)) {
                return;
            }
            System.out.printf("%s\tCAGR: %.1f%%, %.1f%%, %.1f%%, %.1f%%\n", symbol, +atGlanceData.price5Gr, atGlanceData.price10Gr, atGlanceData.price15Gr, atGlanceData.price20Gr);

            int drawDownCount = 0;
            int drawDownDaysTotal = 0;
            double drawDownPercentTotal = 0.0;
            int lastIndex = prices.size() - 1;
            double min = prices.get(lastIndex).close, max = prices.get(lastIndex).close;
            LocalDate maxDate = prices.get(lastIndex).date;
            LocalDate minDate = prices.get(lastIndex).date;
            LocalDate maxDrawdownBottomDate = null;
            double maxDrawdownPrice = 0.0;
            double lastPrice = prices.get(0).close;
            LocalDate lastDate = prices.get(0).date;
            for (int i = lastIndex; i >= 0; --i) {
                double price = prices.get(i).close;
                LocalDate date = prices.get(i).date;

                if (price > max || i == 0) {
                    double drawDown = ((1.0 - (min / max)) * 100.0);
                    if (drawDown > 20.0) { // (drawDown > 50 && ChronoUnit.DAYS.between(maxDate, date) > 5 * 365) {
                        double cagrFromBottom = GrowthCalculator.calculateAnnualGrowth(min, minDate, lastPrice, lastDate).orElse(Double.NaN);
                        double cagrFromTop = GrowthCalculator.calculateAnnualGrowth(max, maxDate, lastPrice, lastDate).orElse(Double.NaN);
                        System.out.printf(
                                symbol + " drawdown " + ((int) Math.round(drawDown)) + "%% in " + ChronoUnit.DAYS.between(maxDate, minDate) + " days between (" + maxDate + " - " + minDate + "); cagr (%.2f%%, %.2f%%)\n", cagrFromBottom, cagrFromTop);
                        ++drawDownCount;
                        drawDownDaysTotal += ChronoUnit.DAYS.between(maxDate, minDate);
                        drawDownPercentTotal += drawDown;
                        maxDrawdownBottomDate = minDate;
                        maxDrawdownPrice = min;
                    }

                    maxDate = date;
                    max = price;
                    min = price;
                }
                if (price < min) {
                    minDate = date;
                    min = price;
                }
            }
            double price = prices.get(0).close;
            LocalDate date = prices.get(0).date;
            if (maxDrawdownBottomDate != null) {
                double results = ((price / maxDrawdownPrice) - 1.0) * 100.0;// GrowthCalculator.calculateAnnualGrowth(maxDrawdownPrice, maxDrawdownBottomDate, price, date);
                System.out.printf("Result since last drawdown bottom %.2f%%\n", results);
            }

            if (drawDownCount != 0) {
                System.out.printf("----- Usual drawdown percent: %.2f%%, duration: %d days -----\n\n", drawDownPercentTotal / drawDownCount, drawDownDaysTotal / drawDownCount);
            } else {
                System.out.println();
                System.out.println();
            }
        });
    }

}
