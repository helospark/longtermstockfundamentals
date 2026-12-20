package com.helospark.financialdata.management.watchlist.domain;

import java.util.List;

import org.hibernate.validator.constraints.Length;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

public class AddToWatchlistExpectationHistoryRequest {
    @NotNull
    public String symbol;
    @NotEmpty
    @NotNull
    public List<String> dates;
    @NotEmpty
    @NotNull
    public List<Double> revenue;
    @NotEmpty
    @NotNull
    public List<Double> eps;
    @NotEmpty
    @NotNull
    public List<Double> margin;
    @NotEmpty
    @NotNull
    public List<Double> shareCount;
    @NotEmpty
    @NotNull
    public List<Double> peRatios;
    public List<Double> bookValues;
    public List<Double> payoutRatios;
    @NotEmpty
    @NotNull
    @Length(min = 0, max = 20)
    public String type;
    public double value;
    public double multiple;

    @Override
    public String toString() {
        return "AddToWatchlistExpectationHistoryRequest [symbol=" + symbol + ", dates=" + dates + ", revenue=" + revenue + ", eps=" + eps + ", margin=" + margin + ", shareCount=" + shareCount + "]";
    }

}
