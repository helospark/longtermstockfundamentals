package com.helospark.financialdata.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import com.helospark.financialdata.domain.HistoricalPriceElement;
import com.helospark.financialdata.domain.SimpleDataElement;

public class VolatiltiyCalculator {

    public static List<SimpleDataElement> calculateVolatility(
            List<HistoricalPriceElement> prices, int periodDays) {

        if (periodDays <= 0) {
            throw new IllegalArgumentException("periodDays must be positive");
        }

        if (prices == null || prices.size() < 3) {
            return Collections.emptyList();
        }

        List<SimpleDataElement> result = new ArrayList<>();

        for (int i = 0; i < prices.size() - 1; i++) {

            HistoricalPriceElement current = prices.get(i);
            LocalDate cutoffDate = current.date.minusDays(periodDays);

            double sumSquaredReturns = 0.0;
            double totalDays = 0.0;
            int observations = 0;

            // Walk backwards in time (increasing array indices).
            for (int j = i; j < prices.size() - 1; j++) {

                HistoricalPriceElement newer = prices.get(j);
                HistoricalPriceElement older = prices.get(j + 1);

                // Stop when the older observation is outside the window.
                if (!older.date.isAfter(cutoffDate)) {
                    break;
                }

                long days = ChronoUnit.DAYS.between(
                        older.date, newer.date);

                if (days <= 0 || older.close <= 0 || newer.close <= 0) {
                    continue;
                }

                double logReturn = Math.log(newer.close / older.close);

                sumSquaredReturns += logReturn * logReturn;
                totalDays += days;
                observations++;
            }

            if (observations < 2 || totalDays <= 0) {
                continue;
            }

            double volatility = Math.sqrt(
                    (sumSquaredReturns / totalDays) * 365.25) * 100.0;

            result.add(new SimpleDataElement(
                    current.date.toString(),
                    volatility));
        }

        return result;
    }

    public static List<SimpleDataElement> calculateDownsideDeviation(
            List<HistoricalPriceElement> prices, int periodDays) {

        if (periodDays <= 0) {
            throw new IllegalArgumentException("periodDays must be positive");
        }

        if (prices == null || prices.size() < 3) {
            return Collections.emptyList();
        }

        List<SimpleDataElement> result = new ArrayList<>();

        for (int i = 0; i < prices.size() - 1; i++) {

            HistoricalPriceElement current = prices.get(i);
            LocalDate cutoffDate = current.date.minusDays(periodDays);

            double sumSquaredNegativeReturns = 0.0;
            double totalDays = 0.0;
            int observations = 0;

            for (int j = i; j < prices.size() - 1; j++) {

                HistoricalPriceElement newer = prices.get(j);
                HistoricalPriceElement older = prices.get(j + 1);

                if (!older.date.isAfter(cutoffDate)) {
                    break;
                }

                long days = ChronoUnit.DAYS.between(
                        older.date, newer.date);

                if (days <= 0 || older.close <= 0 || newer.close <= 0) {
                    continue;
                }

                double logReturn = Math.log(newer.close / older.close);

                // Ignore positive returns.
                double downsideReturn = Math.min(logReturn, 0.0);

                sumSquaredNegativeReturns += downsideReturn * downsideReturn;
                totalDays += days;
                observations++;
            }

            if (observations < 2 || totalDays <= 0) {
                continue;
            }

            double downsideDeviation = Math.sqrt(
                    (sumSquaredNegativeReturns / totalDays) * 365.25) * 100.0;

            result.add(new SimpleDataElement(
                    current.date.toString(),
                    downsideDeviation));
        }

        return result;
    }

}
