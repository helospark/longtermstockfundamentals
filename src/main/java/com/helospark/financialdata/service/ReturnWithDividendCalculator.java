package com.helospark.financialdata.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import org.apache.logging.log4j.util.Strings;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.helospark.financialdata.domain.CompanyFinancials;
import com.helospark.financialdata.domain.FinancialsTtm;
import com.helospark.financialdata.domain.HistoricalPriceElement;
import com.helospark.financialdata.domain.SimpleDataElement;
import com.helospark.financialdata.domain.SimpleDateDataElement;

public class ReturnWithDividendCalculator {
    private static final Cache<String, List<SimpleDateDataElement>> CACHE = Caffeine.newBuilder()
            .maximumSize(20)
            .expireAfterAccess(1, TimeUnit.MINUTES)
            .build();

    public static List<SimpleDateDataElement> getPriceWithDividendsReinvested(CompanyFinancials company) {
        if (Strings.isBlank(company.profile.symbol)) {
            return gerPriceGrowthInternal(company);
        } else {
            return new ArrayList<>(CACHE.get(company.profile.symbol + "_" + company.financials.size(), asd -> gerPriceGrowthInternal(company)));
        }
    }

    public static List<SimpleDateDataElement> gerPriceGrowthInternal(CompanyFinancials company) {
        double shareCount = 1.0;

        List<SimpleDateDataElement> result = new ArrayList<>();
        for (int i = company.financials.size() - 1; i >= 0; --i) {
            FinancialsTtm financialsTtm = company.financials.get(i);
            double dividendPaid = (double) -financialsTtm.cashFlow.dividendsPaid / financialsTtm.incomeStatement.weightedAverageShsOut;
            double priceThen = financialsTtm.price;
            shareCount += ((shareCount * dividendPaid) / priceThen);

            double value = priceThen * shareCount;
            result.add(new SimpleDateDataElement(financialsTtm.getDate(), value));
        }
        if (company.financials.size() > 0 && company.latestPriceDate.compareTo(company.financials.get(0).getDate()) > 0) {
            double value = company.latestPrice * shareCount;
            result.add(new SimpleDateDataElement(company.latestPriceDate, value));
        }
        Collections.reverse(result);
        return result;
    }

    public static List<SimpleDataElement> gerPriceGrowthInternalDetailed(CompanyFinancials company, List<HistoricalPriceElement> prices) {
        double shareCount = 1.0;

        if (prices.size() <= 1 || company.financials.size() <= 1) {
            return List.of();
        }

        int nextDividendIndex = Helpers.findIndexWithOrBeforeDateSafe(company.financials, prices.get(prices.size() - 1).date);
        LocalDate nextDate = company.financials.get(nextDividendIndex).date;

        List<SimpleDataElement> result = new ArrayList<>();
        for (int i = prices.size() - 1; i >= 0; --i) {
            double value = prices.get(i).close * shareCount;
            result.add(new SimpleDataElement(prices.get(i).date.toString(), value));

            if (prices.get(i).date.isAfter(nextDate) && nextDividendIndex >= 0) {
                FinancialsTtm financialsTtm = company.financials.get(nextDividendIndex);
                double dividendPaid = (double) -financialsTtm.cashFlow.dividendsPaid / financialsTtm.incomeStatement.weightedAverageShsOut;
                double priceThen = financialsTtm.price;
                shareCount += ((shareCount * dividendPaid) / priceThen);

                nextDate = company.financials.get(nextDividendIndex).date;
                nextDividendIndex -= 1;
            }
        }

        Collections.reverse(result);
        return result;
    }

    public static Optional<Double> getCagrBetween(CompanyFinancials company, LocalDate startDate, LocalDate endDate) {
        List<SimpleDateDataElement> result = getPriceWithDividendsReinvested(company);
        int startIndex = Helpers.findIndexWithOrBeforeDate(result, startDate);
        int endIndex = Helpers.findIndexWithOrBeforeDate(result, endDate);

        if (startIndex != -1 && endIndex != -1) {
            return GrowthCalculator.calculateAnnualGrowth(result.get(startIndex).value, result.get(startIndex).date, result.get(endIndex).value, result.get(endIndex).date);
        } else {
            return Optional.empty();
        }
    }

    public static Optional<Double> getCagrBetweenDetailed(CompanyFinancials company, List<HistoricalPriceElement> prices, LocalDate startDate, LocalDate endDate) {
        List<SimpleDataElement> result = gerPriceGrowthInternalDetailed(company, prices);
        int startIndex = Helpers.findIndexWithOrBeforeDate(result, startDate);
        int endIndex = Helpers.findIndexWithOrBeforeDate(result, endDate);

        if (startIndex != -1 && endIndex != -1) {
            return GrowthCalculator.calculateAnnualGrowth(result.get(startIndex).value, LocalDate.parse(result.get(startIndex).date), result.get(endIndex).value, LocalDate.parse(result.get(endIndex).date));
        } else {
            return Optional.empty();
        }
    }

    public static Optional<Double> getTotalReturnBetweenDetailed(CompanyFinancials company, List<HistoricalPriceElement> prices, LocalDate startDate, LocalDate endDate) {
        Optional<Double> cagr = getCagrBetweenDetailed(company, prices, startDate, endDate);
        double daysDiff = Math.abs(ChronoUnit.DAYS.between(startDate, endDate) / 365.0);

        return cagr.map(c -> (Math.pow(1.0 + (c / 100.0), daysDiff) - 1.0) * 100.0);
    }

}
