package com.helospark.financialdata.domain;

import java.time.LocalDate;
import java.util.Map;

public class FxRatesResponse {
    public boolean success;
    public Map<LocalDate, Map<String, Double>> rates;
}
