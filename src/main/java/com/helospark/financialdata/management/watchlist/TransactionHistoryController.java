package com.helospark.financialdata.management.watchlist;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.helospark.financialdata.management.user.LoginController;
import com.helospark.financialdata.management.user.repository.User;
import com.helospark.financialdata.management.watchlist.repository.PortfolioTransaction;
import com.helospark.financialdata.management.watchlist.repository.PortfolioTransactionRepository;

import jakarta.servlet.http.HttpServletRequest;

@RestController
public class TransactionHistoryController {
    @Autowired
    private LoginController loginController;
    @Autowired
    private PortfolioTransactionRepository portfolioTransactionRepository;

    @GetMapping("/portfolio-transactions")
    public List<PortfolioTransaction> getTransactions(HttpServletRequest httpRequest) {
        User user = loginController.findUserOrThrow(httpRequest);
        return portfolioTransactionRepository.getTransactionsByUserEmail(user.getEmail()).stream().filter(a -> notBuggyTime(a)).collect(Collectors.toList());
    }

    @GetMapping("/portfolio-transactions/{ticker}")
    public List<PortfolioTransaction> getTransactions(HttpServletRequest httpRequest, @PathVariable("ticker") String ticker) {
        User user = loginController.findUserOrThrow(httpRequest);
        List<PortfolioTransaction> result = portfolioTransactionRepository.getTransactionsByUserEmail(user.getEmail())
                .stream()
                .filter(a -> a.getSymbol().equals(ticker))
                .filter(a -> notBuggyTime(a))
                .collect(Collectors.toList());

        result = mergeTransactionsPerDay(result);

        //        var result2 = new ArrayList<>(result);
        //        result2.add(new PortfolioTransaction(user.getEmail(), "2021-01-02", "ADBE", 2.0, 64.0, 123.0, 123.0, "USD"));
        //        result2.add(new PortfolioTransaction(user.getEmail(), "2022-01-02", "ADBE", -2.0, 111.0, 111.0, 111.0, "USD"));

        return result;
    }

    private List<PortfolioTransaction> mergeTransactionsPerDay(List<PortfolioTransaction> result) {
        Map<String, PortfolioTransaction> grouped = new LinkedHashMap<>();

        for (PortfolioTransaction t : result) {
            LocalDate date = getDateTime(t).toLocalDate();
            String key = date + "|" + t.getSymbol();

            PortfolioTransaction existing = grouped.get(key);

            if (existing == null) {
                PortfolioTransaction copy = new PortfolioTransaction();
                copy.setTransactionDateTime(t.getTransactionDateTime());
                copy.setSymbol(t.getSymbol());
                copy.setAmountChange(t.getAmountChange());
                copy.setSharePrice(t.getSharePrice());
                copy.setTransactionValue(t.getTransactionValue());
                copy.setTransactionValueUsd(t.getTransactionValueUsd());
                copy.setCurrency(t.getCurrency());

                grouped.put(key, copy);
            } else {
                double oldAmount = existing.getAmountChange();
                double newAmount = t.getAmountChange();

                double totalAmount = oldAmount + newAmount;

                double averagePrice = totalAmount != 0
                        ? (existing.getSharePrice() * oldAmount
                                + t.getSharePrice() * newAmount) / totalAmount
                        : (existing.getSharePrice() + t.getSharePrice()) / 2.0;

                existing.setSharePrice(averagePrice);
                existing.setAmountChange(totalAmount);
                existing.setTransactionValue(
                        existing.getTransactionValue() + t.getTransactionValue());
                existing.setTransactionValueUsd(
                        existing.getTransactionValueUsd() + t.getTransactionValueUsd());
            }
        }

        return new ArrayList<>(grouped.values());
    }

    private boolean notBuggyTime(PortfolioTransaction a) {
        LocalDateTime time = getDateTime(a);
        return !(time.getYear() == 2026 &&
                ((time.getMonth().getValue() == 10 && time.getDayOfMonth() > 27) ||
                        (time.getMonth().getValue() == 11 && time.getDayOfMonth() <= 3)));
    }

    public LocalDateTime getDateTime(PortfolioTransaction a) {
        LocalDateTime time;
        if (a.getTransactionDateTime().contains("T")) {
            time = LocalDateTime.parse(a.getTransactionDateTime());
        } else {
            time = LocalDate.parse(a.getTransactionDateTime()).atStartOfDay();
        }
        return time;
    }
}
