package com.helospark.financialdata.management.etf;

import java.util.ArrayList;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.helospark.financialdata.domain.HistoricalPrice;
import com.helospark.financialdata.util.YahooStockDataDownloader;

@RestController
public class EtfScraperJob {
    private static final List<EtfData> ETFS_FOLLOWED = new ArrayList<>();

    public EtfScraperJob() {
        ETFS_FOLLOWED.add(new EtfData("AVWC.DE", "avwc"));
        ETFS_FOLLOWED.add(new EtfData("VWCE.DE", "vwce"));
    }

    @GetMapping("/download/etf/{name}")
    public void scrapeEtf(@PathVariable("name") String name) {
        try {
            HistoricalPrice result = YahooStockDataDownloader.downloadPricesFromYahoo(name, true);

            System.out.println(result);

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private static class EtfData {
        public String ticker;
        public String shortName;

        public EtfData(String ticker, String shortName) {
            this.ticker = ticker;
            this.shortName = shortName;
        }

    }
}
